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
  calculateMeasurementUncertainty,
  calculateForcesAndMomentsEquilibrium,
  calculateWorkAndMechanicalEnergy,
  calculateOneDimensionalCollision,
  calculateUniformCircularMotion,
  calculateHookeSpringElasticity,
  calculateCelestialMeridianAndSky,
  calculateGreenhouseRadiativeForcing,
  EARTH_AND_SKY_GEOGRAPHIC_PRESETS,
  formatGeographicLatitude,
  calculateHarmonicOscillation,
  calculateSoundWaveAndResonance,
  calculateElectromagneticWaveAndPhoton,
  calculateRCCircuitTransient,
  calculateGravitationalFieldAndForce,
  calculateRadioWaveModulation,
  calculateIntroElectronicsCircuit,
  GRADE11_CONSTANTS,
  GRADE12_CONSTANTS,
  calculateFaradayInduction,
  calculateSeriesRLC,
  NUCLIDE_PRESETS,
  calculateNuclearDecay,
  PHOTOELECTRIC_CATHODE_PRESETS,
  calculatePhotoelectricEffect,
  calculateTransformerAndTransmission,
  MEDICAL_TISSUE_PRESETS,
  calculateMedicalPhysicsModels,
  calculateQuantumPhysicsModels,
} from './physicsEngine';
import {
  LAB_AREAS,
  CURRICULUM_KNOWLEDGE_STRANDS,
  TEXTBOOK_SERIES_LIST,
  PHYSICS_EXPERIMENTS,
  PLANNED_CURRICULUM_EXPERIMENTS,
  ALL_CATALOG_EXPERIMENTS,
  SPECIALIZED_LEARNING_TOPICS,
  CATALOG_INVENTORY_SUMMARY,
  filterCatalogExperiments,
} from './physicsCatalog';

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
  const lm1 = calculateLinearMotion({ x0: 2, v0: 3, a: 4, t: 5 });
  checkNumeric('LM-01', 'Linear Motion', 'Normal accelerated motion x(t)', 'x0=2, v0=3, a=4, t=5', lm1.x, 67, 1e-6);
  checkNumeric('LM-02', 'Linear Motion', 'Normal accelerated motion v(t)', 'x0=2, v0=3, a=4, t=5', lm1.v, 23, 1e-6);

  const lm2 = calculateLinearMotion({ x0: 0, v0: 10, a: -2, t: 8 });
  checkNumeric('LM-03', 'Linear Motion', 'Direction reversal displacement Δx', 'x0=0, v0=10, a=-2, t=8', lm2.displacement, 16, 1e-6);
  checkNumeric('LM-04', 'Linear Motion', 'Direction reversal total path s', 'x0=0, v0=10, a=-2, t=8', lm2.distanceTraveled, 34, 1e-6);
  checkNumeric('LM-05', 'Linear Motion', 'Direction reversal turning time t_turn', 'x0=0, v0=10, a=-2, t=8', lm2.turningTime ?? -1, 5, 1e-6);

  const lmInvalid = calculateLinearMotion({ x0: Number.NaN, v0: 5, a: 0, t: -10 });
  checkNumeric('LM-06', 'Linear Motion', 'Invalid NaN x0 & negative t clamping', 'x0=NaN, v0=5, a=0, t=-10', lmInvalid.x, 0, 1e-6);

  // =========================================================================
  // 2. INCLINED PLANE (Exp 2)
  // =========================================================================
  const incStatic = calculateInclinedPlane({ mass: 2, angleDeg: 30, muStatic: 0.6, muKinetic: 0.5, g: 10, t: 2 });
  checkExact('INC-01', 'Inclined Plane', 'Static equilibrium state when tan(30°)<μs', 'm=2, θ=30°, μs=0.6, μk=0.5, g=10', incStatic.isSliding, false);
  checkNumeric('INC-02', 'Inclined Plane', 'Static friction equals P_parallel (not μs*N)', 'm=2, θ=30°, μs=0.6, μk=0.5, g=10', incStatic.frictionForce, 10, 1e-5);
  checkNumeric('INC-03', 'Inclined Plane', 'Critical angle θ_gh = arctan(0.6)', 'μs=0.6', incStatic.criticalAngleDeg, 30.963757, 1e-4);

  const incSlide = calculateInclinedPlane({ mass: 2, angleDeg: 30, muStatic: 0.3, muKinetic: 0.2, g: 10, t: 2 });
  checkExact('INC-04', 'Inclined Plane', 'Sliding state when tan(30°)>μs', 'm=2, θ=30°, μs=0.3, μk=0.2, g=10', incSlide.isSliding, true);
  checkNumeric('INC-05', 'Inclined Plane', 'Sliding acceleration a', 'm=2, θ=30°, μs=0.3, μk=0.2, g=10', incSlide.acceleration, 3.267949, 1e-4);

  // =========================================================================
  // 3. HORIZONTAL & OBLIQUE PROJECTILE MOTION (Exp 3 & Exp 4)
  // =========================================================================
  const hp1 = calculateHorizontalProjectile({ v0: 15, h: 45, g: 10, t: 5 });
  checkNumeric('HP-01', 'Horizontal Projectile', 'Flight time T = √(2h/g)', 'v0=15, h=45, g=10', hp1.flightTime, 3, 1e-6);
  checkNumeric('HP-02', 'Horizontal Projectile', 'Horizontal range L = v0*T (clamped at t=5s > T)', 'v0=15, h=45, g=10, t=5', hp1.x, 45, 1e-6);
  checkNumeric('HP-03', 'Horizontal Projectile', 'Post-impact y=0 ground clamping', 'v0=15, h=45, g=10, t=5', hp1.y, 0, 1e-6);
  checkNumeric('HP-04', 'Horizontal Projectile', 'Impact speed √(v0² + 2gh)', 'v0=15, h=45, g=10', hp1.impactVelocity, 33.54102, 1e-4);

  const op45 = calculateObliqueProjectile({ v0: 20, angleDeg: 45, h0: 0, g: 10, t: 1.41421356 });
  checkNumeric('OP-01', 'Oblique Projectile', '45° launch horizontal range R', 'v0=20, α=45°, h0=0, g=10', op45.range, 40, 1e-4);
  checkNumeric('OP-02', 'Oblique Projectile', '45° launch max height H_max', 'v0=20, α=45°, h0=0, g=10', op45.maxHeight, 10, 1e-4);

  const op30 = calculateObliqueProjectile({ v0: 20, angleDeg: 30, h0: 0, g: 10, t: 0 });
  const op60 = calculateObliqueProjectile({ v0: 20, angleDeg: 60, h0: 0, g: 10, t: 0 });
  checkNumeric('OP-03', 'Oblique Projectile', 'Complementary angle 30° range', 'v0=20, α=30°, h0=0, g=10', op30.range, 34.641016, 1e-4);
  checkNumeric('OP-04', 'Oblique Projectile', 'Complementary angle 60° equals 30° range', 'v0=20, α=60°, h0=0, g=10', op60.range, op30.range, 1e-6);

  // =========================================================================
  // 4. NEWTON'S LAWS & HORIZONTAL DYNAMICS (Exp 5)
  // =========================================================================
  const ndStop = calculateNewtonDynamics({ mass: 2, appliedForce: 0, forceAngleDeg: 0, mu: 0.3, g: 10, v0: 6, t: 5 });
  checkNumeric('ND-01', 'Newton Dynamics', 'Moving block decelerating under friction stops at x=6m', 'm=2, F=0, v0=6, μ=0.3, g=10, t=5', ndStop.positionAtT, 6, 1e-5);
  checkNumeric('ND-02', 'Newton Dynamics', 'Velocity remains 0 after friction stop', 'm=2, F=0, v0=6, μ=0.3, g=10, t=5', ndStop.velocityAtT, 0, 1e-6);

  const ndAngled = calculateNewtonDynamics({ mass: 5, appliedForce: 20, forceAngleDeg: 30, mu: 0.25, g: 10, v0: 0, t: 2 });
  checkNumeric('ND-03', 'Newton Dynamics', 'Normal force reduced by upward pull N = mg - F·sinθ', 'm=5, F=20, θ=30°, g=10', ndAngled.normalForce, 40, 1e-5);
  checkNumeric('ND-04', 'Newton Dynamics', 'Horizontal acceleration with angled pull', 'm=5, F=20, θ=30°, μ=0.25, g=10', ndAngled.acceleration, 1.464102, 1e-4);

  const ndLaw3 = calculateNewtonDynamics({ mass: 2, secondMass: 5, appliedForce: 20, forceAngleDeg: 0, mu: 0, g: 9.8, v0: 0, t: 1 });
  checkNumeric('ND-05', 'Newton Dynamics', 'Law 3 action-reaction acceleration ratio |a_A|/|a_B| = m_B/m_A', 'mA=2, mB=5, F=20', Math.abs(ndLaw3.accelerationA_Law3 / ndLaw3.accelerationB_Law3), 2.5, 1e-6);

  // =========================================================================
  // 5. WAVES: INTERFERENCE & STANDING WAVES (Exp 6 & Exp 7)
  // =========================================================================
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

  const swFixed = calculateStandingWave({ length: 1.2, tension: 57.6, linearMassDensity: 0.001, harmonic: 3 });
  checkNumeric('WV-05', 'Waves', 'Standing wave speed v = √(T/μ)', 'T=57.6N, μ=0.001kg/m', swFixed.waveSpeed, 240, 1e-5);
  checkNumeric('WV-06', 'Waves', 'Standing wave n=3 harmonic frequency f_3', 'L=1.2m, v=240m/s, n=3', swFixed.frequency, 300, 1e-5);
  checkExact('WV-07', 'Waves', 'Standing wave n=3 node count = n+1', 'L=1.2m, n=3', swFixed.nodesCount, 4);

  // =========================================================================
  // 6. ELECTROSTATICS: COULOMB'S LAW & ELECTRIC FIELD (Exp 8 & Exp 9)
  // =========================================================================
  const coul = calculateTwoPointCharges({ q1MicroC: 4, q2MicroC: -6, distanceMeters: 0.3, dielectricEpsilon: 2 });
  checkNumeric('EL-01', 'Electrostatics', 'Coulomb force in dielectric ε=2', 'q1=4μC, q2=-6μC, r=0.3m, ε=2', coul.coulombForce, 1.2, 1e-5);
  checkExact('EL-02', 'Electrostatics', 'Opposite charges are attractive', 'q1=+4μC, q2=-6μC', coul.interactionType, 'attractive');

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
  const cal = calculateThermalEquilibrium({ m1: 0.5, c1: 380, T1: 100, m2: 1.0, c2: 4180, T2: 20, t: 0 });
  checkNumeric('TH-01', 'Thermal Physics', 'Calorimetry equilibrium temperature T_cb', '0.5kg Cu(100°C) + 1kg H2O(20°C)', cal.equilibriumTemp, 23.478261, 1e-4);

  const expAl = calculateThermalExpansion({ L0: 2, T0: 20, TFinal: 120, alpha: 23e-6 });
  checkNumeric('TH-02', 'Thermal Physics', 'Linear thermal expansion ΔL (mm)', 'L0=2m, ΔT=100K, α=23e-6', expAl.deltaLMillimeters, 4.6, 1e-6);

  const thWater = calculatePhaseChangeState({ substanceId: 'water', massKg: 1, powerWatts: 1000, timeSeconds: 200, mode: 'heating' });
  checkNumeric('TH-03', 'Thermal Physics', 'Water melting plateau stays at 0°C at Q=200 kJ', 'm=1kg, Water, Q=200kJ', thWater.currentTempC, 0, 1e-6);
  checkExact('TH-04', 'Thermal Physics', 'Water phase at Q=200 kJ is melting', 'm=1kg, Water, Q=200kJ', thWater.phase, 'melting');

  const thEthanol = calculatePhaseChangeState({ substanceId: 'ethanol', massKg: 1, powerWatts: 1000, timeSeconds: 900, mode: 'heating' });
  checkNumeric('TH-05', 'Thermal Physics', 'Ethanol boiling plateau stays at 78°C at Q=900 kJ', 'm=1kg, Ethanol, Q=900kJ', thEthanol.currentTempC, 78, 1e-5);
  checkExact('TH-06', 'Thermal Physics', 'Ethanol phase at Q=900 kJ is boiling', 'm=1kg, Ethanol, Q=900kJ', thEthanol.phase, 'boiling');

  const gasSTP = calculateIdealGasState({ solveFor: 'P', n_mol: 1, T_K: 273.15, V_L: 22.414, molarMassKgPerMol: 0.028 });
  checkNumeric('IG-01', 'Ideal Gases', 'Ideal gas pressure at STP (1 mol, 273.15 K, 22.414 L)', 'n=1, T=273.15K, V=22.414L', gasSTP.P_atm, 1.0, 1e-4);
  checkNumeric('IG-02', 'Ideal Gases', 'Nitrogen (M=0.028 kg/mol) v_rms at 273.15 K', 'T=273.15K, M=0.028kg/mol', gasSTP.vRms, 493.3, 0.1);

  // =========================================================================
  // 9. MAGNETISM (Exp 18 – Exp 20)
  // =========================================================================
  const magInside = calculateBarMagnetField({ magnetX: 0, magnetY: 0, magnetAngleRad: 0, dipoleMoment: 5, halfLength: 0.1, probeX: 0, probeY: 0 });
  const magEquat = calculateBarMagnetField({ magnetX: 0, magnetY: 0, magnetAngleRad: 0, dipoleMoment: 5, halfLength: 0.1, probeX: 0, probeY: 0.2 });
  checkExact('MG-01', 'Magnetism', 'Bar magnet internal point detection', 'probe=(0,0)', magInside.isInsideMagnet, true);
  checkExact('MG-02', 'Magnetism', 'Internal B_x > 0 (S -> N) while equatorial external B_x < 0 (N -> S)', 'inside vs equatorial', magInside.Bx > 0 && magEquat.Bx < 0, true);

  const wire = calculateStraightWireField({ currentAmps: 10, directionOutOfPage: true, distanceMeters: 0.05 });
  checkNumeric('MG-03', 'Magnetism', 'Straight wire magnetic field B (μT)', 'I=10A, r=0.05m', wire.B_microTesla, 40, 1e-5);

  const loopCenter = calculateLoopOrSolenoidField({ mode: 'circular_loop', currentAmps: 2, turnsN: 100, radiusMeters: 0.1, axialX: 0 });
  const loopAtR = calculateLoopOrSolenoidField({ mode: 'circular_loop', currentAmps: 2, turnsN: 100, radiusMeters: 0.1, axialX: 0.1 });
  checkNumeric('MG-04', 'Magnetism', 'Circular loop center magnetic field B(0) (mT)', 'N=100, I=2A, R=0.1m, x=0', loopCenter.B_milliTesla, 1.256637, 1e-4);
  checkNumeric('MG-05', 'Magnetism', 'Circular loop axial field at x=R equals B(0)/2^(3/2)', 'N=100, I=2A, R=0.1m, x=0.1m', loopAtR.B_axialMilliTesla, 0.444288, 1e-4);

  // =========================================================================
  // 10. PHASE 1 GRADE 10 EXPANSION: MEASUREMENT & UNCERTAINTY (Exp #21)
  // =========================================================================
  // Case 10A: 5 repeated Vernier caliper trials [20.00, 20.05, 19.95, 20.00, 20.00], resolution=0.05 mm, factor=1.0
  // Mean Ā = 20.00 mm; deviations = [0, 0.05, 0.05, 0, 0] -> ΔĀ = 0.10/5 = 0.02 mm
  // ΔA_dc = 0.05 mm -> ΔA = 0.02 + 0.05 = 0.07 mm -> δA = (0.07/20.00)*100% = 0.35%
  const ms1 = calculateMeasurementUncertainty({
    trials: [20.0, 20.05, 19.95, 20.0, 20.0],
    instrumentResolution: 0.05,
    instrumentErrorFactor: 1.0,
    unit: 'mm',
  });
  checkNumeric('MS-01', 'Measurement & Uncertainty', 'Mean value Ā of 5 Vernier trials', 'trials=[20.00,20.05,19.95,20.00,20.00]', ms1.meanValue, 20.0, 1e-6);
  checkNumeric('MS-02', 'Measurement & Uncertainty', 'Mean absolute random error ΔĀ', '5 trials', ms1.meanAbsoluteError, 0.02, 1e-6);
  checkNumeric('MS-03', 'Measurement & Uncertainty', 'Total uncertainty ΔA = ΔĀ + ΔA_dc', '0.02 + 0.05', ms1.totalUncertainty, 0.07, 1e-6);
  checkNumeric('MS-04', 'Measurement & Uncertainty', 'Relative uncertainty δA (%) = (ΔA/Ā)*100%', '0.07 / 20.00 * 100', ms1.relativeUncertaintyPercent, 0.35, 1e-5);

  // Case 10B: Indirect free-fall gravity g = 2h/t² (h=0.80 m ± 0.004 m [δh=0.5%], t=0.400 s ± 0.004 s [δt=1.0%])
  // Analytical: g = 2*0.80 / 0.16 = 10.0 m/s², δg = 0.5% + 2*1.0% = 2.5%, Δg = 0.25 m/s²
  const msG = calculateMeasurementUncertainty({
    trials: [0.4, 0.4, 0.4],
    instrumentResolution: 0.004,
    instrumentErrorFactor: 1.0,
    unit: 's',
    indirectFreeFallHeightMeters: 0.8,
    indirectHeightUncertaintyMeters: 0.004,
  });
  checkNumeric('MS-05', 'Measurement & Uncertainty', 'Indirect free-fall gravity relative error δg = δh + 2·δt (%)', 'h=0.80±0.004m, t=0.400±0.004s', msG.indirectGravity?.gRelativePercent ?? 0, 2.5, 1e-5);

  // =========================================================================
  // 11. PHASE 1 GRADE 10 EXPANSION: FORCES, TORQUE & EQUILIBRIUM (Exp #22)
  // =========================================================================
  // Case 11A: Orthogonal concurrent forces 30 N (0°) and 40 N (90°) -> resultant = 50 N, auto-balanced by F3 = 50 N (-126.87°)
  // Lever: F_left=20 N at d1=1.5 m (90°) -> M_ccw = 30 N·m; F_right=30 N at d2=1.0 m (90°) -> M_cw = 30 N·m -> Full equilibrium!
  const fe1 = calculateForcesAndMomentsEquilibrium({
    f1Magnitude: 30,
    f1AngleDeg: 0,
    f2Magnitude: 40,
    f2AngleDeg: 90,
    leftForceMagnitude: 20,
    leftDistanceFromPivot: 1.5,
    leftForceAngleDeg: 90,
    rightForceMagnitude: 30,
    rightDistanceFromPivot: 1.0,
    rightForceAngleDeg: 90,
  });
  checkNumeric('FE-01', 'Forces & Equilibrium', 'Parallelogram resultant of orthogonal 30N and 40N forces', 'F1=30N(0°), F2=40N(90°)', fe1.resultant12Magnitude, 50, 1e-5);
  checkExact('FE-02', 'Forces & Equilibrium', 'Full equilibrium when ∑F⃗ = 0⃗ and ∑M = 0', 'M_ccw=30N·m, M_cw=30N·m', fe1.isFullEquilibrium, true);

  // Case 11B: Translational equilibrium (∑F⃗ = 0⃗) but Rotational imbalance (∑M ≠ 0) with angled force θ=30°
  const fe2 = calculateForcesAndMomentsEquilibrium({
    f1Magnitude: 25,
    f1AngleDeg: 0,
    f2Magnitude: 25,
    f2AngleDeg: 180,
    leftForceMagnitude: 40,
    leftDistanceFromPivot: 2.0,
    leftForceAngleDeg: 30, // lever arm d1 = 2.0 * sin(30°) = 1.0 m -> M_ccw = 40 N·m
    rightForceMagnitude: 25,
    rightDistanceFromPivot: 1.0,
    rightForceAngleDeg: 90, // M_cw = 25 N·m -> netTorque = +15 N·m
  });
  checkNumeric('FE-03', 'Forces & Equilibrium', 'Effective lever arm d = r·sin(30°)', 'r=2.0m, θ=30°', fe2.leftLeverArm, 1.0, 1e-6);
  checkNumeric('FE-04', 'Forces & Equilibrium', 'Net torque ∑M = M_ccw - M_cw (N·m)', '40 - 25 = 15 N·m', fe2.netTorqueNm, 15, 1e-5);
  checkExact('FE-05', 'Forces & Equilibrium', 'Translational equilibrium true while rotational equilibrium false', '∑F=0, ∑M=15', fe2.isTranslationalEquilibrium && !fe2.isRotationalEquilibrium, true);

  // =========================================================================
  // 12. PHASE 1 GRADE 10 EXPANSION: WORK, POWER & MECHANICAL ENERGY (Exp #23)
  // =========================================================================
  // Case 12A: Frictionless slide down 30° incline from h0=5 m over s=10 m (to h=0 m), m=2 kg, g=10 m/s²
  // Analytical: W_0 = mgh0 = 100 J; at bottom h=0 -> W_t=0, W_đ=100 J, v = sqrt(2*100/2) = 10 m/s, conserved=true
  const weIdeal = calculateWorkAndMechanicalEnergy({
    massKg: 2,
    initialHeightMeters: 5,
    initialSpeedMps: 0,
    appliedForceN: 0,
    forceAngleDeg: 0,
    inclineAngleDeg: 30,
    displacementMeters: 10,
    muK: 0,
    gravityMps2: 10,
  });
  checkNumeric('WE-01', 'Work & Energy', 'Frictionless slide final kinetic energy W_đ = mgh0', 'm=2kg, h0=5m, g=10, s=10m(θ=30°)', weIdeal.finalKineticEnergyJ, 100, 1e-5);
  checkNumeric('WE-02', 'Work & Energy', 'Frictionless slide final speed v = √(2gh0)', 'h0=5m, g=10', weIdeal.finalSpeedMps, 10, 1e-5);
  checkExact('WE-03', 'Work & Energy', 'Mechanical energy strictly conserved when μk=0 and F_ext=0', 'ΔW = 0', weIdeal.isMechanicalEnergyConserved, true);

  // Case 12B: Horizontal pull with friction (m=2 kg, v0=0, F=20 N at α=0°, μk=0.25, g=10 m/s², s=4 m, t=2 s)
  // Analytical: N=20 N, F_ms=5 N, A_F = 80 J, A_ms = -20 J, A_net = 60 J -> W_đ = 60 J, Q_heat = 20 J, P_avg = 80/2 = 40 W
  const weFric = calculateWorkAndMechanicalEnergy({
    massKg: 2,
    initialHeightMeters: 0,
    initialSpeedMps: 0,
    appliedForceN: 20,
    forceAngleDeg: 0,
    inclineAngleDeg: 0,
    displacementMeters: 4,
    muK: 0.25,
    gravityMps2: 10,
    durationSeconds: 2,
  });
  checkNumeric('WE-04', 'Work & Energy', 'Work-Energy Theorem W_đ = A_F + A_ms', 'A_F=80J, A_ms=-20J', weFric.finalKineticEnergyJ, 60, 1e-5);
  checkNumeric('WE-05', 'Work & Energy', 'Thermal energy dissipated Q = |A_ms|', 'F_ms=5N, s=4m', weFric.thermalEnergyDissipatedJ, 20, 1e-5);

  // =========================================================================
  // 13. PHASE 1 GRADE 10 EXPANSION: MOMENTUM & 1D COLLISIONS (Exp #24)
  // =========================================================================
  // Case 13A: Elastic collision (e=1) of equal masses m1=m2=2 kg, v1=6 m/s, v2=0 m/s -> velocity exchange v1'=0, v2'=6 m/s
  const colElastic = calculateOneDimensionalCollision({
    m1Kg: 2,
    v1InitialMps: 6,
    m2Kg: 2,
    v2InitialMps: 0,
    restitution: 1,
  });
  checkNumeric('CL-01', 'Momentum & Collisions', 'Elastic equal-mass collision v1_final = 0 m/s', 'm1=m2=2kg, v1=6, v2=0, e=1', colElastic.v1FinalMps, 0, 1e-6);
  checkNumeric('CL-02', 'Momentum & Collisions', 'Elastic equal-mass collision v2_final = 6 m/s', 'm1=m2=2kg, v1=6, v2=0, e=1', colElastic.v2FinalMps, 6, 1e-6);
  checkNumeric('CL-03', 'Momentum & Collisions', 'Elastic collision kinetic energy loss = 0 J', 'e=1', colElastic.kineticEnergyLossJ, 0, 1e-6);

  // Case 13B: Perfectly inelastic collision (e=0) m1=2 kg (v1=6 m/s), m2=2 kg (v2=0 m/s)
  // Analytical: p_before = 12 kg·m/s -> v' = 12/4 = 3 m/s, KE_before = 36 J, KE_after = 18 J (50% loss)
  const colInelastic = calculateOneDimensionalCollision({
    m1Kg: 2,
    v1InitialMps: 6,
    m2Kg: 2,
    v2InitialMps: 0,
    restitution: 0,
  });
  checkNumeric('CL-04', 'Momentum & Collisions', 'Perfectly inelastic common velocity v_G = 3 m/s', 'm1=m2=2kg, v1=6, v2=0, e=0', colInelastic.v1FinalMps, 3, 1e-6);
  checkNumeric('CL-05', 'Momentum & Collisions', 'Momentum conserved while 50% KE lost in equal-mass inelastic collision', 'KE_loss %', colInelastic.kineticEnergyLossPercent, 50, 1e-5);

  // =========================================================================
  // 14. PHASE 1 GRADE 10 EXPANSION: UNIFORM CIRCULAR MOTION (Exp #25)
  // =========================================================================
  // Case 14A: m=2 kg, R=2 m, v=4 m/s -> ω = 2 rad/s, a_ht = 16/2 = 8 m/s², F_ht = 2*8 = 16 N
  const cm1 = calculateUniformCircularMotion({
    massKg: 2,
    radiusMeters: 2,
    linearSpeedMps: 4,
    timeSeconds: 0.5,
    maxGripForceN: 12,
  });
  checkNumeric('CM-01', 'Circular Motion', 'Angular speed ω = v/R (rad/s)', 'v=4m/s, R=2m', cm1.angularSpeedRadPerSec, 2, 1e-6);
  checkNumeric('CM-02', 'Circular Motion', 'Centripetal acceleration a_ht = v²/R (m/s²)', 'v=4m/s, R=2m', cm1.centripetalAccelerationMps2, 8, 1e-6);
  checkNumeric('CM-03', 'Circular Motion', 'Centripetal force F_ht = m·v²/R (N)', 'm=2kg, v=4m/s, R=2m', cm1.centripetalForceN, 16, 1e-6);
  // Check orthogonality v⃗ · a⃗_ht = vx*ax + vy*ay = 0 and skidding flag when F_ht (16N) > maxGrip (12N)
  checkExact('CM-04', 'Circular Motion', 'Velocity perpendicular to centripetal acceleration (v⃗·a⃗_ht = 0) & grip limit detection', 'v·a=0, F_ht=16N > 12N', Math.abs(cm1.vx * cm1.ax + cm1.vy * cm1.ay) < 1e-6 && cm1.exceedsMaxGrip, true);

  // =========================================================================
  // 15. PHASE 1 GRADE 10 EXPANSION: HOOKE'S LAW & ELASTICITY (Exp #26)
  // =========================================================================
  // Case 15A: k=100 N/m, l0=0.25 m, m=1.5 kg, g=10 m/s², elasticLimit=0.20 m
  // Analytical: F = 15 N, Δl = 0.15 m, l = 0.40 m, W_t = 0.5*100*0.15² = 1.125 J, within limit = true
  const hk1 = calculateHookeSpringElasticity({
    springConstantNPerM: 100,
    naturalLengthMeters: 0.25,
    hangingMassKg: 1.5,
    gravityMps2: 10,
    elasticLimitExtensionMeters: 0.2,
    comparisonSpringConstantNPerM: 200,
  });
  checkNumeric('HK-01', 'Hooke Elasticity', 'Linear Hookean extension Δl = mg/k (m)', 'm=1.5kg, g=10, k=100N/m', hk1.extensionMeters, 0.15, 1e-6);
  checkNumeric('HK-02', 'Hooke Elasticity', 'Stretched spring length l = l0 + Δl (m)', 'l0=0.25m, Δl=0.15m', hk1.stretchedLengthMeters, 0.4, 1e-6);
  checkNumeric('HK-03', 'Hooke Elasticity', 'Elastic potential energy W_t = ½k(Δl)² (J)', 'k=100N/m, Δl=0.15m', hk1.elasticPotentialEnergyJ, 1.125, 1e-6);

  // Case 15B: Over-extension beyond elastic limit triggers plastic deformation warning
  const hkOver = calculateHookeSpringElasticity({
    springConstantNPerM: 100,
    naturalLengthMeters: 0.25,
    hangingMassKg: 3.0, // Δl_ideal = 0.30 m > 0.20 m limit
    gravityMps2: 10,
    elasticLimitExtensionMeters: 0.2,
  });
  checkExact('HK-04', 'Hooke Elasticity', 'Exceeding elastic limit sets isWithinElasticLimit = false', 'Δl_ideal=0.30m > 0.20m', hkOver.isWithinElasticLimit, false);

  // =========================================================================
  // 16. PHASE 1 CATALOG, INVENTORY & CURRICULUM MAPPING TESTS
  // =========================================================================
  checkExact('CAT-01', 'Phase 1 Catalog', 'Exactly 3 Laboratory Areas (Core, Specialized, Free Exploration)', 'LAB_AREAS.length', LAB_AREAS.length, 3);
  checkExact('CAT-02', 'Phase 1 Catalog', 'Exactly 3 Vietnamese Textbook Series (KNTT, CTST, CD)', 'TEXTBOOK_SERIES_LIST.length', TEXTBOOK_SERIES_LIST.length, 3);

  // Case 16B: All 20 original IDs + 6 Grade 10 expansion IDs + 4 Grade 11 expansion IDs + 4 Grade 12 expansion IDs = 34 implemented experiments in exact order
  const expected34ImplementedIds = [
    'exp_1_linear_motion',
    'exp_2_inclined_plane',
    'exp_3_horizontal_projectile',
    'exp_4_oblique_projectile',
    'exp_5_newton_laws',
    'exp_6_wave_interference',
    'exp_7_standing_waves',
    'exp_8_coulomb_two_charges',
    'exp_9_multiple_charges',
    'exp_10_dc_circuit_lab',
    'exp_11_thermal_equilibrium',
    'exp_12_thermal_expansion',
    'exp_13_phase_changes',
    'exp_14_kinetic_gas_model',
    'exp_15_boyle_law',
    'exp_16_charles_law',
    'exp_17_ideal_gas_equation',
    'exp_18_bar_magnet',
    'exp_19_straight_wire_field',
    'exp_20_loop_solenoid_field',
    'exp_planned_g10_measurement_uncertainty',
    'exp_planned_g10_forces_equilibrium',
    'exp_planned_g10_work_energy_conservation',
    'exp_planned_g10_momentum_collisions',
    'exp_planned_g10_circular_motion',
    'exp_planned_g10_hooke_elasticity',
    'exp_planned_g11_harmonic_oscillations',
    'exp_planned_g11_sound_waves',
    'exp_planned_g11_em_waves_spectrum',
    'exp_planned_g11_capacitor_charge_discharge',
    'exp_planned_g12_faraday_induction',
    'exp_planned_g12_ac_rlc_circuit',
    'exp_planned_g12_nuclear_decay',
    'exp_planned_g12_photoelectric_quantum',
  ];
  const actualImplementedIds = PHYSICS_EXPERIMENTS.map(e => e.id);
  checkExact(
    'CAT-03',
    'Phase 3 Catalog',
    'All 20 original IDs + 6 Grade 10 IDs + 4 Grade 11 IDs + 4 Grade 12 IDs (34 total) preserved in exact order',
    'PHYSICS_EXPERIMENTS IDs (34)',
    actualImplementedIds.join(','),
    expected34ImplementedIds.join(',')
  );

  // Case 16C: Unique IDs and Slugs across all 34 catalog entries (26 implemented + 8 planned)
  const allIds = ALL_CATALOG_EXPERIMENTS.map(e => e.id);
  const allSlugs = ALL_CATALOG_EXPERIMENTS.map(e => e.slug);
  checkExact(
    'CAT-04',
    'Phase 1 Catalog',
    'Unique experiment IDs across all 34 catalog items',
    `count=${allIds.length}`,
    new Set(allIds).size,
    ALL_CATALOG_EXPERIMENTS.length
  );
  checkExact(
    'CAT-05',
    'Phase 1 Catalog',
    'Unique slugs across all 34 catalog items',
    `count=${allSlugs.length}`,
    new Set(allSlugs).size,
    ALL_CATALOG_EXPERIMENTS.length
  );

  const allHaveValidMetadata = ALL_CATALOG_EXPERIMENTS.every(
    e =>
      Boolean(e.id) &&
      Boolean(e.slug) &&
      Boolean(e.title) &&
      Boolean(e.titleVi) &&
      Boolean(e.titleEn) &&
      (e.grade === 10 || e.grade === 11 || e.grade === 12) &&
      e.curriculumVersion === 'GDPT-2018' &&
      e.learningObjectives.length > 0 &&
      e.physicsConcepts.length > 0 &&
      e.formulas.length > 0 &&
      e.variables.independent.length > 0 &&
      e.variables.dependent.length > 0 &&
      e.variables.controlled.length > 0 &&
      e.requiredEquipment.length > 0 &&
      (e.implementationStatus === 'implemented'
        ? Boolean(e.simulationComponent)
        : e.simulationComponent === null)
  );
  checkExact(
    'CAT-06',
    'Phase 1 Catalog',
    'Every catalog experiment satisfies the Standard Experiment Metadata schema',
    `total=${ALL_CATALOG_EXPERIMENTS.length}`,
    allHaveValidMetadata,
    true
  );

  const g10Strands = CURRICULUM_KNOWLEDGE_STRANDS.filter(s => s.grade === 10).length;
  const g11Strands = CURRICULUM_KNOWLEDGE_STRANDS.filter(s => s.grade === 11).length;
  const g12Strands = CURRICULUM_KNOWLEDGE_STRANDS.filter(s => s.grade === 12).length;
  checkExact(
    'CUR-01',
    'Curriculum Mapping',
    '22 Knowledge Strands across Grades 10 (8), 11 (7), and 12 (7)',
    `G10=${g10Strands}, G11=${g11Strands}, G12=${g12Strands}`,
    `${g10Strands}-${g11Strands}-${g12Strands}`,
    '8-7-7'
  );

  const strandMap = new Map(CURRICULUM_KNOWLEDGE_STRANDS.map(s => [s.id, s]));
  const allStrandMappingsValid = ALL_CATALOG_EXPERIMENTS.every(e => {
    const st = strandMap.get(e.knowledgeStrand);
    return Boolean(st) && st?.grade === e.grade;
  });
  checkExact(
    'CUR-02',
    'Curriculum Mapping',
    'Every experiment maps to a valid Knowledge Strand matching its Grade',
    'knowledgeStrand -> grade check',
    allStrandMappingsValid,
    true
  );

  // All 9 Specialized Learning Topics: 3 Grade 10 implemented, 3 Grade 11 implemented, 3 Grade 12 implemented (0 planned)
  const spec10Impl = SPECIALIZED_LEARNING_TOPICS.filter(
    t => t.grade === 10 && t.implementationStatus === 'implemented'
  ).length;
  const spec11Impl = SPECIALIZED_LEARNING_TOPICS.filter(
    t => t.grade === 11 && t.implementationStatus === 'implemented'
  ).length;
  const spec12Impl = SPECIALIZED_LEARNING_TOPICS.filter(
    t => t.grade === 12 && t.implementationStatus === 'implemented'
  ).length;
  const specPlanned = SPECIALIZED_LEARNING_TOPICS.filter(
    t => t.implementationStatus === 'planned'
  ).length;
  checkExact(
    'CUR-03',
    'Curriculum Mapping',
    'All 9 Grade 10-12 Specialized Topics implemented; 0 Specialized Topics planned',
    `CĐ10_impl=${spec10Impl}, CĐ11_impl=${spec11Impl}, CĐ12_impl=${spec12Impl}, plan=${specPlanned}`,
    `${spec10Impl}-${spec11Impl}-${spec12Impl}-${specPlanned}`,
    '3-3-3-0'
  );

  const allMapToThreeTextbooks = ALL_CATALOG_EXPERIMENTS.every(e => {
    const seriesSet = new Set(e.textbookMappings.map(m => m.textbookSeries));
    return (
      e.textbookMappings.length === 3 &&
      seriesSet.has('ket_noi_tri_thuc') &&
      seriesSet.has('chan_troi_sang_tao') &&
      seriesSet.has('canh_dieu') &&
      e.textbookMappings.every(m => m.grade === e.grade)
    );
  });
  checkExact(
    'CUR-04',
    'Multi-Textbook Compatibility',
    'Every experiment maps to KNTT, CTST, and Cánh Diều without duplicating simulation instances',
    '3 series per single experiment ID',
    allMapToThreeTextbooks,
    true
  );

  // Filter & Search Engine Verification (34 implemented: G10=11, G11=9, G12=14)
  const grade10Implemented = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
    grade: 10,
    implementationStatus: 'implemented',
  });
  const grade11Implemented = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
    grade: 11,
    implementationStatus: 'implemented',
  });
  const grade12Implemented = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
    grade: 12,
    implementationStatus: 'implemented',
  });
  checkExact(
    'FLT-01',
    'Catalog Filtering',
    'Implemented experiments distribution across Grades 10 (11), 11 (9), and 12 (14) = 34',
    'G10=11, G11=9, G12=14',
    `${grade10Implemented.length}-${grade11Implemented.length}-${grade12Implemented.length}`,
    '11-9-14'
  );

  const freeExplorationItems = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
    area: 'free-exploration',
  });
  checkExact(
    'FLT-02',
    'Catalog Filtering',
    'Free Exploration area returns all 34 verified implemented experiments',
    `planned=${PLANNED_CURRICULUM_EXPERIMENTS.length} excluded`,
    freeExplorationItems.length === 34 &&
      freeExplorationItems.every(e => e.implementationStatus === 'implemented'),
    true
  );

  const searchByConcept = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
    query: 'Gay-Lussac',
  });
  checkExact(
    'FLT-03',
    'Catalog Filtering',
    'Search by physics concept/keyword finds Ideal Gas State Equation (exp_17)',
    'query="Gay-Lussac"',
    searchByConcept.some(e => e.id === 'exp_17_ideal_gas_equation'),
    true
  );

  const filterByTextbookCD = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
    textbookSeries: 'canh_dieu',
    implementationStatus: 'implemented',
  });
  checkExact(
    'FLT-04',
    'Catalog Filtering',
    'Filtering by Cánh Diều returns all 34 shared implemented experiments',
    'textbookSeries="canh_dieu"',
    filterByTextbookCD.length,
    34
  );

  // Phase 3 Inventory Reconciliation: 34 implemented + 0 planned = 34 total
  const g10Planned = PLANNED_CURRICULUM_EXPERIMENTS.filter(e => e.grade === 10).length;
  const g11Planned = PLANNED_CURRICULUM_EXPERIMENTS.filter(e => e.grade === 11).length;
  const g12Planned = PLANNED_CURRICULUM_EXPERIMENTS.filter(e => e.grade === 12).length;
  checkExact(
    'CAT-07',
    'Phase 3 Inventory',
    'Planned experiments distribution across Grades 10 (0), 11 (0), and 12 (0) = 0 total',
    `G10=${g10Planned}, G11=${g11Planned}, G12=${g12Planned}`,
    `${g10Planned}-${g11Planned}-${g12Planned}-${PLANNED_CURRICULUM_EXPERIMENTS.length}`,
    '0-0-0-0'
  );

  checkExact(
    'CAT-08',
    'Phase 3 Inventory',
    'CATALOG_INVENTORY_SUMMARY matches exact implemented (34), planned (0), total (34)',
    'CATALOG_INVENTORY_SUMMARY',
    `${CATALOG_INVENTORY_SUMMARY.implementedCount}-${CATALOG_INVENTORY_SUMMARY.plannedCount}-${CATALOG_INVENTORY_SUMMARY.totalCount}`,
    '34-0-34'
  );

  const exp17 = PHYSICS_EXPERIMENTS.find(e => e.id === 'exp_17_ideal_gas_equation');
  const hasGayLussacInExp17 = Boolean(
    exp17 &&
      exp17.formulas.some(f => f.label.includes('Gay-Lussac')) &&
      !PLANNED_CURRICULUM_EXPERIMENTS.some(p => p.id.includes('gay_lussac'))
  );
  checkExact(
    'CAT-09',
    'Phase 2 Inventory',
    'Gay-Lussac Law treated under Option A as operating mode inside exp_17 with no duplicate planned entry',
    'Option A check',
    hasGayLussacInExp17 && CATALOG_INVENTORY_SUMMARY.gayLussacArchitecture === 'option_a_integrated_mode_in_exp_17',
    true
  );

  const implementedMappingsHonest = PHYSICS_EXPERIMENTS.every(e =>
    e.textbookMappings.every(
      tm =>
        tm.curriculumMappingStatus === 'provisional' &&
        tm.textbookReferenceStatus === 'pending_page_verification'
    )
  );
  checkExact(
    'CUR-05',
    'Verification Separation',
    'All 34 implemented experiments label textbook mappings as provisional & pending_page_verification',
    '34 implemented * 3 textbooks',
    implementedMappingsHonest,
    true
  );

  const plannedAndSpecMappingsHonest =
    PLANNED_CURRICULUM_EXPERIMENTS.every(e =>
      e.textbookMappings.every(
        tm =>
          tm.curriculumMappingStatus === 'pending_review' &&
          tm.textbookReferenceStatus === 'pending_edition_verification'
      )
    ) &&
    SPECIALIZED_LEARNING_TOPICS.every(t =>
      t.textbookMappings.every(tm =>
        t.implementationStatus === 'implemented'
          ? tm.curriculumMappingStatus === 'provisional' &&
            tm.textbookReferenceStatus === 'pending_page_verification'
          : tm.curriculumMappingStatus === 'pending_review' &&
            tm.textbookReferenceStatus === 'pending_edition_verification'
      )
    );
  checkExact(
    'CUR-06',
    'Verification Separation',
    'Planned items & specialized topics preserve accurate curriculumMappingStatus and textbookReferenceStatus',
    '8 planned + 9 specialized * 3 textbooks',
    plannedAndSpecMappingsHonest,
    true
  );

  const noInventedChapterOrLessonNumbers = ALL_CATALOG_EXPERIMENTS.every(e =>
    e.textbookMappings.every(
      tm =>
        !/Chương\s+[IVXLCDM0-9]+\s*:/i.test(tm.chapterOrTopic) &&
        !/Bài\s+[0-9–-]+\s*:/i.test(tm.lessonTitle)
    )
  );
  checkExact(
    'CUR-07',
    'Verification Separation',
    'No invented textbook chapter numbers or lesson numbers in unverified mappings',
    'regex check across 102 mappings',
    noInventedChapterOrLessonNumbers,
    true
  );

  // =========================================================================
  // 17. PHASE 1.1 & PHASE 2 AUDIT: CANONICAL IDS FREEZE & REFINED PHYSICS MODELS
  // =========================================================================
  checkExact(
    'CAT-10a',
    'Phase 2 Catalog Freeze',
    'Canonical Grade 11 expansion experiment IDs (4 items) are now implemented in PHYSICS_EXPERIMENTS and 0 remain planned',
    'Grade 11 expansion IDs',
    PHYSICS_EXPERIMENTS.filter(e => e.grade === 11 && e.number >= 27)
      .map(e => e.id)
      .join(',') +
      `|planned=${PLANNED_CURRICULUM_EXPERIMENTS.filter(e => e.grade === 11).length}`,
    CATALOG_INVENTORY_SUMMARY.canonicalGrade11ExpansionIds.join(',') + '|planned=0'
  );

  checkExact(
    'CAT-10b',
    'Phase 3 Catalog Freeze',
    'Canonical Grade 12 expansion experiment IDs (4 items) are now implemented in PHYSICS_EXPERIMENTS and 0 remain planned',
    'Grade 12 expansion IDs',
    PHYSICS_EXPERIMENTS.filter(e => e.grade === 12 && e.number >= 31)
      .map(e => e.id)
      .join(',') +
      `|planned=${PLANNED_CURRICULUM_EXPERIMENTS.filter(e => e.grade === 12).length}`,
    CATALOG_INVENTORY_SUMMARY.canonicalGrade12ExpansionIds.join(',') + '|planned=0'
  );

  checkExact(
    'CAT-11',
    'Phase 3 Catalog Freeze',
    'All 9 Specialized Learning Topic IDs match frozen catalog specification (9 implemented, 0 planned)',
    '9 specialized topic IDs',
    SPECIALIZED_LEARNING_TOPICS.map(t => t.id).join(','),
    [
      ...CATALOG_INVENTORY_SUMMARY.canonicalSpecializedTopicIds.grade10Implemented,
      ...CATALOG_INVENTORY_SUMMARY.canonicalSpecializedTopicIds.grade11Implemented,
      ...CATALOG_INVENTORY_SUMMARY.canonicalSpecializedTopicIds.grade12Implemented,
    ].join(',')
  );

  const muAudit = calculateMeasurementUncertainty({
    trials: [2.0, 2.02, 1.98, 2.01, 1.99],
    instrumentResolution: 0.01,
    instrumentErrorFactor: 0.5,
    indirectFreeFallHeightMeters: 2.0,
    indirectHeightUncertaintyMeters: 0.005,
  });
  checkNumeric(
    'MU-04a',
    'Measurement & Uncertainty',
    'Standard error of the mean u_A = s_A_bar = s / sqrt(n)',
    '5 trials, s / sqrt(5)',
    muAudit.standardErrorOfMean,
    muAudit.sampleStdDev / Math.sqrt(5),
    1e-6
  );
  checkNumeric(
    'MU-04b',
    'Measurement & Uncertainty',
    'Rectangular-distribution Type B standard uncertainty u_B = Delta_A_dc / sqrt(3)',
    'Delta_A_dc = 0.005 -> u_B = 0.005 / sqrt(3)',
    muAudit.rectangularStandardUncertainty,
    0.005 / Math.sqrt(3),
    1e-6
  );
  checkNumeric(
    'MU-04c',
    'Measurement & Uncertainty',
    'ISO GUM root-sum-square combined standard uncertainty u_c = sqrt(u_A^2 + u_B^2)',
    'sqrt(s_A_bar^2 + (0.005/sqrt(3))^2)',
    muAudit.quadratureCombinedUncertainty,
    Math.hypot(muAudit.standardErrorOfMean, 0.005 / Math.sqrt(3)),
    1e-6
  );
  const muBoundarySingle = calculateMeasurementUncertainty({
    trials: [10.0],
    instrumentResolution: 0.1,
    instrumentErrorFactor: 0.5,
  });
  checkExact(
    'MU-04d',
    'Measurement & Uncertainty',
    'Boundary case n=1: sampleStdDev=0, standardError=0, linear bound=Delta_A_dc, u_c=u_B',
    'trials=[10.0], res=0.1, factor=0.5',
    muBoundarySingle.sampleStdDev === 0 &&
      muBoundarySingle.standardErrorOfMean === 0 &&
      Math.abs(muBoundarySingle.totalUncertainty - 0.05) < 1e-9 &&
      Math.abs(muBoundarySingle.quadratureCombinedUncertainty - 0.05 / Math.sqrt(3)) < 1e-9,
    true
  );

  const feAudit = calculateForcesAndMomentsEquilibrium({
    f1Magnitude: 30,
    f1AngleDeg: 0,
    f2Magnitude: 40,
    f2AngleDeg: 90,
    leftForceMagnitude: 20,
    leftDistanceFromPivot: 0.6,
    leftForceAngleDeg: 90,
    rightForceMagnitude: 30,
    rightDistanceFromPivot: 0.4,
    rightForceAngleDeg: 90,
    beamMassKg: 1.0,
    pivotPositionMeters: 0,
    g: 9.8,
  });
  checkNumeric(
    'FE-06',
    'Forces & Equilibrium',
    'Pivot vertical pin reaction force R_O equals sum of downward perpendicular loads plus beam weight',
    'F_left=20N(90°), F_right=30N(90°), m_beam=1kg, g=9.8',
    feAudit.totalPinReactionForceN,
    20 + 30 + 1.0 * 9.8,
    1e-4
  );

  const weStopAudit = calculateWorkAndMechanicalEnergy({
    massKg: 2.0,
    initialHeightMeters: 0,
    initialSpeedMps: 4.0,
    appliedForceN: 0,
    forceAngleDeg: 0,
    inclineAngleDeg: 0,
    displacementMeters: 10.0,
    muK: 0.5,
    gravityMps2: 9.8,
    durationSeconds: 5.0,
  });
  checkExact(
    'WE-06a',
    'Work & Energy',
    'Horizontal block with initial KE=16J and friction F_ms=9.8N stops before s=10m',
    'v0=4m/s, muK=0.5, s_req=10m > s_stop=1.6327m',
    weStopAudit.hasStoppedDueToFriction && weStopAudit.finalSpeedMps === 0,
    true
  );
  checkNumeric(
    'WE-06b',
    'Work & Energy',
    'Stopping distance s_stop = W_d0 / F_ms = 16 / 9.8 m',
    'W_d0=16J, F_ms=9.8N',
    weStopAudit.stoppingDistanceM ?? 0,
    16 / 9.8,
    1e-4
  );
  checkNumeric(
    'WE-06c',
    'Work & Energy',
    'Dissipated thermal energy Q_ms clamps at initial mechanical energy (16 J) after block stops',
    'Q_ms <= W_0',
    weStopAudit.thermalEnergyDissipatedJ,
    16.0,
    1e-4
  );

  // =========================================================================
  // 18. PHASE 1.2 AUDIT: CELESTIAL MERIDIAN ALTITUDE & IPCC CO2 RADIATIVE FORCING
  // =========================================================================
  // Case 18A: Hanoi (φ = +21.0°N) at June Solstice (month=6, δ = +23.44°)
  // h_max = 90° - |21.0° - 23.44°| = 87.56° (culminates north of zenith)
  const skyHanoiJune = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: 21.0,
    axialTiltDeg: 23.44,
    orbitalMonth: 6,
  });
  checkNumeric(
    'SKY-01',
    'Celestial Mechanics (10.2)',
    'Northern Hemisphere June Solstice upper-meridian altitude h_max = 90° - |φ - δ|',
    'φ=+21.0°, δ=+23.44° -> h_max=87.56°',
    skyHanoiJune.upperMeridianAltitudeDeg,
    87.56,
    1e-5
  );

  // Case 18B: Hanoi (φ = +21.0°N) at December Solstice (month=12, δ = -23.44°)
  // h_max = 90° - |21.0° - (-23.44°)| = 90° - 44.44° = 45.56° (culminates south of zenith)
  const skyHanoiDec = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: 21.0,
    axialTiltDeg: 23.44,
    orbitalMonth: 12,
  });
  checkNumeric(
    'SKY-02',
    'Celestial Mechanics (10.2)',
    'Northern Hemisphere December Solstice upper-meridian altitude h_max = 90° - |φ - δ|',
    'φ=+21.0°, δ=-23.44° -> h_max=45.56°',
    skyHanoiDec.upperMeridianAltitudeDeg,
    45.56,
    1e-5
  );

  // Case 18C: Southern Hemisphere Sydney (φ = -33.9°S) at June (δ = +23.44°) and December (δ = -23.44°)
  // June: h_max = 90° - |-33.9° - 23.44°| = 90° - 57.34° = 32.66°
  // Dec:  h_max = 90° - |-33.9° - (-23.44°)| = 90° - 10.46° = 79.54°; Polaris not visible
  const skySydneyJune = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: -33.9,
    axialTiltDeg: 23.44,
    orbitalMonth: 6,
  });
  const skySydneyDec = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: -33.9,
    axialTiltDeg: 23.44,
    orbitalMonth: 12,
  });
  checkExact(
    'SKY-03',
    'Celestial Mechanics (10.2)',
    'Southern Hemisphere (φ=-33.9°) June (32.66°) & Dec (79.54°) altitudes and Polaris below horizon',
    'φ=-33.9°, δ=±23.44°',
    Math.abs(skySydneyJune.upperMeridianAltitudeDeg - 32.66) < 1e-5 &&
      Math.abs(skySydneyDec.upperMeridianAltitudeDeg - 79.54) < 1e-5 &&
      skySydneyDec.isPolarisVisible === false &&
      skySydneyDec.polarisApproxAltitudeDeg === null,
    true
  );

  // Case 18D: Equinox (month=3, δ = 0°) at Equator (φ = 0°) -> h_max = 90° (zenith) and dayLength = 12.0 h
  const skyEquinoxEq = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: 0,
    axialTiltDeg: 23.44,
    orbitalMonth: 3,
  });
  checkExact(
    'SKY-04',
    'Celestial Mechanics (10.2)',
    'Equinox at Equator (φ=0°, δ=0°): h_max = 90° at zenith and 12.0h daylight',
    'φ=0°, δ=0°',
    Math.abs(skyEquinoxEq.upperMeridianAltitudeDeg - 90) < 1e-6 &&
      skyEquinoxEq.meridianBearing === 'zenith' &&
      Math.abs(skyEquinoxEq.dayLengthHours - 12) < 1e-6,
    true
  );

  // Case 18E: Circumpolar vs Never-rises at Arctic latitude φ = +70°N
  const skyArcticSummer = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: 70,
    declinationDeg: 23.44,
  });
  const skyArcticWinter = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: 70,
    declinationDeg: -23.44,
  });
  checkExact(
    'SKY-05',
    'Celestial Mechanics (10.2)',
    'Arctic latitude φ=+70°: circumpolar in summer (δ=+23.44°) and never_rises in winter (δ=-23.44°)',
    'φ=+70°, δ=±23.44°',
    skyArcticSummer.diurnalRegime === 'circumpolar' &&
      skyArcticWinter.diurnalRegime === 'never_rises' &&
      skyArcticWinter.rawUpperMeridianAltitudeDeg < 0,
    true
  );

  // Case 18E-2 (Phase 1.2.1 Regression): Audit all geographic presets in EARTH_AND_SKY_GEOGRAPHIC_PRESETS
  const hanoiPreset = EARTH_AND_SKY_GEOGRAPHIC_PRESETS.find(p => p.id === 'hanoi')!;
  const hcmcPreset = EARTH_AND_SKY_GEOGRAPHIC_PRESETS.find(p => p.id === 'hcmc')!;
  const equatorPreset = EARTH_AND_SKY_GEOGRAPHIC_PRESETS.find(p => p.id === 'equator')!;
  const sydneyPreset = EARTH_AND_SKY_GEOGRAPHIC_PRESETS.find(p => p.id === 'sydney')!;

  checkExact(
    'SKY-06',
    'Celestial Mechanics (10.2)',
    'All 4 geographic presets have exact signed latitudes (+21.0, +10.8, 0.0, -33.9) and unambiguous °N / °S labels',
    'Hanoi(+21°N), HCMC(+10.8°N), Equator(0°), Sydney(-33.9° / 33.9°S)',
    hanoiPreset.latitudeDeg === 21.0 &&
      hanoiPreset.hemisphere === 'northern' &&
      hanoiPreset.buttonLabel.includes('21.0°N') &&
      hcmcPreset.latitudeDeg === 10.8 &&
      hcmcPreset.hemisphere === 'northern' &&
      hcmcPreset.buttonLabel.includes('10.8°N') &&
      equatorPreset.latitudeDeg === 0.0 &&
      equatorPreset.hemisphere === 'equator' &&
      sydneyPreset.latitudeDeg === -33.9 &&
      sydneyPreset.hemisphere === 'southern' &&
      sydneyPreset.buttonLabel.includes('33.9°S') &&
      !sydneyPreset.buttonLabel.includes('33.9°N') &&
      formatGeographicLatitude(sydneyPreset.latitudeDeg) === '33.9°S (-33.9° Nam)',
    true
  );

  // Case 18E-3 (Phase 1.2.1 Regression): Pass actual sydneyPreset.latitudeDeg into calculateCelestialMeridianAndSky
  const sydneyPresetJune = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: sydneyPreset.latitudeDeg,
    axialTiltDeg: 23.44,
    orbitalMonth: 6,
  });
  const sydneyPresetDec = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: sydneyPreset.latitudeDeg,
    axialTiltDeg: 23.44,
    orbitalMonth: 12,
  });
  checkExact(
    'SKY-07',
    'Celestial Mechanics (10.2)',
    'Sydney preset (-33.9°) calculates June=32.66°, Dec=79.54°, hemisphere=southern, Polaris hidden, bearing=north_of_zenith',
    `sydneyPreset.latitudeDeg=${sydneyPreset.latitudeDeg}`,
    sydneyPresetJune.hemisphere === 'southern' &&
      sydneyPresetJune.formattedLatitude === '33.9°S (-33.9° Nam)' &&
      Math.abs(sydneyPresetJune.upperMeridianAltitudeDeg - 32.66) < 1e-5 &&
      Math.abs(sydneyPresetDec.upperMeridianAltitudeDeg - 79.54) < 1e-5 &&
      sydneyPresetJune.isPolarisVisible === false &&
      sydneyPresetJune.polarisApproxAltitudeDeg === null &&
      sydneyPresetJune.meridianBearing === 'north_of_zenith' &&
      sydneyPresetDec.meridianBearing === 'north_of_zenith',
    true
  );

  // Case 18E-4 (Phase 1.2.1 Regression): Hemisphere-dependent culmination bearings & Southern Hemisphere circumpolar/never-rises
  const shTropicalDec = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: -10.0,
    declinationDeg: -23.44, // δ < φ (-23.44° < -10.0°) -> culminates south of zenith
  });
  const antarcticWinter = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: -70.0,
    declinationDeg: 23.44, // June Solstice in Antarctica -> never rises (h_raw = -3.44° < 0, clamped h_max = 0)
  });
  const antarcticSummer = calculateCelestialMeridianAndSky({
    observerLatitudeDeg: -70.0,
    declinationDeg: -23.44, // Dec Solstice in Antarctica -> circumpolar (h_lower = +3.44° > 0)
  });
  checkExact(
    'SKY-08',
    'Celestial Mechanics (10.2)',
    'Both-hemisphere culmination bearings (north_of_zenith vs south_of_zenith) and Antarctic circumpolar/never_rises regimes',
    'Hanoi(June:N, Dec:S), Sydney(June/Dec:N), φ=-10°(Dec:S), φ=-70°(June:never_rises, Dec:circumpolar)',
    skyHanoiJune.meridianBearing === 'north_of_zenith' &&
      skyHanoiDec.meridianBearing === 'south_of_zenith' &&
      shTropicalDec.meridianBearing === 'south_of_zenith' &&
      antarcticWinter.diurnalRegime === 'never_rises' &&
      antarcticWinter.rawUpperMeridianAltitudeDeg < 0 &&
      antarcticWinter.upperMeridianAltitudeDeg === 0 &&
      antarcticSummer.diurnalRegime === 'circumpolar' &&
      antarcticSummer.lowerMeridianAltitudeDeg > 0,
    true
  );

  // Case 18F: IPCC Logarithmic CO2 Radiative Forcing ΔF = 5.35 * ln(C / C0)
  const ghBaseline = calculateGreenhouseRadiativeForcing({
    co2ConcentrationPpm: 280,
    baselineCo2Ppm: 280,
  });
  const ghDoubled = calculateGreenhouseRadiativeForcing({
    co2ConcentrationPpm: 560,
    baselineCo2Ppm: 280,
    climateSensitivityLambda: 0.8,
  });
  const ghGlacial = calculateGreenhouseRadiativeForcing({
    co2ConcentrationPpm: 180,
    baselineCo2Ppm: 280,
  });
  const ghInvalidZero = calculateGreenhouseRadiativeForcing({
    co2ConcentrationPpm: 0,
    baselineCo2Ppm: 280,
  });
  const ghInvalidNeg = calculateGreenhouseRadiativeForcing({
    co2ConcentrationPpm: -100,
    baselineCo2Ppm: 280,
  });
  checkNumeric(
    'GH-01',
    'Greenhouse Forcing (10.3)',
    'Baseline CO2 concentration C = C0 = 280 ppm gives ΔF = 0 W/m²',
    'C=280, C0=280',
    ghBaseline.radiativeForcingWm2,
    0,
    1e-9
  );
  checkNumeric(
    'GH-02',
    'Greenhouse Forcing (10.3)',
    'Doubled CO2 concentration C = 560 ppm gives ΔF = 5.35 * ln(2) ≈ 3.708339 W/m²',
    'C=560, C0=280',
    ghDoubled.radiativeForcingWm2,
    5.35 * Math.log(2),
    1e-6
  );
  checkExact(
    'GH-03',
    'Greenhouse Forcing (10.3)',
    'Sub-baseline glacial CO2 (180 ppm) gives negative ΔF, and invalid/zero inputs are safely handled without NaN',
    'C=180 (<0), C=0 & C=-100 (safe fallback)',
    ghGlacial.radiativeForcingWm2 < 0 &&
      Math.abs(ghGlacial.radiativeForcingWm2 - 5.35 * Math.log(180 / 280)) < 1e-6 &&
      ghInvalidZero.isValidInput === false &&
      Number.isFinite(ghInvalidZero.radiativeForcingWm2) &&
      ghInvalidZero.radiativeForcingWm2 === 0 &&
      ghInvalidNeg.isValidInput === false &&
      ghInvalidNeg.radiativeForcingWm2 === 0,
    true
  );

  // Case 18G: Verify Circular Motion controlMode ('linear_speed' vs 'angular_speed') & Collision contactTimeSeconds
  const cmConstV_R1 = calculateUniformCircularMotion({
    massKg: 2,
    radiusMeters: 1,
    linearSpeedMps: 4,
    controlMode: 'linear_speed',
  });
  const cmConstV_R2 = calculateUniformCircularMotion({
    massKg: 2,
    radiusMeters: 2,
    linearSpeedMps: 4,
    controlMode: 'linear_speed',
  });
  const cmConstW_R1 = calculateUniformCircularMotion({
    massKg: 2,
    radiusMeters: 1,
    angularSpeedRadPerSec: 3,
    controlMode: 'angular_speed',
  });
  const cmConstW_R2 = calculateUniformCircularMotion({
    massKg: 2,
    radiusMeters: 2,
    angularSpeedRadPerSec: 3,
    controlMode: 'angular_speed',
  });
  checkExact(
    'CM-05',
    'Circular Motion',
    'Doubling R halves a_ht in constant-v mode (v²/R) and doubles a_ht in constant-ω mode (ω²R)',
    'R: 1m -> 2m',
    Math.abs(cmConstV_R2.centripetalAccelerationMps2 - 0.5 * cmConstV_R1.centripetalAccelerationMps2) < 1e-6 &&
      Math.abs(cmConstW_R2.centripetalAccelerationMps2 - 2.0 * cmConstW_R1.centripetalAccelerationMps2) < 1e-6,
    true
  );

  const colShortDt = calculateOneDimensionalCollision({
    m1Kg: 2,
    v1InitialMps: 5,
    m2Kg: 2,
    v2InitialMps: 0,
    restitution: 1,
    contactTimeSeconds: 0.02,
  });
  const colLongDt = calculateOneDimensionalCollision({
    m1Kg: 2,
    v1InitialMps: 5,
    m2Kg: 2,
    v2InitialMps: 0,
    restitution: 1,
    contactTimeSeconds: 0.1,
  });
  checkNumeric(
    'CL-06',
    'Momentum & Collisions',
    'Reducing contact duration Δt from 0.10s to 0.02s increases average impact force F_tb = |Δp|/Δt by 5x',
    'Δp=10 N·s, Δt=0.02s vs 0.10s',
    colShortDt.averageImpactForceN / colLongDt.averageImpactForceN,
    5.0,
    1e-6
  );

  // =========================================================================
  // 19. PHASE 2 GRADE 11 CORE EXPERIMENTS (#27–#30) & SPECIALIZED TOPICS (11.1–11.3)
  // =========================================================================

  // --- Experiment #27: Harmonic Oscillations (exp_planned_g11_harmonic_oscillations) ---
  // Mass-spring: m = 1.0 kg, k = 100 N/m, A = 0.10 m, φ = 0 -> ω = 10 rad/s, T = 2π/10 ≈ 0.6283185 s
  const shmSpringT0 = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100,
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: 0,
  });
  const shmSpringQuarterT = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100,
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: shmSpringT0.periodSeconds / 4,
  });
  checkNumeric(
    'SHM-01',
    'Harmonic Oscillations (#27)',
    'Mass-spring angular frequency ω = sqrt(k/m) and period T = 2π*sqrt(m/k)',
    'm=1.0kg, k=100N/m',
    shmSpringT0.angularFrequencyRadPerSec,
    10.0,
    1e-6
  );
  checkExact(
    'SHM-02',
    'Harmonic Oscillations (#27)',
    'At t=0 (φ=0): x=+A, v=0, a=-ω²A=-10 m/s², E_p=0.5J, E_k=0J; at t=T/4: x=0, v=-ωA=-1 m/s, E_k=0.5J, E_p=0J',
    'A=0.10m, ω=10rad/s',
    Math.abs(shmSpringT0.displacementMeters - 0.1) < 1e-6 &&
      Math.abs(shmSpringT0.velocityMps) < 1e-6 &&
      Math.abs(shmSpringT0.accelerationMps2 - -10.0) < 1e-6 &&
      Math.abs(shmSpringT0.potentialEnergyJ - 0.5) < 1e-6 &&
      Math.abs(shmSpringQuarterT.displacementMeters) < 1e-6 &&
      Math.abs(shmSpringQuarterT.velocityMps - -1.0) < 1e-6 &&
      Math.abs(shmSpringQuarterT.kineticEnergyJ - 0.5) < 1e-6 &&
      Math.abs(shmSpringQuarterT.totalMechanicalEnergyJ - 0.5) < 1e-9,
    true
  );

  // Simple pendulum: L = 0.98 m, g = 9.8 m/s² -> ω = sqrt(10) ≈ 3.16227766 rad/s, T = 2π/sqrt(10) ≈ 1.98691765 s
  const shmPendSmall = calculateHarmonicOscillation({
    oscillatorType: 'pendulum',
    massKg: 2.0,
    pendulumLengthMeters: 0.98,
    gravityMps2: 9.8,
    amplitudeMeters: 0.1, // α_0 ≈ 5.85° <= 10°
    initialPhaseRad: 0,
    timeSeconds: 0.35,
  });
  const shmPendLarge = calculateHarmonicOscillation({
    oscillatorType: 'pendulum',
    massKg: 5.0, // changing mass does not change T
    pendulumLengthMeters: 0.98,
    gravityMps2: 9.8,
    amplitudeMeters: 0.25, // α_0 ≈ 14.6° > 10°
    initialPhaseRad: 0,
    timeSeconds: 0.35,
  });
  checkExact(
    'SHM-03',
    'Harmonic Oscillations (#27)',
    'Simple pendulum period T = 2π√(L/g) is independent of mass m and flags small-angle validity (α₀ ≤ 10°)',
    'L=0.98m, g=9.8m/s², m=2kg vs 5kg, A=0.10m(5.85°) vs 0.25m(14.6°)',
    Math.abs(shmPendSmall.periodSeconds - (2 * Math.PI) / Math.sqrt(10)) < 1e-6 &&
      Math.abs(shmPendSmall.periodSeconds - shmPendLarge.periodSeconds) < 1e-9 &&
      shmPendSmall.isSmallAngleApproximationValid === true &&
      shmPendLarge.isSmallAngleApproximationValid === false &&
      Math.abs(
        shmPendSmall.potentialEnergyJ +
          shmPendSmall.kineticEnergyJ -
          shmPendSmall.totalMechanicalEnergyJ
      ) < 1e-9,
    true
  );

  // --- Experiment #28: Sound Waves & Acoustic Resonance (exp_planned_g11_sound_waves) ---
  const sndAir20 = calculateSoundWaveAndResonance({
    medium: 'air',
    airTemperatureC: 20, // v = 331 + 0.6*20 = 343 m/s
    frequencyHz: 686, // λ = 343 / 686 = 0.50 m
    resonatorLengthMeters: 0.85,
    boundaryCondition: 'pipe_open_open',
    modeIndexN: 2, // f_2 = 2 * 343 / (2 * 0.85) = 403.5294 Hz
  });
  const sndOpenClosed = calculateSoundWaveAndResonance({
    medium: 'air',
    airTemperatureC: 20, // v = 343 m/s
    frequencyHz: 300,
    resonatorLengthMeters: 0.85,
    boundaryCondition: 'pipe_open_closed',
    modeIndexN: 2, // 2nd mode -> odd harmonic m = 2*2 - 1 = 3 -> f_3 = 3 * 343 / (4 * 0.85) = 302.647 Hz
  });
  const sndVacuum = calculateSoundWaveAndResonance({
    medium: 'vacuum',
    frequencyHz: 440,
  });
  checkExact(
    'SND-01',
    'Sound Waves (#28)',
    'Speed of sound in air at 20°C (v = 343 m/s), wavelength λ = v/f = 0.50 m, and vacuum non-propagation safeguard',
    'T_C=20°C, f=686Hz, vacuum',
    Math.abs(sndAir20.waveSpeedMps - 343) < 1e-6 &&
      Math.abs(sndAir20.wavelengthMeters - 0.5) < 1e-6 &&
      sndVacuum.canPropagate === false &&
      sndVacuum.waveSpeedMps === 0 &&
      sndVacuum.wavelengthMeters === 0,
    true
  );
  checkExact(
    'SND-02',
    'Sound Waves (#28)',
    'Standing-wave harmonics: open-open f_n = n*v/(2L) vs open-closed odd harmonics f_n = (2n-1)*v/(4L)',
    'L=0.85m, v=343m/s, n=2',
    Math.abs(sndAir20.resonantFrequencyHz - (2 * 343) / (2 * 0.85)) < 1e-5 &&
      sndOpenClosed.harmonicMultipleM === 3 &&
      Math.abs(sndOpenClosed.resonantFrequencyHz - (3 * 343) / (4 * 0.85)) < 1e-5 &&
      sndOpenClosed.nodeCount === 2 &&
      sndOpenClosed.antinodeCount === 2,
    true
  );

  // --- Experiment #29: Electromagnetic Waves & Spectrum (exp_planned_g11_em_waves_spectrum) ---
  const emGreen = calculateElectromagneticWaveAndPhoton({
    wavelengthMeters: 500e-9, // 500 nm visible green light
    electricFieldAmplitudeVPerM: 300,
    slitSeparationMm: 1.0,
    screenDistanceMeters: 2.0,
  });
  const expectedFreq500nm = GRADE11_CONSTANTS.SPEED_OF_LIGHT_C / 500e-9;
  const expectedPhotonJ = GRADE11_CONSTANTS.PLANCK_H * expectedFreq500nm;
  const expectedPhotonEv = expectedPhotonJ / GRADE11_CONSTANTS.ELEMENTARY_CHARGE_E;
  checkExact(
    'EMW-01',
    'EM Waves & Spectrum (#29)',
    'Dispersion c = f*λ, orthogonal amplitude ratio E0 = c*B0, photon energy E = hf (J & eV), and Young fringe i = λD/a',
    'λ=500nm, E0=300V/m, a=1.0mm, D=2.0m',
    Math.abs(emGreen.frequencyHz - expectedFreq500nm) < 1 &&
      Math.abs(
        emGreen.magneticFieldAmplitudeTesla - 300 / GRADE11_CONSTANTS.SPEED_OF_LIGHT_C
      ) < 1e-15 &&
      Math.abs(emGreen.photonEnergyJoules - expectedPhotonJ) < 1e-28 &&
      Math.abs(emGreen.photonEnergyEv - expectedPhotonEv) < 1e-5 &&
      Math.abs(emGreen.youngFringeSpacingMm - 1.0) < 1e-6 &&
      emGreen.bandId === 'visible' &&
      emGreen.isVisibleLight === true,
    true
  );

  const emBandsCheck = [
    calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 10 }).bandId, // radio
    calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 0.02 }).bandId, // microwave
    calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 10e-6 }).bandId, // infrared
    calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 550e-9 }).bandId, // visible
    calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 100e-9 }).bandId, // ultraviolet
    calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 0.5e-9 }).bandId, // xray
    calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 1e-12 }).bandId, // gamma
  ];
  checkExact(
    'EMW-02',
    'EM Waves & Spectrum (#29)',
    'All 7 ordered EM spectrum regions classify accurately from Radio to Gamma',
    '7 representative wavelengths',
    emBandsCheck.join(','),
    'radio,microwave,infrared,visible,ultraviolet,xray,gamma'
  );

  // --- Experiment #30: Capacitor Charging & Discharging (exp_planned_g11_capacitor_charge_discharge) ---
  // R = 1000 Ω, C = 1000 μF -> τ = 1.0 s, V_s = 10 V
  const rcChargeTau = calculateRCCircuitTransient({
    mode: 'charging',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000,
    timeSeconds: 1.0, // t = 1τ
  });
  const rcDischargeTau = calculateRCCircuitTransient({
    mode: 'discharging',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000,
    timeSeconds: 1.0, // t = 1τ
  });
  checkExact(
    'RCC-01',
    'RC Circuit (#30)',
    'Charging at t=τ reaches V_s*(1 - 1/e) ≈ 6.3212 V and discharging at t=τ reaches V_0/e ≈ 3.6788 V with negative current',
    'R=1000Ω, C=1000μF (τ=1.0s), V_s=10V',
    Math.abs(rcChargeTau.timeConstantTauSeconds - 1.0) < 1e-9 &&
      Math.abs(rcChargeTau.capacitorVoltageV - 10 * (1 - Math.exp(-1))) < 1e-6 &&
      Math.abs(rcChargeTau.currentAmps - (10 / 1000) * Math.exp(-1)) < 1e-8 &&
      Math.abs(
        rcChargeTau.storedEnergyJoules -
          0.5 * 1e-3 * Math.pow(10 * (1 - Math.exp(-1)), 2)
      ) < 1e-8 &&
      Math.abs(rcDischargeTau.capacitorVoltageV - 10 * Math.exp(-1)) < 1e-6 &&
      Math.abs(rcDischargeTau.currentAmps - -(10 / 1000) * Math.exp(-1)) < 1e-8,
    true
  );

  // --- Specialized Topic 11.1: Gravitational Fields (spec_11_1_gravitational_fields) ---
  const grvSurface = calculateGravitationalFieldAndForce({
    presetId: 'earth',
    testMassKg: 100,
    radialDistanceKm: 6371, // r = R
  });
  const grvDoubleR = calculateGravitationalFieldAndForce({
    presetId: 'earth',
    testMassKg: 100,
    radialDistanceKm: 2 * 6371, // r = 2R -> g = g_0 / 4
  });
  const grvInsideInvalid = calculateGravitationalFieldAndForce({
    presetId: 'earth',
    testMassKg: 100,
    radialDistanceKm: 3000, // r < R -> triggers exterior point-mass safeguard
  });
  checkExact(
    'GRV-01',
    'Gravitational Fields (11.1)',
    'Inverse-square law g(2R) = g(R)/4, F = m*g, v_1 = sqrt(GM/r), and exterior safeguard for r < R',
    'Earth R=6371km, r=R vs r=2R vs r=3000km',
    Math.abs(grvDoubleR.fieldStrengthMps2 - 0.25 * grvSurface.fieldStrengthMps2) < 1e-6 &&
      Math.abs(grvSurface.gravitationalForceN - 100 * grvSurface.fieldStrengthMps2) < 1e-5 &&
      grvSurface.isOutsideOrOnSurface === true &&
      grvInsideInvalid.isOutsideOrOnSurface === false &&
      grvInsideInvalid.effectiveRadialDistanceKm === 6371,
    true
  );

  // --- Specialized Topic 11.2: Radio-Wave Transmission (spec_11_2_radio_wave_transmission) ---
  const radAmNormal = calculateRadioWaveModulation({
    modulationType: 'AM',
    carrierFreqKHz: 100,
    carrierAmplitudeV: 5,
    messageFreqKHz: 10,
    amModulationIndexKa: 0.6,
  });
  const radAmOver = calculateRadioWaveModulation({
    modulationType: 'AM',
    carrierFreqKHz: 100,
    carrierAmplitudeV: 5,
    messageFreqKHz: 10,
    amModulationIndexKa: 1.25,
  });
  const radFm = calculateRadioWaveModulation({
    modulationType: 'FM',
    carrierFreqKHz: 100,
    carrierAmplitudeV: 5,
    messageFreqKHz: 10,
    fmFreqDeviationKHz: 30, // β = 30/10 = 3, Carson B_FM = 2*(30 + 10) = 80 kHz
  });
  checkExact(
    'RAD-01',
    'Radio Transmission (11.2)',
    'AM bandwidth 2*f_m, overmodulation detection (k_a > 1), and FM modulation index β = Δf/f_m & Carson bandwidth',
    'f_c=100kHz, f_m=10kHz, k_a=0.6 vs 1.25, Δf=30kHz',
    Math.abs(radAmNormal.bandwidthKHz - 20) < 1e-6 &&
      radAmNormal.isAmOvermodulated === false &&
      radAmOver.isAmOvermodulated === true &&
      Math.abs(radFm.fmModulationIndexBeta - 3.0) < 1e-6 &&
      Math.abs(radFm.bandwidthKHz - 80.0) < 1e-6,
    true
  );

  // --- Specialized Topic 11.3: Introduction to Electronics (spec_11_3_intro_electronics) ---
  const elcForward = calculateIntroElectronicsCircuit({
    diodeType: 'led_red', // V_F = 1.8 V
    dcSupplyVoltageV: 5.0,
    seriesResistanceOhms: 160, // I = (5.0 - 1.8) / 160 = 0.02 A = 20 mA
    rectifierMode: 'full_wave_bridge',
    acPeakVoltageV: 12,
    acFrequencyHz: 50,
  });
  const elcReverse = calculateIntroElectronicsCircuit({
    diodeType: 'led_red',
    dcSupplyVoltageV: -5.0,
    seriesResistanceOhms: 160,
    rectifierMode: 'half_wave',
    acPeakVoltageV: 12,
    acFrequencyHz: 50,
  });
  checkExact(
    'ELC-01',
    'Intro Electronics (11.3)',
    'LED forward current I = (V_in - V_F)/R = 20 mA, reverse bias blocking I = 0 mA, and half-wave vs full-wave bridge rectification',
    'LED Red V_F=1.8V, V_in=±5V, R=160Ω, V_peak=12V(50Hz)',
    elcForward.biasState === 'forward_conducting' &&
      Math.abs(elcForward.forwardCurrentMilliAmps - 20.0) < 1e-5 &&
      elcReverse.biasState === 'reverse_blocked' &&
      elcReverse.forwardCurrentMilliAmps === 0 &&
      elcForward.rippleFrequencyHz === 100 &&
      elcReverse.rippleFrequencyHz === 50 &&
      Math.abs(elcForward.rectifiedPeakVoltageV - (12 - 1.4)) < 1e-6 &&
      Math.abs(elcReverse.rectifiedPeakVoltageV - (12 - 0.7)) < 1e-6,
    true
  );

  // =========================================================================
  // 20. PHASE 2.1 ACCEPTANCE AUDIT: FROZEN ORIGINAL 20 IDS & ANALYTICAL REGRESSION TESTS
  // =========================================================================

  // --- CAT-12: Verify all 20 frozen original experiment IDs (#1–#20) are preserved intact ---
  const frozenOriginal20Ids = [
    'exp_1_linear_motion',
    'exp_2_inclined_plane',
    'exp_3_horizontal_projectile',
    'exp_4_oblique_projectile',
    'exp_5_newton_laws',
    'exp_6_wave_interference',
    'exp_7_standing_waves',
    'exp_8_coulomb_two_charges',
    'exp_9_multiple_charges',
    'exp_10_dc_circuit_lab',
    'exp_11_thermal_equilibrium',
    'exp_12_thermal_expansion',
    'exp_13_phase_changes',
    'exp_14_kinetic_gas_model',
    'exp_15_boyle_law',
    'exp_16_charles_law',
    'exp_17_ideal_gas_equation',
    'exp_18_bar_magnet',
    'exp_19_straight_wire_field',
    'exp_20_loop_solenoid_field',
  ];
  const actualFirst20Ids = PHYSICS_EXPERIMENTS.slice(0, 20).map(e => e.id);
  const exp11Record = PHYSICS_EXPERIMENTS.find(e => e.id === 'exp_11_thermal_equilibrium');
  checkExact(
    'CAT-12',
    'Phase 2.1 Frozen IDs',
    'All 20 original frozen experiment IDs (#1–#20) including exp_11_thermal_equilibrium (Grade 12) are preserved intact',
    '20 original IDs in PHYSICS_EXPERIMENTS[0..19]',
    actualFirst20Ids.join(',') === frozenOriginal20Ids.join(',') &&
      exp11Record?.number === 11 &&
      exp11Record?.grade === 12,
    true
  );

  // --- SHM-04: Phase relations at t = 0, T/4, T/2, 3T/4, T ---
  const T_shm = shmSpringT0.periodSeconds; // 2π / 10
  const shmAt0 = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100,
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: 0,
  });
  const shmAtT4 = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100,
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: T_shm / 4,
  });
  const shmAtT2 = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100,
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: T_shm / 2,
  });
  const shmAt3T4 = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100,
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: (3 * T_shm) / 4,
  });
  const shmAtT = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100,
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: T_shm,
  });
  checkExact(
    'SHM-04',
    'Harmonic Oscillations (#27)',
    'Exact phase relations for x(t), v(t), a(t) across full cycle t = 0, T/4, T/2, 3T/4, T',
    'A=0.1m, ω=10rad/s, φ=0',
    Math.abs(shmAt0.displacementMeters - 0.1) < 1e-6 &&
      Math.abs(shmAt0.velocityMps) < 1e-6 &&
      Math.abs(shmAt0.accelerationMps2 - -10) < 1e-6 &&
      Math.abs(shmAtT4.displacementMeters) < 1e-6 &&
      Math.abs(shmAtT4.velocityMps - -1.0) < 1e-6 &&
      Math.abs(shmAtT4.accelerationMps2) < 1e-6 &&
      Math.abs(shmAtT2.displacementMeters - -0.1) < 1e-6 &&
      Math.abs(shmAtT2.velocityMps) < 1e-6 &&
      Math.abs(shmAtT2.accelerationMps2 - 10) < 1e-6 &&
      Math.abs(shmAt3T4.displacementMeters) < 1e-6 &&
      Math.abs(shmAt3T4.velocityMps - 1.0) < 1e-6 &&
      Math.abs(shmAt3T4.accelerationMps2) < 1e-6 &&
      Math.abs(shmAtT.displacementMeters - 0.1) < 1e-6 &&
      Math.abs(shmAtT.velocityMps) < 1e-6 &&
      Math.abs(shmAtT.accelerationMps2 - -10) < 1e-6,
    true
  );

  // --- SHM-05: Damped oscillation quasi-frequency ω_d = sqrt(ω_0² - γ²), amplitude decay, and E(t) <= E(0) ---
  const shmDamped0 = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100, // ω_0 = 10 rad/s
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: 0,
    enableDamping: true,
    dampingCoeffNsPerM: 1.2, // γ = b/(2m) = 0.6 s^-1 -> ω_d = sqrt(100 - 0.36) = sqrt(99.64)
  });
  const shmDamped1 = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100,
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: 1.0,
    enableDamping: true,
    dampingCoeffNsPerM: 1.2,
  });
  const shmDamped2 = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: 1.0,
    springConstantNPerM: 100,
    amplitudeMeters: 0.1,
    initialPhaseRad: 0,
    timeSeconds: 2.0,
    enableDamping: true,
    dampingCoeffNsPerM: 1.2,
  });
  checkExact(
    'SHM-05',
    'Harmonic Oscillations (#27)',
    'Damped quasi-frequency ω_d = √(ω₀² - γ²), envelope decay A(t)=A₀e^(-γt), and monotonic energy dissipation E(2s) < E(1s) < E(0)',
    'm=1kg, k=100N/m, b=1.2 N·s/m (γ=0.6 s⁻¹)',
    Math.abs(shmDamped0.dampingRateGammaPerSec - 0.6) < 1e-9 &&
      Math.abs(shmDamped0.dampedAngularFrequencyRadPerSec - Math.sqrt(100 - 0.36)) < 1e-6 &&
      Math.abs(shmDamped1.dampedAmplitudeMeters - 0.1 * Math.exp(-0.6)) < 1e-6 &&
      shmDamped2.dampedAmplitudeMeters < shmDamped1.dampedAmplitudeMeters &&
      shmDamped1.totalMechanicalEnergyJ < shmDamped0.totalMechanicalEnergyJ &&
      shmDamped2.totalMechanicalEnergyJ < shmDamped1.totalMechanicalEnergyJ &&
      shmDamped0.dissipatedEnergyJ === 0 &&
      shmDamped2.dissipatedEnergyJ > 0,
    true
  );

  // --- SND-03: Speed of sound across media (steel > water > air) and air temperature dependence ---
  const sndAir0 = calculateSoundWaveAndResonance({ medium: 'air', airTemperatureC: 0, frequencyHz: 440 });
  const sndAir30 = calculateSoundWaveAndResonance({ medium: 'air', airTemperatureC: 30, frequencyHz: 440 });
  const sndWater = calculateSoundWaveAndResonance({ medium: 'water', frequencyHz: 440 });
  const sndSteel = calculateSoundWaveAndResonance({ medium: 'steel', frequencyHz: 440 });
  checkExact(
    'SND-03',
    'Sound Waves (#28)',
    'Speed of sound ordering v_steel(5960) > v_water(1480) > v_air(30°C=349) > v_air(0°C=331) and k=2π/λ, ω=2πf',
    'air(0°C, 30°C), water, steel at f=440Hz',
    Math.abs(sndAir0.waveSpeedMps - 331) < 1e-6 &&
      Math.abs(sndAir30.waveSpeedMps - 349) < 1e-6 &&
      sndSteel.waveSpeedMps > sndWater.waveSpeedMps &&
      sndWater.waveSpeedMps > sndAir30.waveSpeedMps &&
      Math.abs(sndAir30.waveNumberRadPerMeter - (2 * Math.PI) / sndAir30.wavelengthMeters) < 1e-6 &&
      Math.abs(sndAir30.angularFrequencyRadPerSec - 2 * Math.PI * 440) < 1e-6,
    true
  );

  // --- SND-04: Sound intensity level L_dB = 10*log10(I / I_0) ---
  const sndAmp1 = calculateSoundWaveAndResonance({
    medium: 'air',
    airTemperatureC: 20,
    frequencyHz: 440,
    amplitudeMm: 2,
  });
  const sndAmp10 = calculateSoundWaveAndResonance({
    medium: 'air',
    airTemperatureC: 20,
    frequencyHz: 440,
    amplitudeMm: 20, // 10x amplitude -> 100x intensity -> +20 dB
  });
  checkExact(
    'SND-04',
    'Sound Waves (#28)',
    'Sound intensity level L_dB = 10*log10(I/I_0) increases by +20 dB when amplitude increases 10x (I ∝ A²)',
    'A=2mm vs A=20mm, I_0=10^-12 W/m², vacuum=0 dB',
    Math.abs(sndAmp10.soundIntensityWm2 / sndAmp1.soundIntensityWm2 - 100) < 1e-6 &&
      Math.abs(sndAmp10.soundIntensityLevelDb - sndAmp1.soundIntensityLevelDb - 20.0) < 1e-5 &&
      sndVacuum.soundIntensityWm2 === 0 &&
      sndVacuum.soundIntensityLevelDb === 0,
    true
  );

  // --- EMW-03: Refractive index n in dielectric medium (v = c/n, λ_n = λ_0/n) vs vacuum E0 = c*B0 ---
  const emGlass = calculateElectromagneticWaveAndPhoton({
    wavelengthMeters: 600e-9, // λ_0 = 600 nm in vacuum
    refractiveIndexN: 1.5, // glass n = 1.5 -> λ_n = 400 nm, v = c / 1.5
    electricFieldAmplitudeVPerM: 300,
  });
  checkExact(
    'EMW-03',
    'EM Waves & Spectrum (#29)',
    'Dielectric medium n=1.5 gives phase speed v = c/n and medium wavelength λ_n = λ₀/n while preserving vacuum E₀/B₀ = c',
    'λ₀=600nm, n=1.5, E₀=300V/m',
    Math.abs(emGlass.phaseVelocityInMediumMps - GRADE11_CONSTANTS.SPEED_OF_LIGHT_C / 1.5) < 1 &&
      Math.abs(emGlass.mediumWavelengthNm - 400) < 1e-6 &&
      Math.abs(emGlass.vacuumFieldRatioEOverB - GRADE11_CONSTANTS.SPEED_OF_LIGHT_C) < 1e-3 &&
      emGlass.polarizationState === 'linear_Ey_vertical_Bz_horizontal',
    true
  );

  // --- EMW-04: Exact boundary values between the 7 EM spectrum regions ---
  const emBoundary001nm = calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 0.01e-9 }); // 0.01 nm -> xray
  const emBoundary10nm = calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 10e-9 }); // 10 nm -> ultraviolet
  const emBoundary380nm = calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 380e-9 }); // 380 nm -> visible
  const emBoundary760nm = calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 760e-9 }); // 760 nm -> visible
  const emBoundary1mm = calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 1e-3 }); // 1 mm -> infrared
  const emBoundary10cm = calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 0.1 }); // 10 cm -> microwave
  checkExact(
    'EMW-04',
    'EM Waves & Spectrum (#29)',
    'Documented spectrum boundary wavelengths (0.01nm, 10nm, 380nm, 760nm, 1mm, 10cm) classify deterministically',
    'λ₀ = 0.01nm, 10nm, 380nm, 760nm, 1mm, 10cm',
    emBoundary001nm.bandId === 'xray' &&
      emBoundary10nm.bandId === 'ultraviolet' &&
      emBoundary380nm.bandId === 'visible' &&
      emBoundary760nm.bandId === 'visible' &&
      emBoundary1mm.bandId === 'infrared' &&
      emBoundary10cm.bandId === 'microwave',
    true
  );

  // --- EMW-05: Invalid zero/negative frequency or wavelength handling ---
  const emInvalidFreq = calculateElectromagneticWaveAndPhoton({ frequencyHz: -500 });
  const emInvalidLambda = calculateElectromagneticWaveAndPhoton({ wavelengthMeters: 0 });
  checkExact(
    'EMW-05',
    'EM Waves & Spectrum (#29)',
    'Zero or negative frequency/wavelength inputs flag isInputValid=false and fallback safely without NaN/Infinity',
    'f=-500Hz, λ=0m',
    emInvalidFreq.isInputValid === false &&
      Number.isFinite(emInvalidFreq.frequencyHz) &&
      Number.isFinite(emInvalidFreq.photonEnergyJoules) &&
      emInvalidLambda.isInputValid === false &&
      Number.isFinite(emInvalidLambda.wavelengthMeters),
    true
  );

  // --- RCC-02 & RCC-03: Charging & Discharging at t = 0, τ, 3τ, 5τ ---
  const rcCharge0 = calculateRCCircuitTransient({
    mode: 'charging',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000, // τ = 1s
    timeSeconds: 0,
  });
  const rcCharge3 = calculateRCCircuitTransient({
    mode: 'charging',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000,
    timeSeconds: 3,
  });
  const rcCharge5 = calculateRCCircuitTransient({
    mode: 'charging',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000,
    timeSeconds: 5,
  });
  checkExact(
    'RCC-02',
    'RC Circuit (#30)',
    'Charging transient at t = 0, 1τ, 3τ (95.02%), and 5τ (99.33%) matches V_s(1 - e^(-t/τ))',
    'V_s=10V, τ=1s, t=0, 1, 3, 5s',
    Math.abs(rcCharge0.capacitorVoltageV - 0) < 1e-9 &&
      Math.abs(rcCharge0.currentAmps - 0.01) < 1e-9 &&
      Math.abs(rcCharge3.capacitorVoltageV - 10 * (1 - Math.exp(-3))) < 1e-6 &&
      Math.abs(rcCharge5.capacitorVoltageV - 10 * (1 - Math.exp(-5))) < 1e-6,
    true
  );

  const rcDis0 = calculateRCCircuitTransient({
    mode: 'discharging',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000,
    timeSeconds: 0,
  });
  const rcDis3 = calculateRCCircuitTransient({
    mode: 'discharging',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000,
    timeSeconds: 3,
  });
  const rcDis5 = calculateRCCircuitTransient({
    mode: 'discharging',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000,
    timeSeconds: 5,
  });
  checkExact(
    'RCC-03',
    'RC Circuit (#30)',
    'Discharging transient at t = 0, 1τ, 3τ (4.98%), and 5τ (0.67%) matches V₀e^(-t/τ) with negative current',
    'V₀=10V, τ=1s, t=0, 1, 3, 5s',
    Math.abs(rcDis0.capacitorVoltageV - 10) < 1e-9 &&
      Math.abs(rcDis0.currentAmps - -0.01) < 1e-9 &&
      Math.abs(rcDis3.capacitorVoltageV - 10 * Math.exp(-3)) < 1e-6 &&
      Math.abs(rcDis5.capacitorVoltageV - 10 * Math.exp(-5)) < 1e-6,
    true
  );

  // --- RCC-04: Nonzero initial capacitor voltage V_0 during charging & Series/Parallel C_eq ---
  const rcNonZeroInit = calculateRCCircuitTransient({
    mode: 'charging',
    sourceVoltageV: 10,
    initialCapacitorVoltageV: 4, // V_C(t) = 10 - (10 - 4)*e^(-t/τ) = 10 - 6*e^(-1) at t = τ
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000,
    timeSeconds: 1.0,
  });
  const rcParallel = calculateRCCircuitTransient({
    mode: 'charging',
    networkMode: 'parallel',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 600,
    secondCapacitanceMicroFarads: 400, // C_eq = 1000 μF -> τ = 1.0 s
    timeSeconds: 1.0,
  });
  const rcSeries = calculateRCCircuitTransient({
    mode: 'charging',
    networkMode: 'series',
    sourceVoltageV: 10,
    resistanceOhms: 1000,
    capacitanceMicroFarads: 1000,
    secondCapacitanceMicroFarads: 1000, // C_eq = 500 μF -> τ = 0.5 s
    timeSeconds: 0.5,
  });
  checkExact(
    'RCC-04',
    'RC Circuit (#30)',
    'Charging from nonzero V₀=4V follows V_s - (V_s - V₀)e^(-t/τ), and parallel (C₁+C₂) vs series (C₁C₂/(C₁+C₂)) networks compute exact τ',
    'V₀=4V->V_s=10V; C_par=600+400=1000μF; C_ser=1000||1000=500μF',
    Math.abs(rcNonZeroInit.capacitorVoltageV - (10 - 6 * Math.exp(-1))) < 1e-6 &&
      Math.abs(rcNonZeroInit.currentAmps - (6 / 1000) * Math.exp(-1)) < 1e-8 &&
      Math.abs(rcParallel.equivalentCapacitanceMicroFarads - 1000) < 1e-6 &&
      Math.abs(rcParallel.timeConstantTauSeconds - 1.0) < 1e-6 &&
      Math.abs(rcSeries.equivalentCapacitanceMicroFarads - 500) < 1e-6 &&
      Math.abs(rcSeries.timeConstantTauSeconds - 0.5) < 1e-6,
    true
  );

  // --- GRV-02 & GRV-03: Inverse-square at r = R, 2R, 3R, source-mass scaling, and surface vs orbital cosmic speeds ---
  const grvTripleR = calculateGravitationalFieldAndForce({
    presetId: 'earth',
    testMassKg: 100,
    radialDistanceKm: 3 * 6371, // r = 3R -> g = g_0 / 9
  });
  const grvCustomDoubleMass = calculateGravitationalFieldAndForce({
    presetId: 'custom',
    sourceMassKg: 2 * grvSurface.sourceMassKg,
    bodyRadiusKm: 6371,
    testMassKg: 100,
    radialDistanceKm: 6371,
  });
  checkExact(
    'GRV-02',
    'Gravitational Fields (11.1)',
    'Inverse-square scaling g(3R) = g(R)/9, linear source-mass scaling g(2M) = 2*g(M), and surface cosmic speeds vs orbital speeds at r=2R',
    'Earth r=R, 2R, 3R and M -> 2M',
    Math.abs(grvTripleR.fieldStrengthMps2 - grvSurface.fieldStrengthMps2 / 9) < 1e-6 &&
      Math.abs(grvCustomDoubleMass.fieldStrengthMps2 - 2 * grvSurface.fieldStrengthMps2) < 1e-5 &&
      Math.abs(grvDoubleR.surfaceFirstCosmicVelocityKms - grvSurface.circularOrbitalSpeedKms) < 1e-6 &&
      Math.abs(grvDoubleR.surfaceSecondCosmicVelocityKms - grvSurface.escapeSpeedKms) < 1e-6 &&
      Math.abs(
        grvDoubleR.circularOrbitalSpeedKms -
          grvSurface.surfaceFirstCosmicVelocityKms / Math.sqrt(2)
      ) < 1e-5,
    true
  );

  // --- RAD-02: Channel attenuation, SNR degradation with distance/noise, and reconstructed message ---
  const radNearLowNoise = calculateRadioWaveModulation({
    modulationType: 'AM',
    carrierFreqKHz: 100,
    carrierAmplitudeV: 5,
    messageFreqKHz: 10,
    amModulationIndexKa: 0.6,
    channelNoiseAmplitudeV: 0.05,
    transmissionDistanceKm: 2,
    timeMilliseconds: 0,
  });
  const radFarHighNoise = calculateRadioWaveModulation({
    modulationType: 'AM',
    carrierFreqKHz: 100,
    carrierAmplitudeV: 5,
    messageFreqKHz: 10,
    amModulationIndexKa: 0.6,
    channelNoiseAmplitudeV: 0.8,
    transmissionDistanceKm: 40,
    timeMilliseconds: 0,
  });
  checkExact(
    'RAD-02',
    'Radio Transmission (11.2)',
    'Increasing distance and noise increases attenuation (dB), reduces received power & SNR (dB), and flags educational model',
    'd=2km(η=0.05V) vs d=40km(η=0.8V)',
    radFarHighNoise.totalAttenuationDb > radNearLowNoise.totalAttenuationDb &&
      radFarHighNoise.voltageAttenuationFactor < radNearLowNoise.voltageAttenuationFactor &&
      radFarHighNoise.receivedPowerMilliWatts < radNearLowNoise.receivedPowerMilliWatts &&
      radFarHighNoise.snrDb < radNearLowNoise.snrDb &&
      radFarHighNoise.demodulationQualityPercent < radNearLowNoise.demodulationQualityPercent &&
      radNearLowNoise.isEducationalSimulationModel === true &&
      Number.isFinite(radNearLowNoise.reconstructedMessageAtTimeV),
    true
  );

  // --- ELC-02 & ELC-03: Subthreshold forward bias, capacitor filter ripple reduction, and invalid circuit inputs ---
  const elcSubthreshold = calculateIntroElectronicsCircuit({
    diodeType: 'led_blue', // V_F = 3.0 V
    dcSupplyVoltageV: 1.5, // 0 < 1.5 < 3.0 -> forward_subthreshold
    seriesResistanceOhms: 220,
  });
  const elcLowCap = calculateIntroElectronicsCircuit({
    diodeType: 'si_diode',
    dcSupplyVoltageV: 5,
    seriesResistanceOhms: 220,
    rectifierMode: 'full_wave_bridge',
    acPeakVoltageV: 12,
    filterCapacitanceMicroFarads: 100,
  });
  const elcHighCap = calculateIntroElectronicsCircuit({
    diodeType: 'si_diode',
    dcSupplyVoltageV: 5,
    seriesResistanceOhms: 220,
    rectifierMode: 'full_wave_bridge',
    acPeakVoltageV: 12,
    filterCapacitanceMicroFarads: 1000,
  });
  const elcInvalidR = calculateIntroElectronicsCircuit({
    diodeType: 'si_diode',
    dcSupplyVoltageV: 5,
    seriesResistanceOhms: -50,
    acPeakVoltageV: -10,
  });
  checkExact(
    'ELC-02',
    'Intro Electronics (11.3)',
    'Subthreshold forward bias (0 <= V_in < V_F) conducts I=0, larger filter capacitance C reduces ripple ΔV_ripple and raises filtered V_DC, and invalid R <= 0 is flagged safely',
    'LED Blue (V_in=1.5V < V_F=3.0V); C=100μF vs 1000μF; R=-50Ω',
    elcSubthreshold.biasState === 'forward_subthreshold' &&
      elcSubthreshold.forwardCurrentMilliAmps === 0 &&
      elcSubthreshold.diodeVoltageDropV === 1.5 &&
      elcHighCap.peakToPeakRippleVoltageV < elcLowCap.peakToPeakRippleVoltageV &&
      elcHighCap.filteredDcVoltageApproxV > elcLowCap.filteredDcVoltageApproxV &&
      elcInvalidR.isValidCircuitInput === false &&
      Number.isFinite(elcInvalidR.forwardCurrentMilliAmps),
    true
  );

  // =========================================================================
  // 21. PHASE 3 GRADE 12 CORE EXPERIMENTS (#31-#34) & SPECIALIZED TOPICS (12.1-12.3)
  // =========================================================================

  // --- FAR-01..03: #31 Faraday's Law, Lenz's Law & Rotating-Coil AC Generator ---
  // FAR-01: Magnetic flux Φ = B * A * cos(θ) at θ = 0°, 60°, 90°, 180°
  const far0 = calculateFaradayInduction({
    turnsN: 100,
    coilAreaM2: 0.005, // 50 cm²
    initialFieldTesla: 0.4,
    finalFieldTesla: 0.4,
    initialAngleDeg: 0,
    finalAngleDeg: 0,
    deltaTimeSeconds: 0.2,
  });
  const far60 = calculateFaradayInduction({
    turnsN: 100,
    coilAreaM2: 0.005,
    initialFieldTesla: 0.4,
    finalFieldTesla: 0.4,
    initialAngleDeg: 60,
    finalAngleDeg: 60,
    deltaTimeSeconds: 0.2,
  });
  const far90 = calculateFaradayInduction({
    turnsN: 100,
    coilAreaM2: 0.005,
    initialFieldTesla: 0.4,
    finalFieldTesla: 0.4,
    initialAngleDeg: 90,
    finalAngleDeg: 90,
    deltaTimeSeconds: 0.2,
  });
  const far180 = calculateFaradayInduction({
    turnsN: 100,
    coilAreaM2: 0.005,
    initialFieldTesla: 0.4,
    finalFieldTesla: 0.4,
    initialAngleDeg: 180,
    finalAngleDeg: 180,
    deltaTimeSeconds: 0.2,
  });
  checkExact(
    'FAR-01',
    'Faraday Induction (#31)',
    'Magnetic flux Φ = B·A·cos(θ) verified at θ = 0° (2mWb), 60° (1mWb), 90° (0mWb), 180° (-2mWb)',
    'B=0.4T, A=50cm², θ=0°,60°,90°,180°',
    Math.abs(far0.initialFluxWb - 0.002) < 1e-8 &&
      Math.abs(far60.initialFluxWb - 0.001) < 1e-8 &&
      Math.abs(far90.initialFluxWb) < 1e-8 &&
      Math.abs(far180.initialFluxWb - -0.002) < 1e-8 &&
      Math.abs(far0.inducedEmfVolts) < 1e-8,
    true
  );

  // FAR-02: Zero induced EMF when ΔΦ = 0 vs signed Faraday EMF e_c = -N * ΔΦ / Δt and Lenz opposition
  const farIncreasing = calculateFaradayInduction({
    turnsN: 200,
    coilAreaM2: 0.005, // 50 cm²
    initialFieldTesla: 0.1, // Φ₁ = 0.0005 Wb
    finalFieldTesla: 0.5, // Φ₂ = 0.0025 Wb -> ΔΦ = +0.002 Wb
    initialAngleDeg: 0,
    finalAngleDeg: 0,
    deltaTimeSeconds: 0.1, // e_c = -200 * 0.002 / 0.1 = -4.0 V
    coilResistanceOhms: 8.0, // |I_c| = 4.0 / 8.0 = 0.5 A, Δq = N|ΔΦ|/R = 200*0.002/8 = 0.05 C
  });
  const farDecreasing = calculateFaradayInduction({
    turnsN: 200,
    coilAreaM2: 0.005,
    initialFieldTesla: 0.5,
    finalFieldTesla: 0.1, // ΔΦ = -0.002 Wb -> e_c = +4.0 V
    initialAngleDeg: 0,
    finalAngleDeg: 0,
    deltaTimeSeconds: 0.1,
    coilResistanceOhms: 8.0,
  });
  checkExact(
    'FAR-02',
    'Faraday Induction (#31)',
    'Faraday signed EMF e_c = -N·ΔΦ/Δt, induced charge Δq = N|ΔΦ|/R, and Lenz Law opposition (opposes increase vs reinforces decrease)',
    'N=200, ΔΦ=±2mWb, Δt=0.1s, R=8Ω',
    Math.abs(farIncreasing.inducedEmfVolts - -4.0) < 1e-6 &&
      Math.abs(farDecreasing.inducedEmfVolts - 4.0) < 1e-6 &&
      Math.abs(farIncreasing.inducedCurrentMagnitudeAmps - 0.5) < 1e-6 &&
      Math.abs(farIncreasing.inducedChargeCoulombs - 0.05) < 1e-6 &&
      farIncreasing.lenzOppositionMode === 'opposes_external_field' &&
      farDecreasing.lenzOppositionMode === 'reinforces_external_field' &&
      far0.lenzOppositionMode === 'zero_change_no_induction',
    true
  );

  // FAR-03: Rotating-coil AC generator peak EMF E_0 = N·B·A·ω, RMS E = E_0/√2, and instantaneous phase quadrature
  const farGen = calculateFaradayInduction({
    mode: 'ac_generator',
    turnsN: 100,
    coilAreaM2: 0.01, // 100 cm²
    initialFieldTesla: 0.5, // N*B*A = 0.5 Wb
    generatorFrequencyHz: 50, // ω = 100π rad/s -> E_0 = 50π V
    timeSeconds: 0.005, // ωt = 0.5π rad (quarter period) -> Φ(t)=0, e(t)=E_0
    initialPhaseRad: 0,
  });
  checkExact(
    'FAR-03',
    'Faraday Induction (#31)',
    'AC generator peak EMF E₀ = N·B·A·ω, RMS E = E₀/√2, and quadrature between Φ(t)=Φ₀cos(ωt) and e(t)=E₀sin(ωt)',
    'N=100, B=0.5T, A=0.01m², f=50Hz, t=5ms (T/4)',
    Math.abs(farGen.generatorPeakEmfVolts - 50 * Math.PI) < 1e-5 &&
      Math.abs(farGen.generatorRmsEmfVolts - (50 * Math.PI) / Math.SQRT2) < 1e-5 &&
      Math.abs(farGen.generatorInstantaneousFluxWb) < 1e-7 &&
      Math.abs(farGen.generatorInstantaneousEmfVolts - 50 * Math.PI) < 1e-5,
    true
  );

  // --- RLC-01..02: #32 Alternating Current & Series RLC Circuit ---
  // RLC-01: Inductive (Z_L > Z_C), Capacitive (Z_L < Z_C), and Purely Resistive / Resonance (Z_L = Z_C)
  // At f = 50 Hz (ω = 100π): L = 1/π H -> Z_L = 100 Ω; C = 1/(100π * 100) = 1e-4/π F -> Z_C = 100 Ω
  const rlcResonance = calculateSeriesRLC({
    rmsVoltageV: 200,
    frequencyHz: 50,
    resistanceOhms: 100,
    inductanceHenries: 1 / Math.PI, // Z_L = 100 Ω
    capacitanceFarads: 1e-4 / Math.PI, // Z_C = 100 Ω
  });
  const rlcInductive = calculateSeriesRLC({
    rmsVoltageV: 200,
    frequencyHz: 50,
    resistanceOhms: 60,
    inductanceHenries: 1.6 / Math.PI, // Z_L = 160 Ω
    capacitanceFarads: 1.25e-4 / Math.PI, // Z_C = 80 Ω -> Z_L - Z_C = +80 Ω, Z = 100 Ω
  });
  const rlcCapacitive = calculateSeriesRLC({
    rmsVoltageV: 200,
    frequencyHz: 50,
    resistanceOhms: 60,
    inductanceHenries: 0.8 / Math.PI, // Z_L = 80 Ω
    capacitanceFarads: 0.625e-4 / Math.PI, // Z_C = 160 Ω -> Z_L - Z_C = -80 Ω, Z = 100 Ω
  });
  checkExact(
    'RLC-01',
    'Series RLC (#32)',
    'Resonance condition Z_L = Z_C gives Z_min = R, φ = 0°, cos(φ) = 1, P_max = U²/R, U_L = U_C, and U = U_R',
    'U=200V, f=50Hz, R=100Ω, Z_L=Z_C=100Ω',
    rlcResonance.isResonance === true &&
      rlcResonance.circuitRegime === 'resonant' &&
      Math.abs(rlcResonance.impedanceOhms - 100) < 1e-6 &&
      Math.abs(rlcResonance.rmsCurrentAmps - 2.0) < 1e-6 &&
      Math.abs(rlcResonance.phaseDifferenceDeg) < 1e-6 &&
      Math.abs(rlcResonance.powerFactorCosPhi - 1.0) < 1e-6 &&
      Math.abs(rlcResonance.activePowerWatts - 400) < 1e-5 &&
      Math.abs(rlcResonance.rmsVoltageInductorV - rlcResonance.rmsVoltageCapacitorV) < 1e-5 &&
      Math.abs(rlcResonance.rmsVoltageResistorV - 200) < 1e-5,
    true
  );

  checkExact(
    'RLC-02',
    'Series RLC (#32)',
    'Inductive (Z_L > Z_C, φ > 0) vs Capacitive (Z_L < Z_C, φ < 0) impedance Z = √(R²+(Z_L-Z_C)²), Fresnel phasor sum U = √(U_R²+(U_L-U_C)²), and P = U·I·cos(φ) = I²R',
    'R=60Ω, |Z_L-Z_C|=80Ω -> Z=100Ω, I=2A, cos(φ)=0.6, P=240W',
    rlcInductive.circuitRegime === 'inductive' &&
      rlcCapacitive.circuitRegime === 'capacitive' &&
      Math.abs(rlcInductive.impedanceOhms - 100) < 1e-5 &&
      Math.abs(rlcCapacitive.impedanceOhms - 100) < 1e-5 &&
      rlcInductive.phaseDifferenceDeg > 0 &&
      rlcCapacitive.phaseDifferenceDeg < 0 &&
      Math.abs(rlcInductive.phaseDifferenceDeg + rlcCapacitive.phaseDifferenceDeg) < 1e-5 &&
      Math.abs(rlcInductive.powerFactorCosPhi - 0.6) < 1e-5 &&
      Math.abs(rlcInductive.activePowerWatts - 240) < 1e-4 &&
      Math.abs(
        Math.hypot(
          rlcInductive.rmsVoltageResistorV,
          rlcInductive.rmsVoltageInductorV - rlcInductive.rmsVoltageCapacitorV
        ) - 200
      ) < 1e-4,
    true
  );

  // --- NUC-01..03: #33 Nuclear Structure, Binding Energy & Radioactive Decay ---
  // NUC-01: He-4 mass defect Δm = 2*1.007276 + 2*1.008665 - 4.001506 = 0.030376 u, W_lk = Δm*931.5 MeV
  const nucHe4 = calculateNuclearDecay({
    presetId: 'He-4',
  });
  const nucFe56 = calculateNuclearDecay({
    presetId: 'Fe-56',
  });
  const expectedHe4Defect =
    2 * GRADE12_CONSTANTS.PROTON_MASS_AMU +
    2 * GRADE12_CONSTANTS.NEUTRON_MASS_AMU -
    NUCLIDE_PRESETS['He-4'].nuclearMassAmu;
  checkExact(
    'NUC-01',
    'Nuclear Physics (#33)',
    'He-4 and Fe-56 nucleon counts (N = A - Z), mass defect Δm, binding energy W_lk = Δm·931.5 MeV, and Fe-56 peak stability W_lk/A > He-4',
    'He-4 (Z=2,A=4) & Fe-56 (Z=26,A=56)',
    nucHe4.atomicNumberZ === 2 &&
      nucHe4.neutronNumberN === 2 &&
      Math.abs(nucHe4.massDefectAmu - expectedHe4Defect) < 1e-6 &&
      Math.abs(nucHe4.bindingEnergyMeV - expectedHe4Defect * 931.5) < 1e-4 &&
      Math.abs(nucHe4.bindingEnergyPerNucleonMeV - (expectedHe4Defect * 931.5) / 4) < 1e-4 &&
      nucFe56.bindingEnergyPerNucleonMeV > 8.7 &&
      nucFe56.bindingEnergyPerNucleonMeV > nucHe4.bindingEnergyPerNucleonMeV,
    true
  );

  // NUC-02: Alpha, Beta-, Beta+, and Gamma decay conservation of A and Z
  const nucPo210Alpha = calculateNuclearDecay({
    presetId: 'Po-210', // Z=84, A=210 -> Pb-206 (Z=82, A=206) + He-4 (Z=2, A=4)
    decayMode: 'alpha',
  });
  const nucC14BetaMinus = calculateNuclearDecay({
    presetId: 'C-14', // Z=6, A=14 -> N-14 (Z=7, A=14) + e- (Z=-1, A=0)
    decayMode: 'beta_minus',
  });
  const nucBetaPlus = calculateNuclearDecay({
    presetId: 'Na-22', // Z=11, A=22 -> Ne-22 (Z=10, A=22) + e+ (Z=+1, A=0)
    decayMode: 'beta_plus',
  });
  const nucTc99mGamma = calculateNuclearDecay({
    presetId: 'Tc-99m', // Z=43, A=99 -> Z=43, A=99 + γ
    decayMode: 'gamma',
  });
  checkExact(
    'NUC-02',
    'Nuclear Physics (#33)',
    'Alpha, Beta-, Beta+, and Gamma decay equations conserve mass number A and atomic number Z exactly',
    'Po-210 (α), C-14 (β⁻), Na-22 (β⁺), Tc-99m (γ)',
    nucPo210Alpha.daughterMassNumberA === 206 &&
      nucPo210Alpha.daughterAtomicNumberZ === 82 &&
      nucPo210Alpha.isNucleonNumberConserved &&
      nucPo210Alpha.isChargeConserved &&
      nucC14BetaMinus.daughterMassNumberA === 14 &&
      nucC14BetaMinus.daughterAtomicNumberZ === 7 &&
      nucC14BetaMinus.isNucleonNumberConserved &&
      nucC14BetaMinus.isChargeConserved &&
      nucBetaPlus.daughterMassNumberA === 22 &&
      nucBetaPlus.daughterAtomicNumberZ === 10 &&
      nucBetaPlus.isNucleonNumberConserved &&
      nucBetaPlus.isChargeConserved &&
      nucTc99mGamma.daughterMassNumberA === 99 &&
      nucTc99mGamma.daughterAtomicNumberZ === 43 &&
      nucTc99mGamma.isNucleonNumberConserved &&
      nucTc99mGamma.isChargeConserved,
    true
  );

  // NUC-03: Half-life exponential decay at t = 0, T_1/2, 2*T_1/2, 3*T_1/2
  const nucT0 = calculateNuclearDecay({
    presetId: 'I-131',
    halfLifeValue: 100,
    initialNucleiCount: 1600,
    initialMassGrams: 80,
    elapsedTime: 0,
  });
  const nucT1 = calculateNuclearDecay({
    presetId: 'I-131',
    halfLifeValue: 100,
    initialNucleiCount: 1600,
    initialMassGrams: 80,
    elapsedTime: 100, // 1 T_1/2 -> N = 800, ΔN = 800, m = 40g
  });
  const nucT2 = calculateNuclearDecay({
    presetId: 'I-131',
    halfLifeValue: 100,
    initialNucleiCount: 1600,
    initialMassGrams: 80,
    elapsedTime: 200, // 2 T_1/2 -> N = 400, ΔN = 1200, m = 20g
  });
  const nucT3 = calculateNuclearDecay({
    presetId: 'I-131',
    halfLifeValue: 100,
    initialNucleiCount: 1600,
    initialMassGrams: 80,
    elapsedTime: 300, // 3 T_1/2 -> N = 200, ΔN = 1400, m = 10g
  });
  checkExact(
    'NUC-03',
    'Nuclear Physics (#33)',
    'Radioactive decay law N(t) = N₀·2^(-t/T₁/₂), decayed count ΔN = N₀ - N(t), mass m(t), and activity H(t) = λN(t) verified at t = 0, T₁/₂, 2T₁/₂, 3T₁/₂',
    'N₀=1600, m₀=80g, T₁/₂=100, t=0,100,200,300',
    Math.abs(nucT0.remainingNucleiDeterministic - 1600) < 1e-6 &&
      Math.abs(nucT1.remainingNucleiDeterministic - 800) < 1e-6 &&
      Math.abs(nucT2.remainingNucleiDeterministic - 400) < 1e-6 &&
      Math.abs(nucT3.remainingNucleiDeterministic - 200) < 1e-6 &&
      Math.abs(nucT3.decayedNucleiDeterministic - 1400) < 1e-6 &&
      Math.abs(nucT3.remainingMassGrams - 10) < 1e-6 &&
      Math.abs(nucT1.currentActivityBq - nucT0.initialActivityBq / 2) < 1e-6 &&
      nucT1.statisticalRealizedRemaining >= 0 &&
      nucT1.statisticalRealizedRemaining <= nucT1.statisticalEnsembleSize,
    true
  );

  // --- PHE-01..02: #34 Photoelectric Effect & Quantum Light ---
  // PHE-01: Below threshold (λ > λ_0) -> zero emission regardless of high optical intensity
  const pheBelowLowPower = calculatePhotoelectricEffect({
    cathodeId: 'Zn', // W_0 = 3.63 eV -> λ_0 ≈ 342 nm
    wavelengthNm: 550, // Green light: λ = 550 nm > λ_0 -> NO emission
    opticalPowerMilliWatts: 5,
    appliedAnodeVoltageV: 5,
  });
  const pheBelowMaxPower = calculatePhotoelectricEffect({
    cathodeId: 'Zn',
    wavelengthNm: 550,
    opticalPowerMilliWatts: 100, // 20x higher intensity, still λ > λ_0 -> ZERO emission!
    appliedAnodeVoltageV: 5,
  });
  checkExact(
    'PHE-01',
    'Photoelectric Effect (#34)',
    'Below threshold frequency (λ > λ₀): zero photoelectron emission, K_max = 0, U_s = 0, and I = 0 even at 20x optical power',
    'Zn (W₀=3.63eV, λ₀≈342nm), λ=550nm, P=5mW vs 100mW',
    pheBelowLowPower.isAboveThreshold === false &&
      pheBelowMaxPower.isAboveThreshold === false &&
      pheBelowLowPower.maxKineticEnergyEv === 0 &&
      pheBelowMaxPower.maxKineticEnergyEv === 0 &&
      pheBelowLowPower.stoppingPotentialVolts === 0 &&
      pheBelowMaxPower.saturationCurrentMicroAmps === 0 &&
      pheBelowMaxPower.instantaneousPhotocurrentMicroAmps === 0,
    true
  );

  // PHE-02: Above threshold (λ < λ_0): Einstein equation K_max = hf - W_0, stopping potential U_s = K_max/e, and intensity doubles I_bh without changing K_max or U_s
  const pheAbove10mW = calculatePhotoelectricEffect({
    cathodeId: 'Na', // W_0 = 2.48 eV -> λ_0 ≈ 500 nm
    wavelengthNm: 400, // Violet light: E_photon ≈ 3.10 eV > 2.48 eV
    opticalPowerMilliWatts: 10,
    quantumEfficiencyEta: 0.05,
    appliedAnodeVoltageV: 5,
  });
  const pheAbove20mW = calculatePhotoelectricEffect({
    cathodeId: 'Na',
    wavelengthNm: 400,
    opticalPowerMilliWatts: 20, // Double optical power at same wavelength
    quantumEfficiencyEta: 0.05,
    appliedAnodeVoltageV: 5,
  });
  const pheRetardingCutOff = calculatePhotoelectricEffect({
    cathodeId: 'Na',
    wavelengthNm: 400,
    opticalPowerMilliWatts: 20,
    quantumEfficiencyEta: 0.05,
    appliedAnodeVoltageV: -2.0, // U_AK < -U_s -> photocurrent cut off to 0
  });
  checkExact(
    'PHE-02',
    'Photoelectric Effect (#34)',
    'Above threshold (λ < λ₀): doubling intensity doubles saturation current I_bh while keeping K_max and stopping potential U_s strictly unchanged; U_AK <= -U_s cuts off current',
    'Na (W₀=2.48eV), λ=400nm, P=10mW vs 20mW, U_AK=-2.0V',
    pheAbove10mW.isAboveThreshold === true &&
      Math.abs(pheAbove10mW.maxKineticEnergyEv - (pheAbove10mW.photonEnergyEv - 2.48)) < 1e-6 &&
      Math.abs(pheAbove10mW.stoppingPotentialVolts - pheAbove10mW.maxKineticEnergyEv) < 1e-6 &&
      Math.abs(pheAbove10mW.maxKineticEnergyEv - pheAbove20mW.maxKineticEnergyEv) < 1e-9 &&
      Math.abs(pheAbove10mW.stoppingPotentialVolts - pheAbove20mW.stoppingPotentialVolts) < 1e-9 &&
      Math.abs(pheAbove20mW.saturationCurrentMicroAmps - 2 * pheAbove10mW.saturationCurrentMicroAmps) < 1e-5 &&
      pheRetardingCutOff.instantaneousPhotocurrentMicroAmps === 0,
    true
  );

  // --- ACA-01: 12.1 Transformer & High-Voltage Power Transmission ---
  const acaStepUp = calculateTransformerAndTransmission({
    primaryVoltageV: 220,
    primaryTurnsN1: 500,
    secondaryTurnsN2: 1000, // k = N2/N1 = 2.0 (Step-up)
    secondaryLoadCurrentAmps: 5.0,
    transformerEfficiencyPercent: 100,
    transmittedPowerKw: 1000, // 1 MW
    transmissionVoltageKv: 22, // 22 kV baseline
    comparisonStepUpFactorM: 10, // M = 10 -> loss reduced by M² = 100 times
    lineResistanceOhms: 5,
    loadPowerFactorCosPhi: 1.0,
  });
  const acaStepDown = calculateTransformerAndTransmission({
    primaryVoltageV: 220,
    primaryTurnsN1: 1000,
    secondaryTurnsN2: 250, // k = 0.25 (Step-down)
  });
  checkExact(
    'ACA-01',
    'AC Applications (12.1)',
    'Ideal transformer U₂/U₁ = N₂/N₁, I₁/I₂ = N₂/N₁, and high-voltage transmission loss reduction by factor M² when stepping voltage up by M = 10',
    'N₁=500, N₂=1000 (k=2); HV 22kV with M=10 -> M²=100',
    acaStepUp.transformerType === 'step_up' &&
      acaStepDown.transformerType === 'step_down' &&
      Math.abs(acaStepUp.idealSecondaryVoltageV - 440) < 1e-6 &&
      Math.abs(acaStepUp.idealPrimaryCurrentAmps / acaStepUp.secondaryLoadCurrentAmps - 2.0) < 1e-6 &&
      Math.abs(acaStepUp.comparisonStepUpFactorM - 10) < 1e-6 &&
      Math.abs(acaStepUp.lossReductionFactorM2 - 100) < 1e-5 &&
      Math.abs(acaStepUp.linePowerLossWatts / acaStepUp.steppedUpLineLossWatts - 100) < 1e-5,
    true
  );

  // --- MED-01: 12.2 Physics in Medicine (X-Ray Beer-Lambert, Ultrasound & MRI Larmor) ---
  const medSoft = calculateMedicalPhysicsModels({
    xrayTubeVoltageKv: 80,
    tissueId: 'soft_tissue', // μ = 0.20 cm⁻¹, Z ≈ 1.63 MRayl
    thicknessCm: Math.LN2 / 0.2, // x = HVL -> I/I₀ = 50%
    ultrasoundInterface: 'air_to_skin_no_gel',
    echoTimeMicroseconds: 65,
    ultrasoundProbeFreqMHz: 5.0,
    bloodFlowSpeedMps: 0.3,
    dopplerAngleDeg: 60,
    mriFieldTesla: 1.5, // f_0 = 42.577478 * 1.5 ≈ 63.866 MHz
  });
  const medBone = calculateMedicalPhysicsModels({
    xrayTubeVoltageKv: 80,
    tissueId: 'bone', // μ = 0.60 cm⁻¹ > 0.20 cm⁻¹
    thicknessCm: Math.LN2 / 0.2,
    ultrasoundInterface: 'gel_to_skin',
    echoTimeMicroseconds: 65,
    mriFieldTesla: 3.0, // f_0 = 42.577478 * 3.0 ≈ 127.732 MHz
  });
  checkExact(
    'MED-01',
    'Medical Physics (12.2)',
    'X-ray Beer-Lambert I=I₀e^(-μx) equals 50% at x=HVL, bone attenuates more than soft tissue, ultrasound gel drastically reduces air reflection R, pulse-echo d=ct/2, and MRI Larmor f₀∝B₀',
    'U_AK=80kVp, Soft tissue vs Bone, Air vs Gel interface, B₀=1.5T vs 3.0T',
    Math.abs(medSoft.transmittedXrayIntensityPercent - 50.0) < 1e-5 &&
      medBone.transmittedXrayIntensityPercent < medSoft.transmittedXrayIntensityPercent &&
      medSoft.intensityReflectionPercent > 99.0 &&
      medBone.intensityReflectionPercent < 1.0 &&
      Math.abs(medSoft.larmorFrequencyMHz - 42.577478 * 1.5) < 1e-5 &&
      Math.abs(medBone.larmorFrequencyMHz - 2 * medSoft.larmorFrequencyMHz) < 1e-5 &&
      medSoft.isEducationalNonClinicalModel === true,
    true
  );

  // --- QNT-01: 12.3 Introduction to Quantum Physics (Photon, de Broglie & Bohr Hydrogen) ---
  // QNT-01: Balmer H-alpha transition n = 3 -> n = 2 (ΔE ≈ 1.889 eV, λ ≈ 656.3 nm, Visible) and Lyman-alpha n = 2 -> n = 1 (ΔE = 10.2 eV, UV)
  const qntBalmerAlpha = calculateQuantumPhysicsModels({
    photonWavelengthNm: 500,
    particlePresetId: 'electron',
    particleSpeedMps: 1.0e6, // v/c ≈ 0.00333 <= 0.10 (valid non-relativistic)
    initialQuantumNumberN: 3,
    finalQuantumNumberN: 2,
  });
  const qntLymanAlpha = calculateQuantumPhysicsModels({
    photonWavelengthNm: 500,
    particlePresetId: 'electron',
    particleSpeedMps: 5.0e7, // v/c ≈ 0.167 > 0.10 (flagged relativistic warning)
    initialQuantumNumberN: 2,
    finalQuantumNumberN: 1,
  });
  checkExact(
    'QNT-01',
    'Intro Quantum (12.3)',
    'Bohr Hydrogen energy levels E_n = -13.6/n² eV, Balmer Hα (3→2, ΔE≈1.89eV, λ≈656nm, Visible) vs Lyman α (2→1, ΔE=10.2eV, UV), and de Broglie non-relativistic validity check (v/c <= 0.10)',
    'Hα (3→2) vs Lyman α (2→1); electron v=1e6 m/s vs 5e7 m/s',
    qntBalmerAlpha.transitionType === 'emission' &&
      qntBalmerAlpha.spectralSeriesNameVi.includes('Balmer') &&
      Math.abs(qntBalmerAlpha.transitionEnergyEv - (13.6 / 4 - 13.6 / 9)) < 1e-6 &&
      Math.abs(qntBalmerAlpha.transitionWavelengthNm - 656.11) < 1.0 &&
      Math.abs(qntLymanAlpha.transitionEnergyEv - 10.2) < 1e-6 &&
      qntBalmerAlpha.isNonRelativisticValid === true &&
      qntLymanAlpha.isNonRelativisticValid === false &&
      qntLymanAlpha.deBroglieWavelengthPm < qntBalmerAlpha.deBroglieWavelengthPm,
    true
  );

  return results;
}

if (typeof process !== 'undefined' && process.argv?.[1]?.includes('physicsEngine.test')) {
  const records = runAllPhysicsReferenceTests();
  console.log(`ALL ${records.length} REFERENCE PHYSICS & PHASE 3 CATALOG TESTS PASSED.`);
  for (const r of records) {
    console.log(
      `${r.id} | ${r.domain} | ${r.scenario} | Inputs: [${r.inputs}] | Expected: ${r.expected} | Actual: ${r.actual} | Tol: ${r.tolerance} | ${r.passed ? 'PASS' : 'FAIL'}`
    );
  }
}
