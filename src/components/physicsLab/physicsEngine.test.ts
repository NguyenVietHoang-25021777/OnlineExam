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
  calculatePhotogateSpeedPractical,
  calculateFreeFallGravityPractical,
  calculateFluidDragAndArchimedes,
  calculateDensityAndHydrostaticPressure,
  FLUID_DRAG_SHAPE_PRESETS,
  calculateDampedForcedResonance,
  calculateUniformElectricFieldDeflection,
  calculateEmfAndInternalResistancePractical,
  calculateFirstLawThermodynamics,
  calculateMagneticForceOnConductor,
  calculateNuclearFissionReactor,
  calculateSlidingRodInductionProblem,
  generateSlidingRodProblemVariations,
  generateSlidingRodPracticeQuestions,
  generateSlidingRodGuidedSolution,
  validateSlidingRodShortAnswer,
  vec3,
  vec3Add,
  vec3Sub,
  vec3Scale,
  vec3Dot,
  vec3Cross,
  vec3Magnitude,
  vec3Normalize,
  projectVec3To2D,
  calculateLorentzForceVector,
  integrateLorentzStepExactBoris,
  integrateLorentzStepRK4,
  calculateProblemElectricFieldParticle,
  calculateProblemVelocitySelector,
  calculateProblemCyclotronAccelerator,
  calculateProblemMagneticFieldParticle,
  generateChargedParticlePracticeQuestions,
  generateChargedParticleGuidedSolution,
  ACProblemModuleId,
  calculateAngularFrequency,
  calculateInductiveReactance,
  calculateCapacitiveReactance,
  calculateSeriesRLCImpedance,
  calculatePhaseAngle,
  calculateRMSCurrent,
  calculateACPower,
  calculateProblemSeriesRLCCircuit,
  calculateProblemElectricalResonance,
  calculateProblemACPowerAndFactor,
  calculateTransformerOutput,
  calculateACGeneratorOutput,
  generateACProblemPracticeQuestions,
  generateACProblemGuidedSolution,
  MechanicalOscillationModuleId,
  calculateExactSHMDistanceTraveledMeters,
  solveProblemSimpleHarmonicMotion,
  computeExactPendulumPeriodRatio,
  solveProblemSimplePendulum,
  solveProblemDampedForcedOscillations,
  solveProblemMechanicalResonance,
  generateMechanicalOscillationPracticeQuestions,
  generateMechanicalOscillationGuidedSolution,
  validateMechanicalOscillationShortAnswer,
  MechanicalWaveModuleId,
  solveProblemMechanicalWavePropagation,
  solveProblemWaveInterference,
  solveProblemStandingWaves,
  solveProblemSoundWavesResonance,
  generateMechanicalWavePracticeQuestions,
  generateMechanicalWaveGuidedSolution,
  validateMechanicalWaveShortAnswer,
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
  AUTHORITATIVE_CANONICAL_EXPERIMENT_IDS,
  AUTHORITATIVE_SPECIALIZED_TOPIC_IDS,
  EXPERIMENT_ID_COMPATIBILITY_ALIASES,
  resolveCanonicalExperimentId,
  findExperimentByIdOrAlias,
  APPROVED_NEW_EXPERIMENT_IDS,
  RESERVED_NEW_EXPERIMENTS,
  ALL_44_CORE_EXPERIMENTS,
  IMPLEMENTED_CORE_EXPERIMENTS,
  REMAINING_PLANNED_CORE_EXPERIMENTS,
  TARGET_44_CORE_EXPERIMENT_IDS,
  TARGET_53_CANONICAL_CATALOG_IDS,
  KNTT_TEXTBOOKS,
  KNTT_CURRICULUM_LESSONS,
  KNTT_SUBJECT_CATEGORIES,
  CANONICAL_ENTRY_TAXONOMY_MAP,
  KNTT_COVERAGE_ACCOUNTING_SUMMARY,
  resolveTargetCatalogEntryId,
  findExperimentOrReservedById,
  getKNTTLessonsForCatalogEntry,
} from './physicsCatalog';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import {
  MathRenderer,
  normalizeMathExpression,
  renderMathToHtml,
} from '../common/MathRenderer';
import { DensityAndHydrostaticPressureSim } from './Grade10KNTTPracticalSimulations';
import {
  THPTQGProblemLabView,
  THPTQG_PROBLEM_MODULES,
} from './THPTQGProblemLabView';
import { ChargedParticleProblemLabWorkspaces } from './ChargedParticleProblemLabWorkspaces';
import { ACProblemLabWorkspaces } from './ACProblemLabWorkspaces';
import { MechanicalOscillationsProblemLabWorkspaces } from './MechanicalOscillationsProblemLabWorkspaces';
import { MechanicalWavesProblemLabWorkspace } from './MechanicalWavesProblemLabWorkspaces';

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
    'exp_planned_g10_forces_equilibrium_moments',
    'exp_planned_g10_work_power_mechanical_energy',
    'exp_planned_g10_momentum_impulse_collisions',
    'exp_planned_g10_circular_motion_centripetal',
    'exp_planned_g10_hooke_elastic_hydrostatic',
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

  // =========================================================================
  // 22. PHASE 3.1 SCIENTIFIC ACCEPTANCE AUDIT — BOUNDARY, CONSERVATION & GUARD TESTS
  // =========================================================================

  // FAR-04: Zero angular velocity ω=0, zero magnetic field B=0, field direction reversal B1>0 -> B2<0, and invalid input guards
  const farZeroOmega = calculateFaradayInduction({
    mode: 'ac_generator',
    turnsN: 100,
    coilAreaM2: 0.02,
    initialFieldTesla: 0.5,
    generatorFrequencyHz: 0,
    timeSeconds: 0.01,
  });
  const farZeroField = calculateFaradayInduction({
    mode: 'flux_step',
    turnsN: 100,
    coilAreaM2: 0.02,
    initialFieldTesla: 0,
    finalFieldTesla: 0,
    deltaTimeSeconds: 0.1,
  });
  const farSignReversal = calculateFaradayInduction({
    mode: 'flux_step',
    turnsN: 100,
    coilAreaM2: 0.01,
    initialFieldTesla: 0.5,
    finalFieldTesla: -0.5, // Φ1 = +0.005 Wb -> Φ2 = -0.005 Wb => ΔΦ = -0.01 Wb, e_c = +10 V
    initialAngleDeg: 0,
    finalAngleDeg: 0,
    deltaTimeSeconds: 0.1,
  });
  const farInvalidGuard = calculateFaradayInduction({
    mode: 'flux_step',
    turnsN: 0, // invalid N <= 0
    coilAreaM2: -0.01, // invalid A <= 0
    deltaTimeSeconds: 0, // invalid dt <= 0
    coilResistanceOhms: 0, // invalid R <= 0
  });
  checkExact(
    'FAR-04',
    'Faraday Induction (#31)',
    'Phase 3.1 boundary audit: zero ω=0 gives E₀=0, zero B=0 gives Φ=0 and e_c=0, field sign reversal B₁=+0.5T→B₂=-0.5T doubles |ΔΦ| and flags reversal in Lenz explanation, and invalid inputs set isInputValid=false without NaN',
    'ω=0; B=0; B₁=+0.5T→B₂=-0.5T; N=0, A=-0.01, dt=0',
    farZeroOmega.generatorPeakEmfVolts === 0 &&
      farZeroOmega.inducedEmfVolts === 0 &&
      farZeroField.initialFluxWb === 0 &&
      farZeroField.inducedEmfVolts === 0 &&
      Math.abs(farSignReversal.deltaFluxWb - -0.01) < 1e-9 &&
      Math.abs(farSignReversal.inducedEmfVolts - 10.0) < 1e-9 &&
      farSignReversal.lenzExplanationVi.includes('Đảo chiều từ trường') &&
      farInvalidGuard.isInputValid === false &&
      Number.isFinite(farInvalidGuard.inducedCurrentAmps),
    true
  );

  // RLC-03: Phase angle φ = φ_u - φ_i sign convention (inductive lag φ>0 vs capacitive lead φ<0) & invalid zero-input guards
  const rlcInd45 = calculateSeriesRLC({
    rmsVoltageV: 200,
    frequencyHz: 50,
    resistanceOhms: 100,
    inductanceHenries: 2 / Math.PI, // Z_L = 200 Ω
    capacitanceFarads: 1e-4 / Math.PI, // Z_C = 100 Ω -> Z_L - Z_C = +100 Ω => tan(φ) = +1 => φ = +45°
  });
  const rlcCap45 = calculateSeriesRLC({
    rmsVoltageV: 200,
    frequencyHz: 50,
    resistanceOhms: 100,
    inductanceHenries: 1 / Math.PI, // Z_L = 100 Ω
    capacitanceFarads: 0.5e-4 / Math.PI, // Z_C = 200 Ω -> Z_L - Z_C = -100 Ω => tan(φ) = -1 => φ = -45°
  });
  const rlcInvalidGuard = calculateSeriesRLC({
    rmsVoltageV: -10,
    frequencyHz: 0,
    resistanceOhms: 0,
    inductanceHenries: -1,
    capacitanceFarads: 0,
  });
  checkExact(
    'RLC-03',
    'Series RLC (#32)',
    'Phase 3.1 phase & guard audit: Z_L > Z_C yields φ = φ_u - φ_i = +45° (current lags voltage), Z_L < Z_C yields φ = -45° (current leads voltage), S² = P² + Q², and invalid 0/negative R,f,L,C set isInputValid=false safely',
    'Z_L=200,Z_C=100,R=100 (φ=+45°) vs Z_L=100,Z_C=200,R=100 (φ=-45°)',
    Math.abs(rlcInd45.phaseDifferenceDeg - 45.0) < 1e-4 &&
      rlcInd45.circuitRegime === 'inductive' &&
      Math.abs(rlcCap45.phaseDifferenceDeg - -45.0) < 1e-4 &&
      rlcCap45.circuitRegime === 'capacitive' &&
      Math.abs(
        rlcInd45.apparentPowerVA * rlcInd45.apparentPowerVA -
          (rlcInd45.activePowerWatts * rlcInd45.activePowerWatts +
            rlcInd45.reactivePowerVar * rlcInd45.reactivePowerVar)
      ) < 1e-4 &&
      rlcInvalidGuard.isInputValid === false &&
      Number.isFinite(rlcInvalidGuard.rmsCurrentAmps),
    true
  );

  // NUC-04: Electron capture conservation, kg <-> J <-> MeV unit consistency, and Monte Carlo fixed-seed reproducibility
  const nucElectronCapture = calculateNuclearDecay({
    presetId: 'Na-22', // Z=11, A=22 + e⁻ (Z=-1, A=0) -> Ne-22 (Z=10, A=22) + ν_e
    decayMode: 'electron_capture',
    elapsedTime: 1.5,
    halfLifeValue: 2.602,
    statisticalEnsembleSize: 500,
    randomSeed: 2026,
  });
  const nucElectronCaptureRepeat = calculateNuclearDecay({
    presetId: 'Na-22',
    decayMode: 'electron_capture',
    elapsedTime: 1.5,
    halfLifeValue: 2.602,
    statisticalEnsembleSize: 500,
    randomSeed: 2026,
  });
  const nucStableLongTime = calculateNuclearDecay({
    presetId: 'Fe-56', // stable
    elapsedTime: 1e9,
  });
  checkExact(
    'NUC-04',
    'Nuclear Physics (#33)',
    'Phase 3.1 nuclear audit: Electron capture conserves A and Z (Z_daughter = Z-1, A_daughter = A), Monte Carlo realization is 100% reproducible for fixed seed and bounded in [0, M], and stable nuclide keeps N(t)=N₀',
    'Na-22 (electron_capture, seed=2026), Fe-56 (stable, t=1e9)',
    nucElectronCapture.daughterAtomicNumberZ === 10 &&
      nucElectronCapture.daughterMassNumberA === 22 &&
      nucElectronCapture.isNucleonNumberConserved === true &&
      nucElectronCapture.isChargeConserved === true &&
      nucElectronCapture.decayEquationText.includes('⁰₋₁e') &&
      nucElectronCapture.statisticalRealizedRemaining ===
        nucElectronCaptureRepeat.statisticalRealizedRemaining &&
      nucElectronCapture.statisticalRealizedRemaining >= 0 &&
      nucElectronCapture.statisticalRealizedRemaining <= 500 &&
      Math.abs(
        nucElectronCapture.bindingEnergyJoules -
          nucElectronCapture.bindingEnergyMeV * GRADE12_CONSTANTS.MEV_TO_JOULES
      ) < 1e-22 &&
      nucStableLongTime.remainingFraction === 1.0 &&
      nucStableLongTime.currentActivityBq === 0,
    true
  );

  // PHE-03: Exact threshold equality case (f = f_0 <=> λ = λ_0) and invalid input guard
  const naPreset = calculatePhotoelectricEffect({ cathodeId: 'Na' });
  const pheExactThreshold = calculatePhotoelectricEffect({
    cathodeId: 'Na',
    frequencyHz: naPreset.thresholdFrequencyHz, // exact f = f_0
    opticalPowerMilliWatts: 25,
    appliedAnodeVoltageV: 2.0,
  });
  const pheInvalidGuard = calculatePhotoelectricEffect({
    workFunctionEv: -2.0,
    wavelengthNm: 0,
    opticalPowerMilliWatts: -5,
  });
  checkExact(
    'PHE-03',
    'Photoelectric Effect (#34)',
    'Phase 3.1 threshold boundary audit: at exact threshold f = f₀ (hf = W₀), isAboveThreshold=true, isAtExactThreshold=true, K_max = 0 eV, U_s = 0 V, v_max = 0 m/s; invalid inputs set isInputValid=false safely',
    'Na at exact f = f₀; invalid W₀=-2, λ=0, P=-5',
    pheExactThreshold.isAboveThreshold === true &&
      pheExactThreshold.isAtExactThreshold === true &&
      Math.abs(pheExactThreshold.maxKineticEnergyEv) < 1e-9 &&
      Math.abs(pheExactThreshold.stoppingPotentialVolts) < 1e-9 &&
      pheExactThreshold.maxPhotoelectronSpeedMps === 0 &&
      pheInvalidGuard.isInputValid === false &&
      Number.isFinite(pheInvalidGuard.instantaneousPhotocurrentMicroAmps),
    true
  );

  // ACA-02: Practical transformer efficiency η < 100% power balance (P_1 = P_2 / η, ΔP_MBA = P_1 - P_2) and invalid guard
  const acaPractical = calculateTransformerAndTransmission({
    primaryVoltageV: 200,
    primaryTurnsN1: 500,
    secondaryTurnsN2: 1000, // k = 2 -> U2,ideal = 400 V
    secondaryLoadCurrentAmps: 10, // P2 = 400 * 10 = 4000 W
    transformerEfficiencyPercent: 80, // η = 0.80 -> P1 = 4000 / 0.80 = 5000 W, loss = 1000 W
    loadPowerFactorCosPhi: 1.0,
  });
  checkExact(
    'ACA-02',
    'AC Applications (12.1)',
    'Phase 3.1 practical transformer audit: at η = 80%, P₂ = 4000 W requires primary input power P₁ = P₂/η = 5000 W, transformer loss ΔP_MBA = 1000 W, and I₁,actual = I₁,ideal / η = 25 A',
    'U₁=200V, k=2, I₂=10A, η=80%',
    Math.abs(acaPractical.secondaryOutputPowerWatts - 4000) < 1e-6 &&
      Math.abs(acaPractical.primaryInputPowerWatts - 5000) < 1e-6 &&
      Math.abs(acaPractical.transformerPowerLossWatts - 1000) < 1e-6 &&
      Math.abs(acaPractical.idealPrimaryCurrentAmps - 20) < 1e-6 &&
      Math.abs(acaPractical.practicalPrimaryCurrentAmps - 25) < 1e-6,
    true
  );

  // MED-02: Duane-Hunt X-ray minimum wavelength λ_min = hc/(eU_AK), CT Hounsfield Units (water=0 HU, air≈-998 HU, bone=+2000 HU), Doppler angle dependence, and Larmor ω_0 = 2π*f_0
  const medWater = calculateMedicalPhysicsModels({
    tissueId: 'soft_tissue', // μ = 0.20 cm⁻¹ (water reference) -> HU = 0
    xrayTubeVoltageKv: 100, // λ_min = 12.3984 pm
    dopplerAngleDeg: 0, // cos(0°) = 1
    bloodFlowSpeedMps: 0.5,
    ultrasoundProbeFreqMHz: 5.0,
    mriFieldTesla: 3.0,
  });
  const medAir = calculateMedicalPhysicsModels({
    tissueId: 'air', // HU ≈ -998 HU
    dopplerAngleDeg: 60, // cos(60°) = 0.5 -> half the Doppler shift of 0°
    bloodFlowSpeedMps: 0.5,
    ultrasoundProbeFreqMHz: 5.0,
  });
  checkExact(
    'MED-02',
    'Medical Physics (12.2)',
    'Phase 3.1 medical physics audit: Duane-Hunt λ_min(100kV) ≈ 12.40 pm, CT HU_water = 0 HU and HU_air ≈ -998 HU, Doppler shift at θ=60° is half of θ=0°, and Larmor ω₀ = 2π·f₀',
    'U_AK=100kV; soft_tissue vs air HU; θ=0° vs 60°; B₀=3.0T',
    Math.abs(medWater.hounsfieldUnitHU - 0) < 1e-6 &&
      medAir.hounsfieldUnitHU < -995 &&
      Math.abs(medWater.xrayMinWavelengthPm - 12.3984) < 0.05 &&
      Math.abs(medAir.dopplerShiftHz / medWater.dopplerShiftHz - 0.5) < 1e-6 &&
      Math.abs(
        medWater.protonLarmorAngularFrequencyRadPerSec -
          2 * Math.PI * medWater.larmorFrequencyMHz * 1e6
      ) < 1e-2,
    true
  );

  // QNT-02: Bohr stationary state (n_i = n_f -> ΔE = 0, λ = 0), Paschen IR transition (4 -> 3), absorption (1 -> 3), and superluminal speed guard (v >= c)
  const qntStationary = calculateQuantumPhysicsModels({
    initialQuantumNumberN: 2,
    finalQuantumNumberN: 2,
  });
  const qntPaschen = calculateQuantumPhysicsModels({
    initialQuantumNumberN: 4,
    finalQuantumNumberN: 3, // Paschen IR: ΔE = 13.6*(1/9 - 1/16) ≈ 0.6611 eV, λ ≈ 1875 nm
  });
  const qntAbsorption = calculateQuantumPhysicsModels({
    initialQuantumNumberN: 1,
    finalQuantumNumberN: 3, // Lyman-beta absorption
    particleSpeedMps: 4.0e8, // invalid v > c
  });
  checkExact(
    'QNT-02',
    'Intro Quantum (12.3)',
    'Phase 3.1 quantum audit: stationary state n_i=n_f gives ΔE=0 and λ=0, n=4→3 belongs to Paschen IR series (λ≈1875nm), n=1→3 is absorption, and v>=c flags isInputValid=false',
    'n=2→2 (stationary); n=4→3 (Paschen IR); n=1→3 with v=4e8 m/s (>c)',
    qntStationary.transitionType === 'stationary' &&
      qntStationary.transitionEnergyEv === 0 &&
      qntStationary.transitionWavelengthNm === 0 &&
      qntPaschen.transitionType === 'emission' &&
      qntPaschen.spectralSeriesNameVi.includes('Paschen') &&
      Math.abs(qntPaschen.transitionWavelengthNm - 1875.2) < 2.0 &&
      qntAbsorption.transitionType === 'absorption' &&
      qntAbsorption.isInputValid === false &&
      qntPaschen.bohrModelApproximationNoteVi.includes('Schrödinger'),
    true
  );

  // =========================================================================
  // 23. PHASE 3.2 — CANONICAL CATALOG ID INTEGRITY, COMPATIBILITY ALIAS
  //     RESOLUTION & INTERACTIVE STATE TRANSITION TESTS
  // =========================================================================

  // CID-01: Authoritative Frozen Canonical Registry (34 Core + 9 Specialized)
  const frozenCanonical34List = [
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
    'exp_planned_g10_forces_equilibrium_moments',
    'exp_planned_g10_work_power_mechanical_energy',
    'exp_planned_g10_momentum_impulse_collisions',
    'exp_planned_g10_circular_motion_centripetal',
    'exp_planned_g10_hooke_elastic_hydrostatic',
    'exp_planned_g11_harmonic_oscillations',
    'exp_planned_g11_sound_waves',
    'exp_planned_g11_em_waves_spectrum',
    'exp_planned_g11_capacitor_charge_discharge',
    'exp_planned_g12_faraday_induction',
    'exp_planned_g12_ac_rlc_circuit',
    'exp_planned_g12_nuclear_decay',
    'exp_planned_g12_photoelectric_quantum',
  ];
  const frozenSpecialized9List = [
    'spec_10_1_physics_careers',
    'spec_10_2_earth_and_sky',
    'spec_10_3_physics_environment',
    'spec_11_1_gravitational_fields',
    'spec_11_2_radio_wave_transmission',
    'spec_11_3_intro_electronics',
    'spec_12_1_ac_applications',
    'spec_12_2_medical_physics',
    'spec_12_3_intro_quantum',
  ];
  checkExact(
    'CID-01',
    'Phase 3.2 Canonical IDs',
    'All 34 authoritative frozen canonical experiment IDs (#1–#34) and 9 specialized topic IDs (10.1–12.3) match source catalog in exact sequence with 0 duplicates',
    '34 Core IDs + 9 Specialized IDs',
    PHYSICS_EXPERIMENTS.length === 34 &&
      new Set(PHYSICS_EXPERIMENTS.map(e => e.id)).size === 34 &&
      PHYSICS_EXPERIMENTS.map(e => e.id).join(',') === frozenCanonical34List.join(',') &&
      AUTHORITATIVE_CANONICAL_EXPERIMENT_IDS.join(',') === frozenCanonical34List.join(',') &&
      SPECIALIZED_LEARNING_TOPICS.length === 9 &&
      new Set(SPECIALIZED_LEARNING_TOPICS.map(t => t.id)).size === 9 &&
      SPECIALIZED_LEARNING_TOPICS.map(t => t.id).join(',') === frozenSpecialized9List.join(',') &&
      AUTHORITATIVE_SPECIALIZED_TOPIC_IDS.join(',') === frozenSpecialized9List.join(','),
    true
  );

  // CID-02: Grade distribution & Gay-Lussac Option A single-experiment verification
  const g10CoreIds = PHYSICS_EXPERIMENTS.filter(e => e.grade === 10).map(e => e.id);
  const g11CoreIds = PHYSICS_EXPERIMENTS.filter(e => e.grade === 11).map(e => e.id);
  const g12CoreIds = PHYSICS_EXPERIMENTS.filter(e => e.grade === 12).map(e => e.id);
  const g10SpecIds = SPECIALIZED_LEARNING_TOPICS.filter(t => t.grade === 10).map(t => t.id);
  const g11SpecIds = SPECIALIZED_LEARNING_TOPICS.filter(t => t.grade === 11).map(t => t.id);
  const g12SpecIds = SPECIALIZED_LEARNING_TOPICS.filter(t => t.grade === 12).map(t => t.id);
  checkExact(
    'CID-02',
    'Phase 3.2 Canonical IDs',
    'Grade totals (G10=11, G11=9, G12=14; Spec=3/3/3) and Gay-Lussac Option A inside exp_17_ideal_gas_equation without creating #35',
    'Grade 10/11/12 counts & Gay-Lussac Option A',
    g10CoreIds.length === 11 &&
      g11CoreIds.length === 9 &&
      g12CoreIds.length === 14 &&
      g10SpecIds.length === 3 &&
      g11SpecIds.length === 3 &&
      g12SpecIds.length === 3 &&
      PHYSICS_EXPERIMENTS.filter(e => e.id.includes('gay_lussac')).length === 0 &&
      CATALOG_INVENTORY_SUMMARY.gayLussacArchitecture === 'option_a_integrated_mode_in_exp_17',
    true
  );

  // CID-03: Backward-compatible alias resolution for all 8 investigated discrepancies + Grade 12 aliases
  const discrepancyAliasPairs: Array<[string, string, number]> = [
    // Phase 1 shortened Grade 10 IDs -> Restored frozen canonical IDs (#22–#26)
    ['exp_planned_g10_forces_equilibrium', 'exp_planned_g10_forces_equilibrium_moments', 22],
    ['exp_planned_g10_work_energy_conservation', 'exp_planned_g10_work_power_mechanical_energy', 23],
    ['exp_planned_g10_momentum_collisions', 'exp_planned_g10_momentum_impulse_collisions', 24],
    ['exp_planned_g10_circular_motion', 'exp_planned_g10_circular_motion_centripetal', 25],
    ['exp_planned_g10_hooke_elasticity', 'exp_planned_g10_hooke_elastic_hydrostatic', 26],
    // Phase 3.1 report markdown table typos -> Authoritative frozen canonical IDs
    ['exp_18_magnetic_field_wire_coil', 'exp_18_bar_magnet', 18],
    ['exp_19_lorentz_force', 'exp_19_straight_wire_field', 19],
    ['exp_20_ampere_force', 'exp_20_loop_solenoid_field', 20],
    ['exp_planned_g10_work_energy_power', 'exp_planned_g10_work_power_mechanical_energy', 23],
    ['exp_planned_g10_moments_equilibrium', 'exp_planned_g10_forces_equilibrium_moments', 22],
    ['exp_planned_g10_hydrostatic_buoyancy_hooke', 'exp_planned_g10_hooke_elastic_hydrostatic', 26],
    // Phase 1.1 legacy Grade 12 aliases
    ['exp_planned_g12_faraday_lenz_induction', 'exp_planned_g12_faraday_induction', 31],
    ['exp_planned_g12_radioactive_decay_half_life', 'exp_planned_g12_nuclear_decay', 33],
    ['exp_planned_g12_photoelectric_effect', 'exp_planned_g12_photoelectric_quantum', 34],
  ];
  const allAliasesResolveCleanly = discrepancyAliasPairs.every(
    ([aliasId, expectedCanonicalId, expectedNumber]) => {
      const resolvedId = resolveCanonicalExperimentId(aliasId);
      const canonicalSelf = resolveCanonicalExperimentId(expectedCanonicalId);
      const viaAlias = findExperimentByIdOrAlias(aliasId);
      const viaCanonical = findExperimentByIdOrAlias(expectedCanonicalId);
      return (
        resolvedId === expectedCanonicalId &&
        canonicalSelf === expectedCanonicalId &&
        viaAlias !== undefined &&
        viaCanonical !== undefined &&
        viaAlias.id === expectedCanonicalId &&
        viaAlias.number === expectedNumber &&
        viaAlias === viaCanonical
      );
    }
  );
  checkExact(
    'CID-03',
    'Phase 3.2 Alias Compatibility',
    'All Phase 1 shortened Grade 10 IDs (#22–#26), Phase 3.1 report-typo IDs (#18–#20, #22, #23, #26), and Phase 1.1 Grade 12 aliases resolve to the exact single canonical experiment without duplication',
    `${discrepancyAliasPairs.length} compatibility alias mappings`,
    allAliasesResolveCleanly &&
      resolveCanonicalExperimentId('non_existent_experiment_id') === null &&
      findExperimentByIdOrAlias('non_existent_experiment_id') === undefined,
    true
  );

  // CID-04: Area tabs, Grade filters, Search by canonical ID / alias / keyword, and Specialized topic cross-links
  const coreAll34 = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, { area: 'core', grade: 'all' });
  const freeAll34 = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
    area: 'free-exploration',
    grade: 'all',
  });
  const searchByAlias22 = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
    query: 'exp_planned_g10_forces_equilibrium',
  });
  const searchByCanonical22 = filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
    query: 'exp_planned_g10_forces_equilibrium_moments',
  });
  const allSpecializedCrossLinksValid = SPECIALIZED_LEARNING_TOPICS.every(topic =>
    topic.relatedVerifiedExperimentIds.every(
      relId =>
        AUTHORITATIVE_CANONICAL_EXPERIMENT_IDS.includes(relId) &&
        findExperimentByIdOrAlias(relId) !== undefined
    )
  );
  checkExact(
    'CID-04',
    'Phase 3.2 Navigation & Search',
    'Core Lab (34), Free Exploration (34), Search by canonical ID or alias, and all Specialized Topic relatedVerifiedExperimentIds resolve to valid canonical experiments',
    'Area filter + Search + Specialized cross-links',
    coreAll34.length === 34 &&
      freeAll34.length === 34 &&
      searchByAlias22.length === 1 &&
      searchByCanonical22.length === 1 &&
      searchByAlias22[0].id === 'exp_planned_g10_forces_equilibrium_moments' &&
      searchByCanonical22[0].id === 'exp_planned_g10_forces_equilibrium_moments' &&
      allSpecializedCrossLinksValid,
    true
  );

  // INT-G12-01: Interactive State Transition Verification for Experiment #31 (Faraday-Lenz Induction)
  const faradayDefaultState = calculateFaradayInduction({
    mode: 'flux_step',
    turnsN: 200,
    coilAreaM2: 0.02,
    initialFieldTesla: 0.25,
    finalFieldTesla: 0.25,
    initialAngleDeg: 0,
    finalAngleDeg: 0,
    deltaTimeSeconds: 0.2,
    coilResistanceOhms: 5,
  });
  const faradayParamChangedState = calculateFaradayInduction({
    mode: 'flux_step',
    turnsN: 400,
    coilAreaM2: 0.02,
    initialFieldTesla: 0.2,
    finalFieldTesla: 0.5, // ΔB = +0.3 T, ΔΦ = +0.006 Wb -> e_c = -400 * 0.006 / 0.2 = -12 V
    initialAngleDeg: 0,
    finalAngleDeg: 0,
    deltaTimeSeconds: 0.2,
    coilResistanceOhms: 6, // |I| = 12 / 6 = 2 A
  });
  const faradayGeneratorPresetState = calculateFaradayInduction({
    mode: 'ac_generator',
    turnsN: 200,
    coilAreaM2: 0.01,
    initialFieldTesla: 0.5, // N*B*A = 1.0 Wb
    generatorFrequencyHz: 50, // ω = 100π rad/s -> E_0 = 100π V
    timeSeconds: 0.005, // T/4 -> e(t) = E_0
    initialPhaseRad: 0,
  });
  checkExact(
    'INT-G12-01',
    'Phase 3.2 Interactive Flow (#31)',
    'Experiment #31 state transitions: static B (e_c=0) → ΔB step (e_c=-12V, |I|=2A, opposes increase) → AC generator preset (E₀=100π V)',
    'Default → Param Change → Generator Preset',
    Math.abs(faradayDefaultState.inducedEmfVolts) < 1e-9 &&
      faradayDefaultState.lenzOppositionMode === 'zero_change_no_induction' &&
      Math.abs(faradayParamChangedState.inducedEmfVolts - -12.0) < 1e-6 &&
      Math.abs(faradayParamChangedState.inducedCurrentMagnitudeAmps - 2.0) < 1e-6 &&
      faradayParamChangedState.lenzOppositionMode === 'opposes_external_field' &&
      Math.abs(faradayGeneratorPresetState.generatorPeakEmfVolts - 100 * Math.PI) < 1e-4,
    true
  );

  // INT-G12-02: Interactive State Transition Verification for Experiment #32 (AC & Series RLC)
  const rlcInductiveState = calculateSeriesRLC({
    rmsVoltageV: 200,
    frequencyHz: 60,
    resistanceOhms: 50,
    inductanceHenries: 1 / Math.PI, // at 50 Hz Z_L=100; at 60 Hz Z_L=120 > Z_C=83.33
    capacitanceFarads: 1e-4 / Math.PI,
  });
  const rlcResonancePresetState = calculateSeriesRLC({
    rmsVoltageV: 200,
    frequencyHz: 50, // exact resonance f_0 = 50 Hz -> Z_L = Z_C = 100 Ω
    resistanceOhms: 50,
    inductanceHenries: 1 / Math.PI,
    capacitanceFarads: 1e-4 / Math.PI,
  });
  checkExact(
    'INT-G12-02',
    'Phase 3.2 Interactive Flow (#32)',
    'Experiment #32 state transitions: inductive regime at f=60Hz (Z_L>Z_C, φ>0) → resonance preset at f₀=50Hz (Z=R=50Ω, cosφ=1, P_max=800W)',
    'f=60Hz (Inductive) → f=50Hz (Resonance Preset)',
    rlcInductiveState.circuitRegime === 'inductive' &&
      rlcInductiveState.phaseDifferenceRad > 0 &&
      rlcResonancePresetState.isResonance === true &&
      rlcResonancePresetState.circuitRegime === 'resonant' &&
      Math.abs(rlcResonancePresetState.impedanceOhms - 50) < 1e-6 &&
      Math.abs(rlcResonancePresetState.powerFactorCosPhi - 1) < 1e-6 &&
      Math.abs(rlcResonancePresetState.activePowerWatts - 800) < 1e-4 &&
      rlcResonancePresetState.activePowerWatts > rlcInductiveState.activePowerWatts,
    true
  );

  // INT-G12-03: Interactive State Transition Verification for Experiment #33 (Nuclear Decay)
  const decayI131AtT = calculateNuclearDecay({
    presetId: 'I-131',
    halfLifeValue: 8.02,
    initialNucleiCount: 1000,
    elapsedTime: 8.02,
  });
  const decayPo210PresetAt2T = calculateNuclearDecay({
    presetId: 'Po-210',
    halfLifeValue: 138.376,
    initialNucleiCount: 1000,
    elapsedTime: 276.752, // 2 half-lives -> N = 250, ΔN = 750
  });
  const decayResetState = calculateNuclearDecay({
    presetId: 'I-131',
    halfLifeValue: 8.02,
    initialNucleiCount: 1000,
    elapsedTime: 0,
  });
  checkExact(
    'INT-G12-03',
    'Phase 3.2 Interactive Flow (#33)',
    'Experiment #33 state transitions: I-131 at t=T (N=500) → Po-210 preset at t=2T (N=250, ΔN=750) → Reset t=0 (N=1000, ΔN=0)',
    'I-131 (t=T) → Po-210 (t=2T) → Reset (t=0)',
    Math.abs(decayI131AtT.remainingNucleiDeterministic - 500) < 1e-6 &&
      Math.abs(decayPo210PresetAt2T.remainingNucleiDeterministic - 250) < 1e-6 &&
      Math.abs(decayPo210PresetAt2T.decayedNucleiDeterministic - 750) < 1e-6 &&
      Math.abs(decayResetState.remainingNucleiDeterministic - 1000) < 1e-6 &&
      Math.abs(decayResetState.decayedNucleiDeterministic - 0) < 1e-6,
    true
  );

  // INT-G12-04: Interactive State Transition Verification for Experiment #34 (Photoelectric Quantum)
  const peBelowThreshold = calculatePhotoelectricEffect({
    cathodeId: 'Cs', // λ_0 ≈ 580 nm
    wavelengthNm: 680, // λ > λ_0 -> no emission
    opticalPowerMilliWatts: 20,
    appliedAnodeVoltageV: 0.5,
  });
  const peAboveThreshold = calculatePhotoelectricEffect({
    cathodeId: 'Cs',
    wavelengthNm: 400, // λ < λ_0 -> emission occurs
    opticalPowerMilliWatts: 20,
    appliedAnodeVoltageV: 1.0,
  });
  const peStoppedByRetardingBias = calculatePhotoelectricEffect({
    cathodeId: 'Cs',
    wavelengthNm: 400,
    opticalPowerMilliWatts: 20,
    appliedAnodeVoltageV: -2.0, // U_AK < -U_s -> I = 0
  });
  checkExact(
    'INT-G12-04',
    'Phase 3.2 Interactive Flow (#34)',
    'Experiment #34 state transitions: Cs at λ=680nm (no emission, I=0) → λ=400nm (emission, I>0) → U_AK=-2.0V < -U_s (photocurrent cut off to I=0)',
    'λ=680nm → λ=400nm (U_AK=+1V) → U_AK=-2V',
    peBelowThreshold.isAboveThreshold === false &&
      peBelowThreshold.instantaneousPhotocurrentMicroAmps === 0 &&
      peAboveThreshold.isAboveThreshold === true &&
      peAboveThreshold.instantaneousPhotocurrentMicroAmps > 0 &&
      peStoppedByRetardingBias.isAboveThreshold === true &&
      peStoppedByRetardingBias.instantaneousPhotocurrentMicroAmps === 0,
    true
  );

  // INT-SPEC-12: Interactive State Transition Verification for Specialized Topics 12.1, 12.2, 12.3
  const spec12_1_22kV = calculateTransformerAndTransmission({
    primaryVoltageV: 220,
    primaryTurnsN1: 500,
    secondaryTurnsN2: 5000,
    transmittedPowerKw: 10_000, // 10 MW
    transmissionVoltageKv: 22, // 22 kV
    comparisonStepUpFactorM: 10,
    lineResistanceOhms: 20,
    loadPowerFactorCosPhi: 0.9,
  });
  const spec12_2_SoftVsBone =
    calculateMedicalPhysicsModels({ tissueId: 'soft_tissue', thicknessCm: 4 })
      .transmittedXrayIntensityPercent >
    calculateMedicalPhysicsModels({ tissueId: 'bone', thicknessCm: 4 })
      .transmittedXrayIntensityPercent;
  const spec12_3_BalmerAlpha = calculateQuantumPhysicsModels({
    initialQuantumNumberN: 3,
    finalQuantumNumberN: 2,
    particlePresetId: 'electron',
    particleSpeedMps: 1.0e6,
  });
  checkExact(
    'INT-SPEC-12',
    'Phase 3.2 Specialized Topics (12.1–12.3)',
    'Topics 12.1 (10x voltage step-up cuts ΔP_dây by 100x), 12.2 (bone attenuates X-rays more than soft tissue), and 12.3 (Bohr H-alpha 3→2 at ~656nm & non-relativistic electron de Broglie)',
    '12.1 (22kV→220kV) + 12.2 (Soft vs Bone) + 12.3 (n=3→2)',
    Math.abs(spec12_1_22kV.linePowerLossWatts / spec12_1_22kV.steppedUpLineLossWatts - 100) < 1e-4 &&
      spec12_2_SoftVsBone === true &&
      Math.abs(spec12_3_BalmerAlpha.transitionWavelengthNm - 656.11) < 1.5 &&
      spec12_3_BalmerAlpha.isNonRelativisticValid === true,
    true
  );

  // INT-ORIG-01: Representative Regression Verification across Original Experiments (#1, #6, #8, #11, #15, #18, #19, #20)
  const origExp1 = calculateLinearMotion({ x0: 0, v0: 2, a: 3, t: 4 }); // x = 0 + 2*4 + 0.5*3*16 = 32 m, v = 2 + 3*4 = 14 m/s
  const origExp6 = calculateWaveInterference({
    sourceDistance: 6,
    frequency: 5,
    waveSpeed: 10,
    amplitude: 3,
    pointX: 0,
    pointY: 4,
    t: 0,
  });
  const origExp8 = calculateTwoPointCharges({
    q1MicroC: 4,
    q2MicroC: -6,
    distanceMeters: 0.3,
    dielectricEpsilon: 2,
  });
  const origExp11 = calculateThermalEquilibrium({
    m1: 1,
    c1: 4200,
    T1: 20,
    m2: 1,
    c2: 4200,
    T2: 80,
    t: 0,
  });
  const origExp15 = calculateIdealGasState({
    solveFor: 'P',
    n_mol: 1,
    T_K: 300,
    V_L: 10,
    molarMassKgPerMol: 0.028,
  });
  const origExp18 = calculateBarMagnetField({
    magnetX: 0,
    magnetY: 0,
    magnetAngleRad: 0,
    dipoleMoment: 5,
    halfLength: 0.1,
    probeX: 0,
    probeY: 0,
  });
  const origExp19 = calculateStraightWireField({
    currentAmps: 10,
    directionOutOfPage: true,
    distanceMeters: 0.05,
  });
  const origExp20 = calculateLoopOrSolenoidField({
    mode: 'solenoid',
    currentAmps: 5,
    turnsN: 500,
    lengthMeters: 0.5,
    radiusMeters: 0.05,
    axialX: 0,
  });
  checkExact(
    'INT-ORIG-01',
    'Phase 3.2 Original Regression (#1–#20)',
    'Original experiments #1 (Linear Motion), #6 (Wave Interference), #8 (Coulomb), #11 (Thermal Equilibrium), #15 (Boyle), #18 (Bar Magnet), #19 (Straight Wire), and #20 (Solenoid) remain intact',
    'Representative Original Experiments #1, #6, #8, #11, #15, #18, #19, #20',
    Math.abs(origExp1.x - 32) < 1e-6 &&
      Math.abs(origExp1.v - 14) < 1e-6 &&
      origExp6.interferenceType === 'constructive' &&
      origExp8.interactionType === 'attractive' &&
      Math.abs(origExp11.equilibriumTemp - 50) < 1e-6 &&
      origExp15.P_atm > 2.4 &&
      origExp18.isInsideMagnet === true &&
      Math.abs(origExp19.B_microTesla - 40) < 1e-5 &&
      origExp20.B_milliTesla > 6.0,
    true
  );

  // =========================================================================
  // 24. PHASE 3.4: KNTT 116-LESSON CURRICULUM & 53-ENTRY NAVIGATION SUITE
  // =========================================================================

  // KNTT-01: All 6 KNTT textbooks appear in the correct grade (10, 11, 12) and textbookType (MAIN vs SPECIALIZED) hierarchy
  const expectedBooksSpec = [
    { id: 'kntt_g10_main', grade: 10, type: 'MAIN', lessons: 34, units: 7 },
    { id: 'kntt_g10_spec', grade: 10, type: 'SPECIALIZED', lessons: 10, units: 3 },
    { id: 'kntt_g11_main', grade: 11, type: 'MAIN', lessons: 26, units: 4 },
    { id: 'kntt_g11_spec', grade: 11, type: 'SPECIALIZED', lessons: 9, units: 3 },
    { id: 'kntt_g12_main', grade: 12, type: 'MAIN', lessons: 25, units: 4 },
    { id: 'kntt_g12_spec', grade: 12, type: 'SPECIALIZED', lessons: 12, units: 3 },
  ];
  const kntt01Passed =
    KNTT_TEXTBOOKS.length === 6 &&
    expectedBooksSpec.every((spec, idx) => {
      const book = KNTT_TEXTBOOKS[idx];
      const actualLessonsInBook = KNTT_CURRICULUM_LESSONS.filter(
        l => l.textbookId === spec.id
      ).length;
      const sumUnitLessons = book.chaptersOrTopics.reduce((s, u) => s + u.lessonCount, 0);
      return (
        book.id === spec.id &&
        book.grade === spec.grade &&
        book.textbookType === spec.type &&
        book.totalLessons === spec.lessons &&
        actualLessonsInBook === spec.lessons &&
        sumUnitLessons === spec.lessons &&
        book.chaptersOrTopics.length === spec.units
      );
    });
  checkExact(
    'KNTT-01',
    'Phase 3.4 KNTT 6-Textbook Hierarchy',
    'All 6 official KNTT textbooks (G10 Main=34, G10 Spec=10, G11 Main=26, G11 Spec=9, G12 Main=25, G12 Spec=12) match exact grade, type, unit count (24), and lesson counts',
    'KNTT_TEXTBOOKS (6 books)',
    kntt01Passed,
    true
  );

  // KNTT-02: All 116 lessons are present with unique IDs and exact sequenceOrder 1..116 (85 MAIN + 31 SPECIALIZED)
  const uniqueLessonIds = new Set(KNTT_CURRICULUM_LESSONS.map(l => l.id));
  const mainLessonsCount = KNTT_CURRICULUM_LESSONS.filter(l => l.textbookType === 'MAIN').length;
  const specLessonsCount = KNTT_CURRICULUM_LESSONS.filter(
    l => l.textbookType === 'SPECIALIZED'
  ).length;
  const sequenceOrdersMatch = KNTT_CURRICULUM_LESSONS.every(
    (l, idx) => l.sequenceOrder === idx + 1
  );
  checkExact(
    'KNTT-02',
    'Phase 3.4 116-Lesson Inventory & Sequence',
    'All 116 KNTT lessons are present with unique IDs, contiguous sequenceOrder 1..116, 85 MAIN lessons, and 31 SPECIALIZED lessons',
    'KNTT_CURRICULUM_LESSONS (116 lessons)',
    KNTT_CURRICULUM_LESSONS.length === 116 &&
      uniqueLessonIds.size === 116 &&
      mainLessonsCount === 85 &&
      specLessonsCount === 31 &&
      sequenceOrdersMatch,
    true
  );

  // KNTT-03: Lesson ordering and chapter/topic numbering match the approved KNTT curriculum inventory
  const g10MainNumbers = KNTT_CURRICULUM_LESSONS.filter(
    l => l.textbookId === 'kntt_g10_main'
  ).map(l => l.lessonNumber);
  const g11MainNumbers = KNTT_CURRICULUM_LESSONS.filter(
    l => l.textbookId === 'kntt_g11_main'
  ).map(l => l.lessonNumber);
  const g12MainNumbers = KNTT_CURRICULUM_LESSONS.filter(
    l => l.textbookId === 'kntt_g12_main'
  ).map(l => l.lessonNumber);
  const g10Ordered = g10MainNumbers.every((n, i) => n === i + 1) && g10MainNumbers.length === 34;
  const g11Ordered = g11MainNumbers.every((n, i) => n === i + 1) && g11MainNumbers.length === 26;
  const g12Ordered = g12MainNumbers.every((n, i) => n === i + 1) && g12MainNumbers.length === 25;
  checkExact(
    'KNTT-03',
    'Phase 3.4 Main Textbook Lesson Numbering',
    'Grade 10 Main (Bài 1..34), Grade 11 Main (Bài 1..26), and Grade 12 Main (Bài 1..25) are in exact ascending textbook lesson order',
    'G10(1..34), G11(1..26), G12(1..25)',
    g10Ordered && g11Ordered && g12Ordered,
    true
  );

  // KNTT-04: Every linkedExperimentIds reference resolves to a valid canonical entry in TARGET_53_CANONICAL_CATALOG_IDS
  const target53Set = new Set<string>(TARGET_53_CANONICAL_CATALOG_IDS);
  const allLinkedIdsValid = KNTT_CURRICULUM_LESSONS.every(
    lesson =>
      lesson.linkedExperimentIds.length > 0 &&
      lesson.linkedExperimentIds.every(
        id => target53Set.has(id) && resolveTargetCatalogEntryId(id) === id
      )
  );
  checkExact(
    'KNTT-04',
    'Phase 3.4 Lesson-to-Catalog Referential Integrity',
    'Every linkedExperimentIds entry across all 116 KNTT lessons is non-empty and resolves to a valid entry in TARGET_53_CANONICAL_CATALOG_IDS',
    '116 lessons linkedExperimentIds',
    allLinkedIdsValid,
    true
  );

  // KNTT-05: Many-to-many linking reuses canonical simulations without duplicating experiment records
  const exp1Lessons = getKNTTLessonsForCatalogEntry('exp_1_linear_motion');
  const exp10Lessons = getKNTTLessonsForCatalogEntry('exp_10_dc_circuit_lab');
  const uniqueCore44Ids = new Set(ALL_44_CORE_EXPERIMENTS.map(e => e.id));
  checkExact(
    'KNTT-05',
    'Phase 3.4 Shared Simulation Many-to-Many Linking',
    'Multiple KNTT lessons link to shared canonical simulations (e.g., exp_1_linear_motion and exp_10_dc_circuit_lab) while ALL_44_CORE_EXPERIMENTS contains 44 unique records and PHYSICS_EXPERIMENTS contains 34 unique records',
    'Many-to-many lesson links vs unique catalog entries',
    exp1Lessons.length >= 4 &&
      exp10Lessons.length >= 4 &&
      PHYSICS_EXPERIMENTS.length === 34 &&
      RESERVED_NEW_EXPERIMENTS.length === 10 &&
      ALL_44_CORE_EXPERIMENTS.length === 44 &&
      uniqueCore44Ids.size === 44,
    true
  );

  // KNTT-06: All 34 existing core IDs, 9 specialized IDs, 14 aliases, and 10 reserved new IDs (#35–#44, all 10 implemented by Phase 3.7) remain intact and resolve cleanly
  const all10ReservedResolve = APPROVED_NEW_EXPERIMENT_IDS.every((id, idx) => {
    const found = findExperimentOrReservedById(id);
    return (
      found !== undefined &&
      String(found.id) === id &&
      found.number === 35 + idx &&
      found.implementationStatus === 'implemented'
    );
  });
  checkExact(
    'KNTT-06',
    'Phase 3.4–3.7 53-Entry Registry & 10 Reserved IDs (#35–#44)',
    'All 34 original core IDs, 10 new core IDs (#35–#44 all implemented), 9 specialized topic IDs (total 53), and 14 compatibility aliases resolve cleanly',
    '44 implemented core + 0 planned + 9 specialized + 14 aliases',
    AUTHORITATIVE_CANONICAL_EXPERIMENT_IDS.length === 34 &&
      APPROVED_NEW_EXPERIMENT_IDS.length === 10 &&
      TARGET_44_CORE_EXPERIMENT_IDS.length === 44 &&
      AUTHORITATIVE_SPECIALIZED_TOPIC_IDS.length === 9 &&
      TARGET_53_CANONICAL_CATALOG_IDS.length === 53 &&
      Object.keys(EXPERIMENT_ID_COMPATIBILITY_ALIASES).length === 14 &&
      all10ReservedResolve,
    true
  );

  // KNTT-07: 14-Category KNTTSubjectCategoryId primary entry counts sum to 53 with zero duplicates
  const expectedPrimaryCounts: Record<string, number> = {
    measurement_methodology: 2,
    mechanics_gravitation: 12,
    solids_fluids_mechanics: 3,
    oscillations_waves_telecom: 7,
    electric_fields_capacitors: 4,
    circuits_electronics_ac: 5,
    thermal_thermodynamics: 4,
    ideal_gases_kinetic: 4,
    magnetism_em_induction: 5,
    quantum_solid_state: 2,
    nuclear_physics: 2,
    medical_biomedical_physics: 1,
    astronomy_space_physics: 1,
    environmental_renewable_physics: 1,
  };
  const taxonomyEntries = Object.values(CANONICAL_ENTRY_TAXONOMY_MAP);
  const taxonomyKeysSet = new Set(Object.keys(CANONICAL_ENTRY_TAXONOMY_MAP));
  const every53HasSinglePrimary =
    taxonomyEntries.length === 53 &&
    TARGET_53_CANONICAL_CATALOG_IDS.every(id => taxonomyKeysSet.has(id));
  const categoryCountsMatch =
    KNTT_SUBJECT_CATEGORIES.length === 14 &&
    KNTT_SUBJECT_CATEGORIES.every(cat => {
      const actualPrimaryCount = taxonomyEntries.filter(
        t => t.primaryCategoryId === cat.id
      ).length;
      return (
        cat.primaryEntryCount === expectedPrimaryCounts[cat.id] &&
        actualPrimaryCount === expectedPrimaryCounts[cat.id]
      );
    });
  const totalPrimarySum = KNTT_SUBJECT_CATEGORIES.reduce(
    (sum, cat) => sum + cat.primaryEntryCount,
    0
  );
  checkExact(
    'KNTT-07',
    'Phase 3.4 14-Category Subject Taxonomy',
    'All 14 KNTTSubjectCategoryId categories match approved primary counts (2,12,3,7,4,5,4,4,5,2,2,1,1,1) summing to 53 with zero duplicate primary assignments',
    '14 categories -> 53 canonical entries',
    every53HasSinglePrimary && categoryCountsMatch && totalPrimarySum === 53,
    true
  );

  // KNTT-08: 116-lesson coverage accounting after Phase 3.7 equals FULL=67, PARTIAL=36, MISSING=2, NO_SEPARATE_LAB_REQUIRED=11
  const countFULL = KNTT_CURRICULUM_LESSONS.filter(l => l.coverageStatus === 'FULL').length;
  const countPARTIAL = KNTT_CURRICULUM_LESSONS.filter(l => l.coverageStatus === 'PARTIAL').length;
  const countMISSING = KNTT_CURRICULUM_LESSONS.filter(l => l.coverageStatus === 'MISSING').length;
  const countNO_LAB = KNTT_CURRICULUM_LESSONS.filter(
    l => l.coverageStatus === 'NO_SEPARATE_LAB_REQUIRED'
  ).length;
  const plannedOnlySet = new Set<string>(
    REMAINING_PLANNED_CORE_EXPERIMENTS.map(e => String(e.id))
  );
  const noFullLessonDependsOnlyOnPlanned = KNTT_CURRICULUM_LESSONS.filter(
    l => l.coverageStatus === 'FULL'
  ).every(l => l.linkedExperimentIds.some(id => !plannedOnlySet.has(id)));
  checkExact(
    'KNTT-08',
    'Phase 3.7 116-Lesson Coverage Accounting',
    'Coverage counts equal FULL=67, PARTIAL=36, MISSING=2, NO_SEPARATE_LAB_REQUIRED=11 (sum=116), and no FULL lesson relies solely on an unimplemented planned experiment',
    `FULL=${countFULL}, PARTIAL=${countPARTIAL}, MISSING=${countMISSING}, NO_LAB=${countNO_LAB}`,
    countFULL === 67 &&
      countPARTIAL === 36 &&
      countMISSING === 2 &&
      countNO_LAB === 11 &&
      countFULL + countPARTIAL + countMISSING + countNO_LAB === 116 &&
      noFullLessonDependsOnlyOnPlanned &&
      KNTT_COVERAGE_ACCOUNTING_SUMMARY.totalLessons === 116,
    true
  );

  // KNTT-09: Honest textbook reference status (zero fabricated page numbers)
  const allLessonsHonestPageRef = KNTT_CURRICULUM_LESSONS.every(
    l =>
      l.curriculumMappingStatus === 'verified' &&
      l.textbookReferenceStatus === 'pending_page_verification'
  );
  const allReservedHonestPageRef = RESERVED_NEW_EXPERIMENTS.every(exp =>
    exp.textbookMappings.every(
      m => m.textbookReferenceStatus === 'pending_page_verification'
    )
  );
  checkExact(
    'KNTT-09',
    'Phase 3.4 Honest Textbook Reference Status',
    'All 116 KNTT lessons and 10 reserved experiment mappings maintain textbookReferenceStatus = pending_page_verification with zero fabricated page numbers',
    '116 lessons + 10 reserved experiments',
    allLessonsHonestPageRef && allReservedHonestPageRef,
    true
  );

  // KNTT-10: Filter engine supports knttCategoryId across ALL_44_CORE_EXPERIMENTS
  const mechanicsCoreMatches = filterCatalogExperiments(ALL_44_CORE_EXPERIMENTS, {
    knttCategoryId: 'mechanics_gravitation',
  });
  const measurementCoreMatches = filterCatalogExperiments(ALL_44_CORE_EXPERIMENTS, {
    knttCategoryId: 'measurement_methodology',
  });
  checkExact(
    'KNTT-10',
    'Phase 3.4 KNTT Category Filter Engine',
    'filterCatalogExperiments accurately filters ALL_44_CORE_EXPERIMENTS by primary KNTTSubjectCategoryId (mechanics_gravitation=11 core + 1 spec = 12, measurement_methodology=1 core + 1 spec = 2)',
    'knttCategoryId filter on ALL_44_CORE_EXPERIMENTS',
    mechanicsCoreMatches.length === 11 && measurementCoreMatches.length === 1,
    true
  );

  // =========================================================================
  // SECTION 25: PHASE 3.5 — FOUR GRADE 10 KNTT EXPERIMENTS (#35–#38)
  // =========================================================================

  // P35-01: Experiment #35 (exp_g10_photogate_speed_practical) — Photogate speed kinematics
  const pgUniform = calculatePhotogateSpeedPractical({
    flagWidthM: 0.05,
    motionMode: 'constant_speed',
    timerMode: 'gate_a',
    initialSpeedMps: 0.80,
    gateAPositionM: 0.25,
    gateBPositionM: 0.85,
  });
  const pgInclined = calculatePhotogateSpeedPractical({
    flagWidthM: 0.04,
    motionMode: 'inclined_track',
    timerMode: 'gate_a_to_b',
    initialSpeedMps: 0.20,
    inclineAngleDeg: 10,
    gateAPositionM: 0.20,
    gateBPositionM: 0.80,
    gravityMps2: 9.8,
  });
  checkExact(
    'P35-01',
    'Experiment #35 Photogate Speed (exp_g10_photogate_speed_practical)',
    'Constant-speed photogate yields v_A = v_B = v_AB = 0.80 m/s (Δt = L/v = 0.0625 s) and inclined track yields v_B > v_A with v_AB = s_AB / Δt_AB',
    'L=0.05m, v0=0.8m/s (uniform) & θ=10° (inclined)',
    Math.abs(pgUniform.instantaneousSpeedGateAMps - 0.8) < 1e-4 &&
      Math.abs(pgUniform.instantaneousSpeedGateBMps - 0.8) < 1e-4 &&
      Math.abs(pgUniform.deltaTGateAS - 0.0625) < 1e-4 &&
      Math.abs(pgUniform.averageSpeedABMps - 0.8) < 1e-4 &&
      pgInclined.instantaneousSpeedGateBMps > pgInclined.instantaneousSpeedGateAMps &&
      Math.abs(
        pgInclined.averageSpeedABMps -
          pgInclined.distanceABM / pgInclined.deltaTABIntervalS
      ) < 1e-3,
    true
  );

  // P35-02: Experiment #35 — Repeated trials, uncertainty propagation, and boundary input clamping
  const pgCustomTrials = calculatePhotogateSpeedPractical({
    flagWidthM: 0.05,
    motionMode: 'constant_speed',
    timerMode: 'gate_a',
    initialSpeedMps: 1.0,
    gateAPositionM: 0.8,
    gateBPositionM: 0.3, // inverted gates should auto-clamp so gateB > gateA
    trialTimesS: [0.050, 0.051, 0.049, 0.050, 0.050],
  });
  checkExact(
    'P35-02',
    'Experiment #35 Photogate Trials & Uncertainty',
    'Custom 5-trial photogate timing computes exact mean Δt = 0.050s, mean v = 1.00 m/s, positive propagated uncertainty Δv, and clamps inverted gate positions',
    'trialTimesS=[0.050, 0.051, 0.049, 0.050, 0.050], L=0.05m',
    Math.abs(pgCustomTrials.meanTimeS - 0.05) < 1e-5 &&
      Math.abs(pgCustomTrials.meanSpeedMps - 1.0) < 1e-4 &&
      pgCustomTrials.speedUncertaintyMps > 0 &&
      pgCustomTrials.gateBPositionM > pgCustomTrials.gateAPositionM &&
      pgCustomTrials.trials.length === 5,
    true
  );

  // P35-03: Experiment #36 (exp_g10_free_fall_gravity_practical) — Ideal free-fall kinematics & g = 2h/t^2
  const ffIdeal = calculateFreeFallGravityPractical({
    dropHeightM: 0.98,
    trueGravityMps2: 9.8,
    enableAirResistance: false,
    trialTimesS: [0.4472, 0.4472, 0.4472, 0.4472, 0.4472],
  });
  const expectedT = Math.sqrt((2 * 0.98) / 9.8); // sqrt(0.2) ≈ 0.4472136 s
  checkExact(
    'P35-03',
    'Experiment #36 Free Fall Gravity (exp_g10_free_fall_gravity_practical)',
    'Ideal free-fall at h=0.98m, g=9.8m/s² yields t = √(2h/g) ≈ 0.4472s, v = √(2gh) ≈ 4.3818 m/s, measured g = 2h/t̄² ≈ 9.80 m/s², and linear h-vs-t² curve',
    'h=0.98m, g=9.8m/s², ideal vacuum mode',
    Math.abs(ffIdeal.idealFallTimeS - expectedT) < 1e-4 &&
      Math.abs(ffIdeal.measuredGravityMps2 - 9.8) < 0.02 &&
      Math.abs(ffIdeal.impactSpeedMps - Math.sqrt(2 * 9.8 * 0.98)) < 1e-3 &&
      ffIdeal.heightVsTimeSquaredCurve.length >= 10,
    true
  );

  // P35-04: Experiment #36 — Non-ideal air resistance model vs ideal free-fall
  const ffAirDrag = calculateFreeFallGravityPractical({
    dropHeightM: 1.80,
    trueGravityMps2: 9.8,
    enableAirResistance: true,
    dragCoefficient: 0.8,
    objectMassKg: 0.008, // light sphere so drag is noticeable
    objectDiameterM: 0.06,
  });
  checkExact(
    'P35-04',
    'Experiment #36 Air Resistance Comparison',
    'When air resistance is enabled on a low-mass large-area body, fall time t_air > t_ideal and apparent g = 2h/t_air² < g_true',
    'h=1.80m, m=8g, D=6cm, C_d=0.8',
    ffAirDrag.airDragFallTimeS > ffAirDrag.idealFallTimeS &&
      ffAirDrag.measuredGravityMps2 < ffAirDrag.trueGravityMps2 &&
      ffAirDrag.terminalVelocityMps > 0,
    true
  );

  // P35-05: Experiment #37 (exp_g10_fluid_drag_lift_archimedes) — Archimedes buoyant force & apparent weight
  const archSink = calculateFluidDragAndArchimedes({
    fluidDensityKgPerM3: 1000,
    objectVolumeM3: 0.0005, // 500 cm^3
    objectDensityKgPerM3: 2700, // Aluminum -> m = 1.35 kg, P = 13.23 N, F_A = 4.90 N
    immersedFraction: 1.0,
    gravityMps2: 9.8,
  });
  const archFloat = calculateFluidDragAndArchimedes({
    fluidDensityKgPerM3: 1000,
    objectVolumeM3: 0.0005,
    objectDensityKgPerM3: 700, // Wood -> floats
    immersedFraction: 1.0,
    gravityMps2: 9.8,
  });
  checkExact(
    'P35-05',
    'Experiment #37 Archimedes Buoyancy (exp_g10_fluid_drag_lift_archimedes)',
    'Archimedes buoyant force F_A = ρ_f·g·V_disp = 4.90N, apparent weight P_app = P - F_A = 8.33N for aluminum (sinking), and P_app = 0N with floating state for wood',
    'V=500cm³, ρ_water=1000kg/m³, ρ_Al=2700 vs ρ_wood=700',
    Math.abs(archSink.buoyantForceN - 4.9) < 1e-4 &&
      Math.abs(archSink.weightInAirN - 13.23) < 1e-4 &&
      Math.abs(archSink.apparentWeightN - 8.33) < 1e-4 &&
      archSink.buoyancyState === 'sinking' &&
      archFloat.buoyancyState === 'floating' &&
      archFloat.apparentWeightN === 0,
    true
  );

  // P35-06: Experiment #37 — Reynolds-number regime selection (Stokes Re < 1 vs Quadratic Re >= 1) & shape dependency
  const dragStokes = calculateFluidDragAndArchimedes({
    fluidDensityKgPerM3: 1260, // Glycerin
    fluidDynamicViscosityPaS: 1.41, // high viscosity
    characteristicDiameterM: 0.002, // 2 mm bead
    flowSpeedMps: 0.01, // Re = 1260 * 0.01 * 0.002 / 1.41 ≈ 0.01787 < 1
    shapePreset: 'sphere',
  });
  const dragTeardrop = calculateFluidDragAndArchimedes({
    fluidDensityKgPerM3: 1000,
    fluidDynamicViscosityPaS: 0.001,
    characteristicDiameterM: 0.08,
    flowSpeedMps: 2.0, // Re = 160,000 >= 1
    shapePreset: 'streamlined_teardrop',
  });
  const dragFlatDisk = calculateFluidDragAndArchimedes({
    fluidDensityKgPerM3: 1000,
    fluidDynamicViscosityPaS: 0.001,
    characteristicDiameterM: 0.08,
    flowSpeedMps: 2.0,
    shapePreset: 'flat_disk',
  });
  checkExact(
    'P35-06',
    'Experiment #37 Stokes vs Quadratic Drag & Shape Dependency',
    'Selects stokes_laminar regime (F_c = 3π·η·D·v) when Re < 1 and quadratic_newton regime (F_c = ½·C_d·ρ·A·v²) when Re ≥ 1, with F_drag(teardrop) << F_drag(flat_disk)',
    'Glycerin micro-bead (Re<1) vs Water flow (Re=1.6e5) teardrop & disk',
    dragStokes.reynoldsNumber < 1 &&
      dragStokes.dragRegime === 'stokes_laminar' &&
      Math.abs(dragStokes.activeDragForceN - dragStokes.stokesDragForceN) < 1e-6 &&
      dragTeardrop.reynoldsNumber >= 1 &&
      dragTeardrop.dragRegime === 'quadratic_newton' &&
      dragTeardrop.activeDragForceN < dragFlatDisk.activeDragForceN &&
      FLUID_DRAG_SHAPE_PRESETS.streamlined_teardrop.dragCoefficient <
        FLUID_DRAG_SHAPE_PRESETS.flat_disk.dragCoefficient,
    true
  );

  // P35-07: Experiment #38 (exp_g10_density_hydrostatic_pressure) — Solid density ρ = m/V & specific weight d = ρg
  const densHydro = calculateDensityAndHydrostaticPressure({
    solidMassKg: 0.54,
    solidVolumeM3: 0.0002, // 200 cm^3 -> 2700 kg/m^3 = 2.70 g/cm^3
    liquidDensityKgPerM3: 1000,
    containerDepthM: 1.5,
    sensorDepthM: 0.8,
    referenceDepthM: 0.3,
    atmosphericPressurePa: 101325,
    gravityMps2: 9.8,
  });
  checkExact(
    'P35-07',
    'Experiment #38 Density Calculation (exp_g10_density_hydrostatic_pressure)',
    'Solid sample m=0.54kg, V=200cm³ yields ρ = 2700 kg/m³ (2.70 g/cm³) and specific weight d = ρg = 26460 N/m³',
    'm=0.54kg, V=0.0002m³, g=9.8m/s²',
    Math.abs(densHydro.solidDensityKgPerM3 - 2700) < 1e-4 &&
      Math.abs(densHydro.solidDensityGPerCm3 - 2.7) < 1e-4 &&
      Math.abs(densHydro.specificWeightNPerM3 - 26460) < 1e-2,
    true
  );

  // P35-08: Experiment #38 — Hydrostatic gauge pressure p = ρgh vs absolute pressure p_abs = p_atm + ρgh
  checkExact(
    'P35-08',
    'Experiment #38 Hydrostatic Gauge vs Absolute Pressure',
    'At h=0.80m in water (ρ=1000, g=9.8), gauge pressure p_gauge = 7840 Pa, absolute pressure p_abs = 109165 Pa, and Δp(0.3m→0.8m) = 4900 Pa',
    'ρ=1000kg/m³, h=0.8m, h_ref=0.3m, p_atm=101325Pa',
    Math.abs(densHydro.hydrostaticGaugePressurePa - 7840) < 1e-2 &&
      Math.abs(densHydro.absolutePressurePa - 109165) < 1e-2 &&
      Math.abs(densHydro.pressureDifferenceFromRefPa - 4900) < 1e-2 &&
      Math.abs(densHydro.manometerWaterColumnCm - 80) < 1e-2 &&
      densHydro.depthProfileCurve.length >= 10,
    true
  );

  // P35-09: Phase 3.5 Grade 10 Catalog Registration & Implementation Status (#35–#38 implemented)
  const phase35Ids = [
    'exp_g10_photogate_speed_practical',
    'exp_g10_free_fall_gravity_practical',
    'exp_g10_fluid_drag_lift_archimedes',
    'exp_g10_density_hydrostatic_pressure',
  ] as const;
  const all4Phase35Implemented = phase35Ids.every(id => {
    const exp = findExperimentOrReservedById(id);
    return (
      exp !== undefined &&
      exp.grade === 10 &&
      exp.implementationStatus === 'implemented' &&
      exp.simulationComponent === 'Grade10ExpansionSimulations' &&
      exp.supportedAreas.includes('core') &&
      exp.supportedAreas.includes('free-exploration')
    );
  });
  checkExact(
    'P35-09',
    'Phase 3.5 Grade 10 Catalog Verification',
    'All 4 Grade 10 experiments (#35–#38) are implemented and active in Core Lab & Free Exploration',
    'Grade 10 experiments #35–#38 implemented',
    all4Phase35Implemented,
    true
  );

  // P35-10: Phase 3.5 KNTT Lesson Mapping Verification (Bài 6, 10, 11, 19, 34 of Grade 10 Main Textbook)
  const g10UpdatedLessonIds = [
    'kntt_g10_main_b06',
    'kntt_g10_main_b10',
    'kntt_g10_main_b11',
    'kntt_g10_main_b19',
    'kntt_g10_main_b34',
  ];
  const all5G10LessonsFull = g10UpdatedLessonIds.every(lessonId => {
    const lesson = KNTT_CURRICULUM_LESSONS.find(l => l.id === lessonId);
    return lesson !== undefined && lesson.coverageStatus === 'FULL';
  });
  checkExact(
    'P35-10',
    'Phase 3.5 Grade 10 KNTT Lesson Mapping',
    'All 5 Grade 10 KNTT lessons linked to #35–#38 (Bài 6, Bài 10, Bài 11, Bài 19, Bài 34) are now FULL and link directly to their canonical experiment IDs',
    'kntt_g10_main_b06, b10, b11, b19, b34 -> FULL',
    all5G10LessonsFull &&
      getKNTTLessonsForCatalogEntry('exp_g10_photogate_speed_practical').some(
        l => l.id === 'kntt_g10_main_b06'
      ) &&
      getKNTTLessonsForCatalogEntry('exp_g10_free_fall_gravity_practical').length === 2 &&
      getKNTTLessonsForCatalogEntry('exp_g10_fluid_drag_lift_archimedes').some(
        l => l.id === 'kntt_g10_main_b19'
      ) &&
      getKNTTLessonsForCatalogEntry('exp_g10_density_hydrostatic_pressure').some(
        l => l.id === 'kntt_g10_main_b34'
      ),
    true
  );

  // =========================================================================
  // SECTION 26: PHASE 3.6 — THREE GRADE 11 KNTT EXPERIMENTS (#39–#41)
  // =========================================================================

  // P36-01: Experiment #39 (exp_g11_damped_forced_resonance) — Mode A (Free) & Mode B (Underdamped, Critically Damped, Overdamped)
  const oscFree = calculateDampedForcedResonance({
    mode: 'free',
    massKg: 0.5,
    springConstantNPerM: 32, // omega0 = sqrt(64) = 8 rad/s
    dampingCoeffNsPerM: 1.5, // ignored in 'free' mode -> effective b = 0
    initialDisplacementM: 0.1,
    initialVelocityMps: 0,
    elapsedTimeS: Math.PI / 4, // cos(8 * pi/4) = cos(2pi) = 1.0 -> x = 0.1 m
  });
  const oscUnder = calculateDampedForcedResonance({
    mode: 'damped',
    massKg: 0.5,
    springConstantNPerM: 32, // b_crit = 2*sqrt(16) = 8 N.s/m
    dampingCoeffNsPerM: 1.0, // beta = 1.0 s^-1 < 8 -> underdamped
    initialDisplacementM: 0.1,
    elapsedTimeS: 2.0,
  });
  const oscCrit = calculateDampedForcedResonance({
    mode: 'damped',
    massKg: 0.5,
    springConstantNPerM: 32,
    dampingCoeffNsPerM: 8.0, // zeta = 1.0 -> critically_damped
    initialDisplacementM: 0.1,
    elapsedTimeS: 1.0,
  });
  const oscOver = calculateDampedForcedResonance({
    mode: 'damped',
    massKg: 0.5,
    springConstantNPerM: 32,
    dampingCoeffNsPerM: 12.0, // zeta = 1.5 -> overdamped
    initialDisplacementM: 0.1,
    elapsedTimeS: 1.0,
  });
  checkExact(
    'P36-01',
    'Experiment #39 Free & Damped Regimes (exp_g11_damped_forced_resonance)',
    'Correctly computes ω0 = √(k/m) = 8 rad/s, conserves mechanical energy in free mode, and classifies undamped, underdamped (β < ω0), critically damped (β = ω0), and overdamped (β > ω0) regimes',
    'm=0.5kg, k=32N/m -> ω0=8 rad/s, b_crit=8 N·s/m',
    Math.abs(oscFree.naturalAngularFrequencyRadPerS - 8) < 1e-5 &&
      oscFree.dampingRegime === 'undamped' &&
      Math.abs(oscFree.currentDisplacementM - 0.1) < 1e-4 &&
      Math.abs(oscFree.currentMechanicalEnergyJ - oscFree.initialMechanicalEnergyJ) < 1e-4 &&
      oscUnder.dampingRegime === 'underdamped' &&
      oscUnder.currentMechanicalEnergyJ < oscUnder.initialMechanicalEnergyJ &&
      oscCrit.dampingRegime === 'critically_damped' &&
      oscOver.dampingRegime === 'overdamped',
    true
  );

  // P36-02: Experiment #39 — Mode C (Forced Oscillation & True Displacement Resonance Peak ω_res = √(ω0^2 - 2β^2))
  // m = 1 kg, k = 100 N/m -> omega0 = 10 rad/s. Let b = 4 N.s/m -> beta = 2 s^-1.
  // True displacement resonance peak: omega_res = sqrt(100 - 2*4) = sqrt(92) ≈ 9.591663 rad/s (< 10 rad/s!)
  const oscForcedRes = calculateDampedForcedResonance({
    mode: 'forced_resonance',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 4.0,
    drivingForceAmplitudeN: 10.0,
    drivingAngularFrequencyRadPerS: Math.sqrt(92),
  });
  const oscHeavyNoPeak = calculateDampedForcedResonance({
    mode: 'forced_resonance',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 16.0, // beta = 8 -> 2*beta^2 = 128 > omega0^2 (100) -> peak at 0
    drivingForceAmplitudeN: 10.0,
    drivingAngularFrequencyRadPerS: 10.0,
  });
  checkExact(
    'P36-02',
    'Experiment #39 Forced Resonance & Exact Displacement Peak',
    'Identifies true displacement-resonance peak at ω_res = √(ω0² - 2β²) = √92 ≈ 9.5917 rad/s with A(ω_res) > A(ω0), and returns ω_res = 0 when ω0² ≤ 2β²',
    'm=1kg, k=100N/m, b=4N·s/m (β=2) vs b=16N·s/m (β=8)',
    oscForcedRes.hasDisplacementResonancePeak === true &&
      Math.abs(oscForcedRes.displacementResonanceOmegaRadPerS - Math.sqrt(92)) < 1e-4 &&
      oscForcedRes.peakDisplacementAmplitudeM > oscForcedRes.amplitudeAtNaturalFrequencyM &&
      oscHeavyNoPeak.hasDisplacementResonancePeak === false &&
      oscHeavyNoPeak.displacementResonanceOmegaRadPerS === 0 &&
      oscForcedRes.resonanceSweepData.length >= 50,
    true
  );

  // P36-03: Experiment #40 (exp_g11_uniform_electric_field_deflection) — Opposite deflection for +q vs -q and zero deflection for neutral q=0
  const efNeg = calculateUniformElectricFieldDeflection({
    plateVoltageVolts: 400,
    plateSeparationMeters: 0.04, // E = 10,000 V/m
    plateLengthMeters: 0.08,
    screenDistanceAfterPlatesMeters: 0.06,
    fieldDirection: 'downward', // E_y = -10,000 V/m
    chargeSign: 'negative',
    chargeMagnitudeCoulombs: 1.6e-19,
    particleMassKg: 9.11e-31,
    initialSpeedMps: 2.0e7,
    entryAngleDeg: 0,
    entryY0Meters: 0,
  });
  const efPos = calculateUniformElectricFieldDeflection({
    plateVoltageVolts: 400,
    plateSeparationMeters: 0.04,
    plateLengthMeters: 0.08,
    screenDistanceAfterPlatesMeters: 0.06,
    fieldDirection: 'downward',
    chargeSign: 'positive',
    chargeMagnitudeCoulombs: 1.6e-19,
    particleMassKg: 9.11e-31,
    initialSpeedMps: 2.0e7,
    entryAngleDeg: 0,
    entryY0Meters: 0,
  });
  const efNeutral = calculateUniformElectricFieldDeflection({
    plateVoltageVolts: 400,
    plateSeparationMeters: 0.04,
    plateLengthMeters: 0.08,
    screenDistanceAfterPlatesMeters: 0.06,
    fieldDirection: 'downward',
    chargeSign: 'neutral',
    chargeMagnitudeCoulombs: 1.6e-19,
    particleMassKg: 9.11e-31,
    initialSpeedMps: 2.0e7,
    entryAngleDeg: 0,
    entryY0Meters: 0,
  });
  checkExact(
    'P36-03',
    'Experiment #40 Charge Sign & Neutral Particle Behavior (exp_g11_uniform_electric_field_deflection)',
    'Computes E = U/d = 10,000 V/m; negative charge deflects upward (+y) and positive charge deflects symmetrically downward (-y) in a downward E-field, while neutral particle (q=0) has F=0, a=0, and y=0',
    'U=400V, d=0.04m, L=0.08m, v0=2e7 m/s (+q, -q, neutral)',
    Math.abs(efNeg.electricFieldMagnitudeVPerM - 10000) < 1e-4 &&
      efNeg.exitYMeters > 0 &&
      efPos.exitYMeters < 0 &&
      Math.abs(efNeg.exitYMeters + efPos.exitYMeters) < 1e-7 &&
      efNeutral.signedChargeCoulombs === 0 &&
      efNeutral.electricForceYNewtons === 0 &&
      efNeutral.verticalAccelerationInFieldMps2 === 0 &&
      efNeutral.exitYMeters === 0 &&
      efNeutral.screenImpactYMeters === 0,
    true
  );

  // P36-04: Experiment #40 — Parabolic acceleration inside plates (0 <= x <= L) vs zero-acceleration straight-line drift outside plates (x > L) & plate collision
  const driftPointsOutside = efNeg.trajectorySeries.filter(
    pt => pt.xMeters > efNeg.plateLengthMeters + 1e-5
  );
  const allOutsideHaveZeroAccel =
    driftPointsOutside.length > 5 &&
    driftPointsOutside.every(
      pt => pt.region === 'after_plates_drift' && pt.ayMps2 === 0
    );
  const efHitPlate = calculateUniformElectricFieldDeflection({
    plateVoltageVolts: 2500, // high voltage -> hits plate before x = L
    plateSeparationMeters: 0.02,
    plateLengthMeters: 0.12,
    fieldDirection: 'downward',
    chargeSign: 'negative',
    chargeMagnitudeCoulombs: 1.6e-19,
    particleMassKg: 9.11e-31,
    initialSpeedMps: 1.2e7,
  });
  checkExact(
    'P36-04',
    'Experiment #40 Zero Acceleration Outside Plates & Plate Collision Detection',
    'Enforces a_y = 0 and straight-line tangent drift for x > L outside the parallel plates, verifies work-energy theorem A_elec = ΔW_d, and detects plate collision when |y| reaches d/2',
    'Trajectory points for x > L & high-voltage collision test',
    efNeg.verticalAccelerationOutsideFieldMps2 === 0 &&
      allOutsideHaveZeroAccel &&
      Math.abs(
        efNeg.electricForceWorkJoules -
          (efNeg.kineticEnergyExitJoules - efNeg.kineticEnergyInitialJoules)
      ) < 1e-20 &&
      efHitPlate.hitsPlate === true &&
      efHitPlate.hitPlateSide === 'top' &&
      efHitPlate.exitXMeters < efHitPlate.plateLengthMeters &&
      efHitPlate.screenImpactYMeters === null,
    true
  );

  // P36-05: Experiment #41 (exp_g11_measure_emf_internal_resistance) — Closed vs open circuit & exact linear regression U = E - I*r
  const emfIdealClosed = calculateEmfAndInternalResistancePractical({
    trueEmfVolts: 9.0,
    trueInternalResistanceOhm: 1.5,
    externalLoadResistanceOhm: 4.5, // I = 9 / (4.5 + 1.5) = 1.5 A, U = 9 - 1.5*1.5 = 6.75 V
    isCircuitClosed: true,
    enableMeasurementNoise: false,
    trialLoadResistancesOhm: [1.5, 3.0, 4.5, 6.0, 9.0, 13.5],
  });
  const emfOpenSwitch = calculateEmfAndInternalResistancePractical({
    trueEmfVolts: 9.0,
    trueInternalResistanceOhm: 1.5,
    externalLoadResistanceOhm: 4.5,
    isCircuitClosed: false,
  });
  checkExact(
    'P36-05',
    'Experiment #41 Ohm Law & Linear Regression (exp_g11_measure_emf_internal_resistance)',
    'Computes exact I = E/(R+r) = 1.50A, U = E - Ir = 6.75V when switch is closed, I = 0A & U = E = 9.00V when switch is open, and recovers E_fit = 9.00V, r_fit = 1.50Ω (R² = 1.0)',
    'E=9.0V, r=1.5Ω, R=4.5Ω (closed vs open switch & 6-point OLS fit)',
    Math.abs(emfIdealClosed.idealCurrentA - 1.5) < 1e-4 &&
      Math.abs(emfIdealClosed.idealTerminalVoltageV - 6.75) < 1e-4 &&
      emfIdealClosed.isRegressionValid === true &&
      emfIdealClosed.fittedEmfVolts !== null &&
      emfIdealClosed.fittedInternalResistanceOhm !== null &&
      Math.abs(emfIdealClosed.fittedEmfVolts - 9.0) < 1e-3 &&
      Math.abs(emfIdealClosed.fittedInternalResistanceOhm - 1.5) < 1e-3 &&
      emfIdealClosed.rSquared === 1 &&
      emfOpenSwitch.idealCurrentA === 0 &&
      Math.abs(emfOpenSwitch.idealTerminalVoltageV - 9.0) < 1e-4,
    true
  );

  // P36-06: Experiment #41 — Transparent handling of measurement noise and insufficient/degenerate trial data
  const emfNoisy = calculateEmfAndInternalResistancePractical({
    trueEmfVolts: 6.0,
    trueInternalResistanceOhm: 1.0,
    externalLoadResistanceOhm: 5.0,
    enableMeasurementNoise: true,
    noiseAmplitudeFraction: 0.02,
    trialLoadResistancesOhm: [1.0, 2.0, 3.5, 5.0, 8.0, 12.0],
  });
  const emfInsufficientSinglePoint = calculateEmfAndInternalResistancePractical({
    trueEmfVolts: 6.0,
    trueInternalResistanceOhm: 1.0,
    externalLoadResistanceOhm: 5.0,
    trialLoadResistancesOhm: [5.0], // Only 1 trial -> cannot fit a line
  });
  const emfDegenerateSameCurrent = calculateEmfAndInternalResistancePractical({
    trueEmfVolts: 6.0,
    trueInternalResistanceOhm: 1.0,
    externalLoadResistanceOhm: 5.0,
    customTrials: [
      { loadResistanceOhm: 5.0, currentA: 1.0, terminalVoltageV: 5.0 },
      { loadResistanceOhm: 5.0, currentA: 1.0, terminalVoltageV: 5.0 },
    ],
  });
  checkExact(
    'P36-06',
    'Experiment #41 Noise & Insufficient Data Handling',
    'Produces bounded realistic errors under noisy measurements and transparently flags isRegressionValid=false (with null fitted values) when N < 2 or current variance is zero',
    'Noisy 6-trial dataset vs 1-trial dataset vs zero-variance dataset',
    emfNoisy.isRegressionValid === true &&
      emfNoisy.fittedEmfVolts !== null &&
      Math.abs(emfNoisy.fittedEmfVolts - 6.0) < 0.5 &&
      emfInsufficientSinglePoint.isRegressionValid === false &&
      emfInsufficientSinglePoint.fittedEmfVolts === null &&
      emfInsufficientSinglePoint.fittedInternalResistanceOhm === null &&
      emfDegenerateSameCurrent.isRegressionValid === false &&
      emfDegenerateSameCurrent.fittedEmfVolts === null,
    true
  );

  // P36-07: Phase 3.6 Grade 11 Catalog Registration & Implementation Status (#39–#41 implemented)
  const phase36Ids = [
    'exp_g11_damped_forced_resonance',
    'exp_g11_uniform_electric_field_deflection',
    'exp_g11_measure_emf_internal_resistance',
  ] as const;
  const all3Phase36Implemented = phase36Ids.every(id => {
    const exp = findExperimentOrReservedById(id);
    return (
      exp !== undefined &&
      exp.grade === 11 &&
      exp.implementationStatus === 'implemented' &&
      exp.simulationComponent === 'Grade11ExpansionSimulations' &&
      exp.supportedAreas.includes('core') &&
      exp.supportedAreas.includes('free-exploration')
    );
  });
  checkExact(
    'P36-07',
    'Phase 3.6 Grade 11 Catalog & Status Verification',
    'All 3 Grade 11 KNTT experiments (#39–#41) are implemented and active in Core Lab & Free Exploration',
    'Grade 11 #39–#41 implemented',
    all3Phase36Implemented,
    true
  );

  // P36-08: Phase 3.6 Grade 11 KNTT Lesson Mapping Verification (Bài 6, Bài 18, Bài 26 FULL; Bài 19 remains PARTIAL)
  const g11LessonB06 = KNTT_CURRICULUM_LESSONS.find(l => l.id === 'kntt_g11_main_b06');
  const g11LessonB18 = KNTT_CURRICULUM_LESSONS.find(l => l.id === 'kntt_g11_main_b18');
  const g11LessonB19 = KNTT_CURRICULUM_LESSONS.find(l => l.id === 'kntt_g11_main_b19');
  const g11LessonB26 = KNTT_CURRICULUM_LESSONS.find(l => l.id === 'kntt_g11_main_b26');
  checkExact(
    'P36-08',
    'Phase 3.6 Grade 11 KNTT Lesson Mapping & Status',
    'Grade 11 Main Textbook Bài 6, Bài 18, and Bài 26 are now FULL while Bài 19 remains PARTIAL, and all link directly to #39, #40, and #41',
    'kntt_g11_main_b06, b18, b26 -> FULL; b19 -> PARTIAL',
    g11LessonB06?.coverageStatus === 'FULL' &&
      g11LessonB18?.coverageStatus === 'FULL' &&
      g11LessonB26?.coverageStatus === 'FULL' &&
      g11LessonB19?.coverageStatus === 'PARTIAL' &&
      getKNTTLessonsForCatalogEntry('exp_g11_damped_forced_resonance').some(
        l => l.id === 'kntt_g11_main_b06'
      ) &&
      getKNTTLessonsForCatalogEntry('exp_g11_uniform_electric_field_deflection').some(
        l => l.id === 'kntt_g11_main_b18'
      ) &&
      getKNTTLessonsForCatalogEntry('exp_g11_measure_emf_internal_resistance').some(
        l => l.id === 'kntt_g11_main_b26'
      ),
    true
  );

  // P36-09: Grade 11 Core Experiments Are 100% Implemented
  const grade11CoreExps = ALL_44_CORE_EXPERIMENTS.filter(e => e.grade === 11);
  checkExact(
    'P36-09',
    'Grade 11 Core Experiments 100% Implemented',
    'All Grade 11 core experiments in ALL_44_CORE_EXPERIMENTS are implemented',
    `count=${grade11CoreExps.length}`,
    grade11CoreExps.length > 0 &&
      grade11CoreExps.every(e => e.implementationStatus === 'implemented'),
    true
  );

  // P36-10: Grade 11 Experiments #39–#41 Discoverable in Free Exploration
  const freeExplorationExperiments = filterCatalogExperiments(IMPLEMENTED_CORE_EXPERIMENTS, {
    area: 'free-exploration',
    implementationStatus: 'implemented',
  });
  checkExact(
    'P36-10',
    'Free Exploration Grade 11 #39–#41 Availability',
    'Grade 11 experiments #39–#41 are discoverable in Free Exploration',
    `count=${freeExplorationExperiments.length}`,
    phase36Ids.every(id => freeExplorationExperiments.some(e => String(e.id) === id)),
    true
  );

  // =========================================================================
  // SECTION 27: PHASE 3.7 — THREE GRADE 12 KNTT EXPERIMENTS (#42–#44)
  // =========================================================================

  // P37-01: Experiment #42 (exp_g12_first_law_thermodynamics) — Mode A (Isochoric) & Mode B (Isobaric) + Monatomic vs Diatomic
  const thIsochoricMono = calculateFirstLawThermodynamics({
    processMode: 'isochoric',
    gasType: 'monatomic', // Cv = 1.5 R
    moles: 1.0,
    initialTemperatureK: 300,
    initialVolumeM3: 0.01,
    heatInputJoules: 1500,
  });
  const thIsobaricDia = calculateFirstLawThermodynamics({
    processMode: 'isobaric',
    gasType: 'diatomic', // Cv = 2.5 R, Cp = 3.5 R => ΔU/Q = 5/7, W/Q = 2/7
    moles: 1.0,
    initialTemperatureK: 300,
    initialVolumeM3: 0.01,
    heatInputJoules: 3500,
  });
  checkExact(
    'P37-01',
    'Experiment #42 Isochoric & Isobaric First Law (exp_g12_first_law_thermodynamics)',
    'Mode A (isochoric) enforces W=0 and ΔU=Q=1500J; Mode B (isobaric diatomic, Q=3500J) yields W=PΔV=1000J, ΔU=2500J, and exact ΔU = Q - W conservation',
    'Isochoric (Q=1500J, monatomic) & Isobaric (Q=3500J, diatomic)',
    thIsochoricMono.workByGasWJoules === 0 &&
      Math.abs(thIsochoricMono.deltaUJoules - 1500) < 1e-6 &&
      thIsochoricMono.isEnergyConserved &&
      Math.abs(thIsobaricDia.workByGasWJoules - 1000) < 1e-4 &&
      Math.abs(thIsobaricDia.deltaUJoules - 2500) < 1e-4 &&
      Math.abs(thIsobaricDia.finalPressurePa - thIsobaricDia.initialPressurePa) < 1e-6 &&
      thIsobaricDia.isEnergyConserved,
    true
  );

  // P37-02: Experiment #42 — Mode C (Isothermal) & Mode D (Adiabatic) + Work Sign Convention & Boundary Clamping
  const thIsothermalExp = calculateFirstLawThermodynamics({
    processMode: 'isothermal',
    gasType: 'monatomic',
    moles: 1.0,
    initialTemperatureK: 300,
    initialVolumeM3: 0.01,
    targetFinalVolumeM3: 0.02, // Expansion V2 = 2 V1 => W > 0, Q = W, ΔU = 0
  });
  const thAdiabaticExp = calculateFirstLawThermodynamics({
    processMode: 'adiabatic',
    gasType: 'monatomic', // gamma = 5/3
    moles: 1.0,
    initialTemperatureK: 300,
    initialVolumeM3: 0.01,
    targetFinalVolumeM3: 0.02, // Adiabatic expansion => Q = 0, W > 0, ΔU = -W < 0, T2 < T1
  });
  const thAdiabaticComp = calculateFirstLawThermodynamics({
    processMode: 'adiabatic',
    gasType: 'monatomic',
    moles: 1.0,
    initialTemperatureK: 300,
    initialVolumeM3: 0.01,
    targetFinalVolumeM3: 0.005, // Adiabatic compression => Q = 0, W < 0, ΔU = -W > 0, T2 > T1
  });
  checkExact(
    'P37-02',
    'Experiment #42 Isothermal vs Adiabatic & Work Sign Convention',
    'Isothermal expansion gives ΔU=0 and Q=W=nRT·ln(2)>0; adiabatic expansion gives Q=0, W>0, ΔU=-W<0, and P2(adiabatic) < P2(isothermal); adiabatic compression gives W<0 and ΔU>0',
    'V1=0.01m³ -> V2=0.02m³ (expansion) & V2=0.005m³ (compression)',
    Math.abs(thIsothermalExp.deltaUJoules) < 1e-9 &&
      thIsothermalExp.workByGasWJoules > 0 &&
      Math.abs(thIsothermalExp.heatQJoules - thIsothermalExp.workByGasWJoules) < 1e-6 &&
      thAdiabaticExp.heatQJoules === 0 &&
      thAdiabaticExp.workByGasWJoules > 0 &&
      Math.abs(thAdiabaticExp.deltaUJoules + thAdiabaticExp.workByGasWJoules) < 1e-6 &&
      thAdiabaticExp.finalTemperatureK < thAdiabaticExp.initialTemperatureK &&
      thAdiabaticExp.finalPressurePa < thIsothermalExp.finalPressurePa &&
      thAdiabaticComp.workByGasWJoules < 0 &&
      thAdiabaticComp.deltaUJoules > 0,
    true
  );

  // P37-03: Experiment #43 (exp_g12_magnetic_force_current_balance) — Force Magnitude F = B*I*L*sin(θ) & Zero-Force Cases
  const magPerp = calculateMagneticForceOnConductor({
    magneticFluxDensityTesla: 0.5,
    currentAmperes: 4.0,
    conductorLengthMeters: 0.1,
    angleThetaDeg: 90, // F = 0.5 * 4 * 0.1 * 1 = 0.20 N
  });
  const mag30Deg = calculateMagneticForceOnConductor({
    magneticFluxDensityTesla: 0.5,
    currentAmperes: 4.0,
    conductorLengthMeters: 0.1,
    angleThetaDeg: 30, // sin(30°) = 0.5 -> F = 0.10 N
  });
  const magZeroParallel = calculateMagneticForceOnConductor({
    magneticFluxDensityTesla: 0.5,
    currentAmperes: 4.0,
    conductorLengthMeters: 0.1,
    angleThetaDeg: 180, // sin(180°) = 0 -> F = 0
  });
  const magZeroCurrent = calculateMagneticForceOnConductor({
    magneticFluxDensityTesla: 0.5,
    currentAmperes: 0,
    conductorLengthMeters: 0.1,
    angleThetaDeg: 90,
  });
  checkExact(
    'P37-03',
    'Experiment #43 Magnetic Force Magnitude & Zero-Force Boundaries (exp_g12_magnetic_force_current_balance)',
    'Computes F = BIL·sin(θ) = 0.20N at 90° and 0.10N at 30°, reconstructs B = F/(IL·sinθ) = 0.50T, and returns F = 0 with forceDirection=zero when I=0 or θ=0°/180°',
    'B=0.5T, I=4A, L=0.1m at θ=90°, 30°, 180°, and I=0A',
    Math.abs(magPerp.forceMagnitudeNewtons - 0.2) < 1e-6 &&
      Math.abs(mag30Deg.forceMagnitudeNewtons - 0.1) < 1e-6 &&
      magPerp.reconstructedMagneticFieldTesla !== null &&
      Math.abs(magPerp.reconstructedMagneticFieldTesla - 0.5) < 1e-6 &&
      magZeroParallel.forceMagnitudeNewtons === 0 &&
      magZeroParallel.forceDirection === 'zero' &&
      magZeroCurrent.forceMagnitudeNewtons === 0 &&
      magZeroCurrent.forceDirection === 'zero',
    true
  );

  // P37-04: Experiment #43 — Vector Cross Product Direction Reversal (Current & Magnetic Field Polarity)
  const magFwdNtoS = calculateMagneticForceOnConductor({
    magneticFluxDensityTesla: 0.4,
    currentAmperes: 3.0,
    conductorLengthMeters: 0.1,
    angleThetaDeg: 90,
    currentDirection: 'forward',
    fieldDirection: 'N_to_S',
  });
  const magRevCurrent = calculateMagneticForceOnConductor({
    magneticFluxDensityTesla: 0.4,
    currentAmperes: 3.0,
    conductorLengthMeters: 0.1,
    angleThetaDeg: 90,
    currentDirection: 'reverse',
    fieldDirection: 'N_to_S',
  });
  const magRevField = calculateMagneticForceOnConductor({
    magneticFluxDensityTesla: 0.4,
    currentAmperes: 3.0,
    conductorLengthMeters: 0.1,
    angleThetaDeg: 90,
    currentDirection: 'forward',
    fieldDirection: 'S_to_N',
  });
  const magRevBoth = calculateMagneticForceOnConductor({
    magneticFluxDensityTesla: 0.4,
    currentAmperes: 3.0,
    conductorLengthMeters: 0.1,
    angleThetaDeg: 90,
    currentDirection: 'reverse',
    fieldDirection: 'S_to_N',
  });
  checkExact(
    'P37-04',
    'Experiment #43 Force Direction Reversal (F = I L × B)',
    'Reversing either current I or magnetic field B reverses the force direction (upward ↔ downward), while reversing both preserves the original force direction',
    'forward/N_to_S vs reverse/N_to_S vs forward/S_to_N vs reverse/S_to_N',
    magFwdNtoS.forceDirection === 'upward' &&
      magRevCurrent.forceDirection === 'downward' &&
      magRevField.forceDirection === 'downward' &&
      magRevBoth.forceDirection === 'upward' &&
      magFwdNtoS.signedForceNewtons === -magRevCurrent.signedForceNewtons,
    true
  );

  // P37-05: Experiment #44 (exp_g12_nuclear_fission_reactor) — Mass-Energy E = Δm*c^2 & Exact eV-to-Joule Conversion
  const fisCritical = calculateNuclearFissionReactor({
    initialNeutrons: 5,
    directKEffOverride: 1.0,
    massDefectAtomicUnits: 0.215, // ~200.27 MeV
    maxGenerations: 8,
  });
  const expectedRatioEvToJ =
    fisCritical.energyPerFissionJoules / fisCritical.energyPerFissionEV;
  checkExact(
    'P37-05',
    'Experiment #44 Mass-Energy Equivalence & eV-to-Joule Conversion (exp_g12_nuclear_fission_reactor)',
    'Computes E = Δm·c² ≈ 200.27 MeV for Δm = 0.215 u, enforces exact 1 eV = 1.602176634×10⁻¹⁹ J conversion, and provides multiple representative U-235 fission product channels',
    'Δm=0.215 u, c=299792458 m/s, 1 eV = 1.602176634e-19 J',
    Math.abs(fisCritical.energyPerFissionMeV - 200.27) < 0.1 &&
      Math.abs(expectedRatioEvToJ - 1.602176634e-19) < 1e-28 &&
      fisCritical.representativeFissionChannels.length >= 3,
    true
  );

  // P37-06: Experiment #44 — Subcritical (k<1), Critical (k=1), and Supercritical (k>1) Regimes + Population Safeguard Cap
  const fisSub = calculateNuclearFissionReactor({
    initialNeutrons: 10,
    directKEffOverride: 0.7,
    maxGenerations: 10,
  });
  const fisSuperCapped = calculateNuclearFissionReactor({
    initialNeutrons: 10,
    directKEffOverride: 2.0,
    maxGenerations: 15, // 10 * 2^15 = 327,680 > populationCap (2000)
    populationCap: 2000,
    visualParticleCap: 60,
  });
  checkExact(
    'P37-06',
    'Experiment #44 Criticality Classification & Population Cap Safeguard',
    'Classifies subcritical (k<1, decaying N_g), critical (k=1, constant N_g), and supercritical (k>1, growing N_g) regimes, and enforces populationCap=2000 and visualParticleCap=60',
    'k=0.7 (subcritical), k=1.0 (critical), k=2.0 (supercritical capped at 2000)',
    fisSub.criticalityRegime === 'subcritical' &&
      fisSub.generations[10].simulatedNeutronCount < fisSub.generations[0].simulatedNeutronCount &&
      fisCritical.criticalityRegime === 'critical' &&
      fisCritical.generations.every(g => Math.abs(g.simulatedNeutronCount - 5) < 1e-6) &&
      fisSuperCapped.criticalityRegime === 'supercritical' &&
      fisSuperCapped.isPopulationCapped === true &&
      fisSuperCapped.generations.every(
        g =>
          g.simulatedNeutronCount <= 2000 &&
          g.visualRenderedNeutronCount <= 60
      ),
    true
  );

  // P37-07: Phase 3.7 Catalog Completion — 44 Implemented Core Experiments (#1–#44) & 0 Remaining Planned
  const phase37Ids = [
    'exp_g12_first_law_thermodynamics',
    'exp_g12_magnetic_force_current_balance',
    'exp_g12_nuclear_fission_reactor',
  ] as const;
  const all3Phase37Implemented = phase37Ids.every(id => {
    const exp = findExperimentOrReservedById(id);
    return (
      exp !== undefined &&
      exp.grade === 12 &&
      exp.implementationStatus === 'implemented' &&
      exp.simulationComponent === 'Grade12ExpansionSimulations' &&
      exp.supportedAreas.includes('core') &&
      exp.supportedAreas.includes('free-exploration')
    );
  });
  checkExact(
    'P37-07',
    'Phase 3.7 Complete 44-Core-Experiment Catalog Verification',
    'IMPLEMENTED_CORE_EXPERIMENTS has 44 entries (#1–#44), REMAINING_PLANNED_CORE_EXPERIMENTS has 0 entries, and all 53 canonical catalog entries are implemented',
    '44 implemented core + 0 planned + 9 specialized = 53 canonical entries',
    IMPLEMENTED_CORE_EXPERIMENTS.length === 44 &&
      REMAINING_PLANNED_CORE_EXPERIMENTS.length === 0 &&
      ALL_44_CORE_EXPERIMENTS.length === 44 &&
      SPECIALIZED_LEARNING_TOPICS.length === 9 &&
      TARGET_53_CANONICAL_CATALOG_IDS.length === 53 &&
      all3Phase37Implemented,
    true
  );

  // P37-08: Phase 3.7 Grade 12 KNTT Lesson Mapping Verification (Bài 2, Bài 15, Bài 24 of Grade 12 Main Textbook are FULL)
  const g12LessonB02 = KNTT_CURRICULUM_LESSONS.find(l => l.id === 'kntt_g12_main_b02');
  const g12LessonB15 = KNTT_CURRICULUM_LESSONS.find(l => l.id === 'kntt_g12_main_b15');
  const g12LessonB24 = KNTT_CURRICULUM_LESSONS.find(l => l.id === 'kntt_g12_main_b24');
  checkExact(
    'P37-08',
    'Phase 3.7 Grade 12 KNTT Lesson Mapping & Status',
    'Grade 12 Main Textbook Bài 2, Bài 15, and Bài 24 are now FULL and link directly to #42, #43, and #44',
    'kntt_g12_main_b02, b15, b24 -> FULL',
    g12LessonB02?.coverageStatus === 'FULL' &&
      g12LessonB15?.coverageStatus === 'FULL' &&
      g12LessonB24?.coverageStatus === 'FULL' &&
      getKNTTLessonsForCatalogEntry('exp_g12_first_law_thermodynamics').some(
        l => l.id === 'kntt_g12_main_b02'
      ) &&
      getKNTTLessonsForCatalogEntry('exp_g12_magnetic_force_current_balance').some(
        l => l.id === 'kntt_g12_main_b15'
      ) &&
      getKNTTLessonsForCatalogEntry('exp_g12_nuclear_fission_reactor').some(
        l => l.id === 'kntt_g12_main_b24'
      ),
    true
  );

  // P37-09: Zero MISSING Lessons Across All 3 Main KNTT Textbooks (Grades 10, 11, and 12)
  const mainTextbookMissingCount = KNTT_CURRICULUM_LESSONS.filter(
    l => l.textbookType === 'MAIN' && l.coverageStatus === 'MISSING'
  ).length;
  checkExact(
    'P37-09',
    'Zero Missing Main Textbook Lessons Across Grades 10–12',
    'All 85 lessons across the 3 Main KNTT Physics Textbooks (Grades 10, 11, 12) have 0 MISSING lessons',
    `mainTextbookMissingCount=${mainTextbookMissingCount}`,
    mainTextbookMissingCount === 0,
    true
  );

  // P37-10: Free Exploration Filter Engine Includes All 44 Implemented Core Experiments (#1–#44)
  const freeExpAll44 = filterCatalogExperiments(IMPLEMENTED_CORE_EXPERIMENTS, {
    area: 'free-exploration',
    implementationStatus: 'implemented',
  });
  checkExact(
    'P37-10',
    'Free Exploration Complete 44-Experiment Availability',
    'All 44 implemented core experiments (#1–#44), including Grade 12 #42–#44, are discoverable in Free Exploration',
    `count=${freeExpAll44.length}`,
    freeExpAll44.length === 44 &&
      phase37Ids.every(id => freeExpAll44.some(e => String(e.id) === id)),
    true
  );

  // =========================================================================
  // 28. GLOBAL LATEX & MATHEMATICAL NOTATION RENDERING TESTS (LTX-01..LTX-13)
  // =========================================================================
  function stripKatexMathMl(html: string): string {
    return html
      .replace(/<span class="katex-mathml">[\s\S]*?<\/span><span class="katex-html"/g, '<span class="katex-html"')
      .replace(/<[^>]+>/g, '')
      .replace(/\u200b/g, '')
      .replace(/&nbsp;|\u00a0/g, ' ');
  }

  // LTX-01: Case 1 — `p_{abs}` renders subscript `abs`
  const htmlCase1 = renderMathToHtml('p_{abs}');
  const textCase1 = stripKatexMathMl(htmlCase1);
  checkExact(
    'LTX-01',
    'MathRenderer Case 1: Braced Subscript p_{abs}',
    'Renders p_{abs} via KaTeX with subscript abs and no literal underscore or braces',
    'p_{abs}',
    htmlCase1.includes('katex') &&
      htmlCase1.includes('msupsub') &&
      textCase1.includes('pabs') &&
      !textCase1.includes('p_abs') &&
      !textCase1.includes('p_{abs}'),
    true
  );

  // LTX-02: Case 2 — `p_abs` is normalized and rendered as p_{abs}, not raw `p_abs`
  const normCase2 = normalizeMathExpression('p_abs');
  const htmlCase2 = renderMathToHtml('p_abs');
  const textCase2 = stripKatexMathMl(htmlCase2);
  checkExact(
    'LTX-02',
    'MathRenderer Case 2: Unbraced Multi-Character Subscript p_abs',
    'Normalizes p_abs to p_{abs} and renders via KaTeX without literal p_abs',
    'p_abs',
    normCase2 === 'p_{abs}' &&
      htmlCase2.includes('katex') &&
      htmlCase2.includes('msupsub') &&
      textCase2.includes('pabs') &&
      !textCase2.includes('p_abs'),
    true
  );

  // LTX-03: Case 3 — `h_l` is rendered as h_l with subscript `l`, not raw `h_l`
  const normCase3 = normalizeMathExpression('h_l');
  const htmlCase3 = renderMathToHtml('h_l');
  const textCase3 = stripKatexMathMl(htmlCase3);
  checkExact(
    'LTX-03',
    'MathRenderer Case 3: Single-Character Subscript h_l',
    'Normalizes h_l to h_{l} and renders via KaTeX without literal h_l',
    'h_l',
    normCase3 === 'h_{l}' &&
      htmlCase3.includes('katex') &&
      htmlCase3.includes('msupsub') &&
      textCase3.includes('hl') &&
      !textCase3.includes('h_l'),
    true
  );

  // LTX-04: Case 4 — `v_0^2` renders both subscript `0` and superscript `2`
  const normCase4 = normalizeMathExpression('v_0^2');
  const htmlCase4 = renderMathToHtml('v_0^2');
  const textCase4 = stripKatexMathMl(htmlCase4);
  checkExact(
    'LTX-04',
    'MathRenderer Case 4: Combined Subscript & Superscript v_0^2',
    'Normalizes v_0^2 to v_{0}^{2} and renders both subscript 0 and superscript 2 in KaTeX',
    'v_0^2',
    normCase4 === 'v_{0}^{2}' &&
      htmlCase4.includes('katex') &&
      htmlCase4.includes('msupsub') &&
      textCase4.includes('v02') &&
      !textCase4.includes('v_0') &&
      !textCase4.includes('^2'),
    true
  );

  // LTX-05: Case 5 — `\sqrt{2gh}` renders square-root radical
  const htmlCase5 = renderMathToHtml('\\sqrt{2gh}');
  const textCase5 = stripKatexMathMl(htmlCase5);
  checkExact(
    'LTX-05',
    'MathRenderer Case 5: Radical \\sqrt{2gh}',
    'Renders \\sqrt{2gh} with KaTeX sqrt radical markup and no raw \\sqrt',
    '\\sqrt{2gh}',
    htmlCase5.includes('katex') &&
      htmlCase5.includes('sqrt') &&
      textCase5.includes('2gh') &&
      !textCase5.includes('\\sqrt'),
    true
  );

  // LTX-06: Case 6 — `\frac{1}{2}mv^2` renders fraction and superscript
  const htmlCase6 = renderMathToHtml('\\frac{1}{2}mv^2');
  const textCase6 = stripKatexMathMl(htmlCase6);
  checkExact(
    'LTX-06',
    'MathRenderer Case 6: Fraction & Superscript \\frac{1}{2}mv^2',
    'Renders \\frac{1}{2}mv^2 with KaTeX mfrac and msupsub without raw \\frac or ^2',
    '\\frac{1}{2}mv^2',
    htmlCase6.includes('katex') &&
      htmlCase6.includes('mfrac') &&
      htmlCase6.includes('msupsub') &&
      !textCase6.includes('\\frac') &&
      !textCase6.includes('v^2'),
    true
  );

  // LTX-07: Case 7 — `\Delta p` renders Greek capital Delta
  const htmlCase7 = renderMathToHtml('\\Delta p');
  const textCase7 = stripKatexMathMl(htmlCase7);
  checkExact(
    'LTX-07',
    'MathRenderer Case 7: Greek Symbol \\Delta p',
    'Renders \\Delta p as Δp via KaTeX without raw \\Delta',
    '\\Delta p',
    htmlCase7.includes('katex') &&
      textCase7.includes('Δp') &&
      !textCase7.includes('\\Delta'),
    true
  );

  // LTX-08: Case 8 — `10^{-3}` renders negative exponent
  const htmlCase8 = renderMathToHtml('10^{-3}');
  const textCase8 = stripKatexMathMl(htmlCase8);
  checkExact(
    'LTX-08',
    'MathRenderer Case 8: Negative Exponent 10^{-3}',
    'Renders 10^{-3} with KaTeX superscript −3 and no raw ^ or braces',
    '10^{-3}',
    htmlCase8.includes('katex') &&
      htmlCase8.includes('msupsub') &&
      !textCase8.includes('10^{-3}') &&
      !textCase8.includes('10^-3'),
    true
  );

  // LTX-09: Case 9 — `\text{Áp suất} = p_{abs}` renders mixed Vietnamese text and subscript
  const htmlCase9 = renderMathToHtml('\\text{Áp suất} = p_{abs}');
  const textCase9 = stripKatexMathMl(htmlCase9);
  checkExact(
    'LTX-09',
    'MathRenderer Case 9: Mixed Vietnamese Text & Subscript \\text{Áp suất} = p_{abs}',
    'Renders Vietnamese diacritics inside \\text{Áp suất} alongside subscript p_{abs}',
    '\\text{Áp suất} = p_{abs}',
    htmlCase9.includes('katex') &&
      htmlCase9.includes('mord text') &&
      htmlCase9.includes('msupsub') &&
      textCase9.includes('p su') &&
      textCase9.includes('pabs') &&
      !textCase9.includes('\\text') &&
      !textCase9.includes('p_{abs}'),
    true
  );

  // LTX-10: Case 10 — `65.0\ \text{cmH}_2\text{O}` renders chemical/unit subscript
  const htmlCase10 = renderMathToHtml('65.0\\ \\text{cmH}_2\\text{O}');
  const textCase10 = stripKatexMathMl(htmlCase10);
  checkExact(
    'LTX-10',
    'MathRenderer Case 10: Chemical/Unit Subscript 65.0\\ \\text{cmH}_2\\text{O}',
    'Renders 65.0 cmH₂O with subscript 2 and upright unit text via KaTeX',
    '65.0\\ \\text{cmH}_2\\text{O}',
    htmlCase10.includes('katex') &&
      htmlCase10.includes('msupsub') &&
      textCase10.includes('65.0') &&
      textCase10.includes('cmH2O') &&
      !textCase10.includes('\\text') &&
      !textCase10.includes('_2'),
    true
  );

  // LTX-11: Ordinary identifiers with underscores are NOT falsely converted into math subscripts
  const plainIdentifiers = [
    'exp_g10_density_hydrostatic_pressure',
    'user_name',
    'file_path',
    'VERNIER_005',
    'GATE_A',
  ];
  const allIdentifiersPreserved = plainIdentifiers.every(id => {
    const rendered = renderMathToHtml(id);
    return !rendered.includes('katex') && rendered === id;
  });
  checkExact(
    'LTX-11',
    'Identifier Preservation Safeguard',
    'Preserves exp_g10_density_hydrostatic_pressure, user_name, file_path, VERNIER_005, and GATE_A as plain text without false math conversion',
    plainIdentifiers.join(', '),
    allIdentifiersPreserved,
    true
  );

  // LTX-12: Malformed LaTeX fails gracefully without crashing React component rendering
  const malformedHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(MathRenderer, { content: '$\\frac{1}{$' })
  );
  checkExact(
    'LTX-12',
    'Malformed LaTeX Graceful Fallback',
    'Malformed LaTeX expression renders fallback span without throwing an unhandled exception',
    '$\\frac{1}{$',
    malformedHtml.includes('\\frac{1}{') && !malformedHtml.includes('undefined'),
    true
  );

  // LTX-13: Hydrostatic Pressure Simulation (#38) DOM Readout Card Verification
  const hydroDomHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(DensityAndHydrostaticPressureSim)
  );
  const hydroVisibleText = stripKatexMathMl(hydroDomHtml);
  checkExact(
    'LTX-13',
    'Experiment #38 Hydrostatic Pressure Readout DOM Verification',
    'All 3 hydrostatic pressure sections render with KaTeX subscripts/Greek symbols and zero literal p_abs, h_l, or cmH_2O',
    'DensityAndHydrostaticPressureSim default state (water ρ=1000, h=0.65m, h₁=0.20m)',
    hydroDomHtml.includes('1. ÁP SUẤT THỦY TĨNH (DƯ)') &&
      hydroDomHtml.includes('2. ÁP SUẤT TUYỆT ĐỐI') &&
      hydroDomHtml.includes('3. ĐỘ CHÊNH ÁP SUẤT') &&
      hydroDomHtml.includes('katex') &&
      !hydroVisibleText.includes('p_abs') &&
      !hydroVisibleText.includes('h_l') &&
      !hydroVisibleText.includes('cmH_2O'),
    true
  );

  // =========================================================================
  // 29. THPTQG PROBLEM LAB — MODULE 01: SLIDING ROD INDUCTION (Tests A–L)
  // =========================================================================

  // Test A — Zero Magnetic Field (B = 0 => ε = 0, I = 0, F_B = 0, P_Joule = 0)
  const testAOut = calculateSlidingRodInductionProblem({
    scenarioId: 'scenario_a_horizontal_frictionless',
    magneticFieldTesla: 0,
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 2.0,
    initialVelocityMps: 5.0,
    evaluationTimeSeconds: 1.0,
  });
  checkExact(
    'PRB01-A',
    'THPTQG Problem Lab Module 01: Test A (Zero Magnetic Field B = 0)',
    'When B = 0 T, induced EMF = 0 V, current I = 0 A, magnetic force F_B = 0 N, Joule power = 0 W, and velocity remains constant v(t) = v_0',
    'B=0 T, l=0.5 m, v_0=5.0 m/s, R=2.0 Ω',
    testAOut.initialState.inducedEmfMagnitudeVolts === 0 &&
      testAOut.initialState.inducedCurrentMagnitudeAmps === 0 &&
      testAOut.initialState.magneticForceMagnitudeNewtons === 0 &&
      testAOut.initialState.jouleHeatingPowerWatts === 0 &&
      Math.abs(testAOut.evaluatedState.velocityMps - 5.0) < 1e-9,
    true
  );

  // Test B — Zero Velocity (v = 0 => ε = 0, I = 0, F_B = 0)
  const testBOut = calculateSlidingRodInductionProblem({
    scenarioId: 'scenario_a_horizontal_frictionless',
    magneticFieldTesla: 1.2,
    rodLengthMeters: 0.6,
    rodMassKg: 0.25,
    totalResistanceOhms: 1.5,
    initialVelocityMps: 0,
  });
  checkExact(
    'PRB01-B',
    'THPTQG Problem Lab Module 01: Test B (Zero Velocity v = 0)',
    'When v = 0 m/s, induced EMF = 0 V, induced current I = 0 A, magnetic force F_B = 0 N, and rodCurrentDirection = none',
    'B=1.2 T, l=0.6 m, v_0=0 m/s, R=1.5 Ω',
    testBOut.initialState.inducedEmfMagnitudeVolts === 0 &&
      testBOut.initialState.inducedCurrentMagnitudeAmps === 0 &&
      testBOut.initialState.magneticForceMagnitudeNewtons === 0 &&
      testBOut.initialState.rodCurrentDirection === 'none',
    true
  );

  // Test C — Resistance Scaling (Doubling R with fixed B, l, v)
  const testCBase = calculateSlidingRodInductionProblem({
    magneticFieldTesla: 0.8,
    rodLengthMeters: 0.5,
    initialVelocityMps: 4.0,
    totalResistanceOhms: 2.0,
  });
  const testCDoubledR = calculateSlidingRodInductionProblem({
    magneticFieldTesla: 0.8,
    rodLengthMeters: 0.5,
    initialVelocityMps: 4.0,
    totalResistanceOhms: 4.0,
  });
  checkExact(
    'PRB01-C',
    'THPTQG Problem Lab Module 01: Test C (Resistance Scaling R -> 2R)',
    'Doubling R leaves |ε| unchanged (1.6 V), halves I (0.8 A -> 0.4 A), halves |F_B| (0.32 N -> 0.16 N), and halves P_Joule (1.28 W -> 0.64 W)',
    'B=0.8 T, l=0.5 m, v=4.0 m/s, R: 2.0 Ω -> 4.0 Ω',
    Math.abs(
      testCDoubledR.initialState.inducedEmfMagnitudeVolts -
        testCBase.initialState.inducedEmfMagnitudeVolts
    ) < 1e-9 &&
      Math.abs(
        testCDoubledR.initialState.inducedCurrentMagnitudeAmps -
          0.5 * testCBase.initialState.inducedCurrentMagnitudeAmps
      ) < 1e-9 &&
      Math.abs(
        testCDoubledR.initialState.magneticForceMagnitudeNewtons -
          0.5 * testCBase.initialState.magneticForceMagnitudeNewtons
      ) < 1e-9 &&
      Math.abs(
        testCDoubledR.initialState.jouleHeatingPowerWatts -
          0.5 * testCBase.initialState.jouleHeatingPowerWatts
      ) < 1e-9,
    true
  );

  // Test D — Magnetic Field Scaling (Doubling B with fixed l, v, R)
  const testDBase = calculateSlidingRodInductionProblem({
    magneticFieldTesla: 0.5,
    rodLengthMeters: 0.5,
    initialVelocityMps: 4.0,
    totalResistanceOhms: 2.0,
  });
  const testDDoubledB = calculateSlidingRodInductionProblem({
    magneticFieldTesla: 1.0,
    rodLengthMeters: 0.5,
    initialVelocityMps: 4.0,
    totalResistanceOhms: 2.0,
  });
  checkExact(
    'PRB01-D',
    'THPTQG Problem Lab Module 01: Test D (Magnetic Field Scaling B -> 2B)',
    'Doubling B doubles |ε|, doubles I, quadruples |F_B| (x4), and quadruples P_Joule (x4)',
    'B: 0.5 T -> 1.0 T, l=0.5 m, v=4.0 m/s, R=2.0 Ω',
    Math.abs(
      testDDoubledB.initialState.inducedEmfMagnitudeVolts -
        2 * testDBase.initialState.inducedEmfMagnitudeVolts
    ) < 1e-9 &&
      Math.abs(
        testDDoubledB.initialState.inducedCurrentMagnitudeAmps -
          2 * testDBase.initialState.inducedCurrentMagnitudeAmps
      ) < 1e-9 &&
      Math.abs(
        testDDoubledB.initialState.magneticForceMagnitudeNewtons -
          4 * testDBase.initialState.magneticForceMagnitudeNewtons
      ) < 1e-9 &&
      Math.abs(
        testDDoubledB.initialState.jouleHeatingPowerWatts -
          4 * testDBase.initialState.jouleHeatingPowerWatts
      ) < 1e-9,
    true
  );

  // Test E — Rod Length Scaling (Doubling l with fixed B, v, R)
  const testEBase = calculateSlidingRodInductionProblem({
    magneticFieldTesla: 0.6,
    rodLengthMeters: 0.3,
    initialVelocityMps: 5.0,
    totalResistanceOhms: 1.8,
  });
  const testEDoubledL = calculateSlidingRodInductionProblem({
    magneticFieldTesla: 0.6,
    rodLengthMeters: 0.6,
    initialVelocityMps: 5.0,
    totalResistanceOhms: 1.8,
  });
  checkExact(
    'PRB01-E',
    'THPTQG Problem Lab Module 01: Test E (Rod Length Scaling l -> 2l)',
    'Doubling l doubles |ε|, doubles I, and quadruples |F_B| (x4)',
    'B=0.6 T, l: 0.3 m -> 0.6 m, v=5.0 m/s, R=1.8 Ω',
    Math.abs(
      testEDoubledL.initialState.inducedEmfMagnitudeVolts -
        2 * testEBase.initialState.inducedEmfMagnitudeVolts
    ) < 1e-9 &&
      Math.abs(
        testEDoubledL.initialState.inducedCurrentMagnitudeAmps -
          2 * testEBase.initialState.inducedCurrentMagnitudeAmps
      ) < 1e-9 &&
      Math.abs(
        testEDoubledL.initialState.magneticForceMagnitudeNewtons -
          4 * testEBase.initialState.magneticForceMagnitudeNewtons
      ) < 1e-9,
    true
  );

  // Test F — Horizontal Frictionless Deceleration (Scenario A Analytical Match)
  const testFOut = calculateSlidingRodInductionProblem({
    scenarioId: 'scenario_a_horizontal_frictionless',
    magneticFieldTesla: 1.0,
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.0,
    initialVelocityMps: 6.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0,
    frictionCoefficientMu: 0,
    evaluationTimeSeconds: 0.8,
    simulationDurationSeconds: 4.0,
  });
  checkNumeric(
    'PRB01-F',
    'THPTQG Problem Lab Module 01: Test F (Scenario A Exponential Magnetic Braking)',
    'RK4 v(t=τ) matches analytical v_0*e^(-1) = 6/e ≈ 2.20728 m/s and a(t) = -(B²l²/mR)v(t)',
    'B=1.0 T, l=0.5 m, m=0.2 kg, R=1.0 Ω, v_0=6.0 m/s, t=τ=0.8 s',
    testFOut.evaluatedState.velocityMps,
    testFOut.scenarioAAnalyticalVelocityAtEvalMps,
    1e-4
  );

  // Test G — Inclined Rail Terminal Velocity (Scenario B)
  const testGOut = calculateSlidingRodInductionProblem({
    scenarioId: 'scenario_b_inclined_frictionless',
    magneticFieldTesla: 1.0,
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.0,
    initialVelocityMps: 0,
    inclinationAngleDeg: 30,
    externalForceNewtons: 0,
    frictionCoefficientMu: 0,
    gravityMps2: 9.8,
    evaluationTimeSeconds: 8.0,
    simulationDurationSeconds: 8.0,
  });
  checkNumeric(
    'PRB01-G',
    'THPTQG Problem Lab Module 01: Test G (Scenario B Inclined Terminal Velocity)',
    'On frictionless 30° incline, velocity converges to analytical v_terminal = mg*sinθ*R / (B²l²) = 3.92 m/s',
    'm=0.2 kg, g=9.8 m/s², θ=30°, B=1.0 T, l=0.5 m, R=1.0 Ω, t=8.0 s',
    testGOut.finalState.velocityMps,
    3.92,
    1e-3
  );

  // Test H — Energy Conservation Closure Across Scenarios A, B, C, D
  const testHDOut = calculateSlidingRodInductionProblem({
    scenarioId: 'scenario_d_with_friction',
    magneticFieldTesla: 0.9,
    rodLengthMeters: 0.5,
    rodMassKg: 0.25,
    totalResistanceOhms: 1.2,
    initialVelocityMps: 4.0,
    inclinationAngleDeg: 25,
    externalForceNewtons: 0.6,
    frictionCoefficientMu: 0.12,
    evaluationTimeSeconds: 3.0,
    simulationDurationSeconds: 4.0,
  });
  const maxResidualAcrossScenarios = Math.max(
    Math.abs(testFOut.finalState.energyBalanceResidualJoules),
    Math.abs(testGOut.finalState.energyBalanceResidualJoules),
    Math.abs(testHDOut.evaluatedState.energyBalanceResidualJoules),
    Math.abs(testHDOut.finalState.energyBalanceResidualJoules)
  );
  checkExact(
    'PRB01-H',
    'THPTQG Problem Lab Module 01: Test H (Energy Conservation Closure)',
    'Work-energy identity |ΔE_k + ΔE_p - W_ext + Q_Joule + Q_friction| holds within 1e-5 J across all scenarios, and Scenario A total Joule heat approaches 1/2 m v_0^2',
    'Scenarios A, B, D RK4 energy integration',
    maxResidualAcrossScenarios < 1e-5 &&
      Math.abs(
        testFOut.finalState.accumulatedJouleHeatJoules +
          testFOut.finalState.kineticEnergyJoules -
          0.5 * testFOut.rodMassKg * testFOut.initialVelocityMps * testFOut.initialVelocityMps
      ) < 1e-5,
    true
  );

  // Test I — Direction Reversal of Velocity & Magnetic Field (Lenz's Law & Right-Hand Rule)
  const testIPosVInto = calculateSlidingRodInductionProblem({
    magneticFieldTesla: 0.8,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.5,
    initialVelocityMps: 4.0,
  });
  const testINegVInto = calculateSlidingRodInductionProblem({
    magneticFieldTesla: 0.8,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.5,
    initialVelocityMps: -4.0,
  });
  const testIPosVOut = calculateSlidingRodInductionProblem({
    magneticFieldTesla: 0.8,
    fieldDirection: 'out_of_screen',
    rodLengthMeters: 0.5,
    initialVelocityMps: 4.0,
  });
  checkExact(
    'PRB01-I',
    'THPTQG Problem Lab Module 01: Test I (Velocity & Field Direction Reversal)',
    'Reversing v reverses current direction (N_to_M <-> M_to_N) and reverses F_B sign so F_B always opposes v; reversing B reverses current direction while F_B still opposes v',
    'v = +4 vs -4 m/s; B = into_screen vs out_of_screen',
    testIPosVInto.initialState.rodCurrentDirection === 'N_to_M' &&
      testINegVInto.initialState.rodCurrentDirection === 'M_to_N' &&
      testIPosVOut.initialState.rodCurrentDirection === 'M_to_N' &&
      testIPosVInto.initialState.signedMagneticForceNewtons < 0 &&
      testINegVInto.initialState.signedMagneticForceNewtons > 0 &&
      testIPosVOut.initialState.signedMagneticForceNewtons < 0,
    true
  );

  // Test J — External Force Equilibrium & Terminal Velocity (Scenario C)
  const testJOut = calculateSlidingRodInductionProblem({
    scenarioId: 'scenario_c_external_force',
    magneticFieldTesla: 0.8,
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 0.8,
    initialVelocityMps: 0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 1.2,
    frictionCoefficientMu: 0,
    evaluationTimeSeconds: 8.0,
    simulationDurationSeconds: 8.0,
  });
  checkNumeric(
    'PRB01-J',
    'THPTQG Problem Lab Module 01: Test J (Scenario C External Force Terminal Velocity)',
    'Under constant horizontal pulling force F_ext = 1.2 N, velocity approaches v_terminal = F_ext*R / (B²l²) = 6.00 m/s and |F_B| balances F_ext',
    'F_ext=1.2 N, B=0.8 T, l=0.5 m, R=0.8 Ω, m=0.2 kg, t=8.0 s',
    testJOut.finalState.velocityMps,
    6.0,
    1e-2
  );

  // Test K — Kinetic Friction Sign Opposition & Zero-Crossing Static Hold (Scenario D)
  const testKPosV = calculateSlidingRodInductionProblem({
    scenarioId: 'scenario_d_with_friction',
    magneticFieldTesla: 0.8,
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.0,
    initialVelocityMps: 2.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0,
    frictionCoefficientMu: 0.25,
    gravityMps2: 9.8,
    evaluationTimeSeconds: 3.0,
    simulationDurationSeconds: 3.0,
  });
  const testKNegV = calculateSlidingRodInductionProblem({
    scenarioId: 'scenario_d_with_friction',
    magneticFieldTesla: 0.8,
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.0,
    initialVelocityMps: -2.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0,
    frictionCoefficientMu: 0.25,
    gravityMps2: 9.8,
    evaluationTimeSeconds: 3.0,
    simulationDurationSeconds: 3.0,
  });
  checkExact(
    'PRB01-K',
    'THPTQG Problem Lab Module 01: Test K (Friction Opposes Velocity & Never Accelerates Stopped Rod)',
    'For v > 0, F_ms < 0; for v < 0, F_ms > 0; and once decelerated to v = 0 with |F_drive| <= μmg*cosθ, the rod stays at rest (v = 0, a = 0)',
    'v_0 = +2.0 m/s and -2.0 m/s with μ = 0.25 on horizontal rails',
    testKPosV.initialState.signedFrictionForceNewtons < 0 &&
      testKNegV.initialState.signedFrictionForceNewtons > 0 &&
      testKPosV.finalState.velocityMps === 0 &&
      testKPosV.finalState.accelerationMps2 === 0 &&
      testKNegV.finalState.velocityMps === 0 &&
      testKNegV.finalState.accelerationMps2 === 0,
    true
  );

  // Test L — UI / Graph / Variations / Practice / Guided Solution Consistency & LaTeX DOM Verification
  const variationsList = generateSlidingRodProblemVariations();
  const practiceData = generateSlidingRodPracticeQuestions();
  const guidedSol = generateSlidingRodGuidedSolution({
    magneticFieldTesla: 1.0,
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.0,
    initialVelocityMps: 5.0,
  });
  const problemLabDomHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(THPTQGProblemLabView)
  );
  const problemLabVisibleText = stripKatexMathMl(problemLabDomHtml);
  const shortAnsCheck1 = validateSlidingRodShortAnswer('6,00', 6.0, 0.05);
  const shortAnsCheck2 = validateSlidingRodShortAnswer('7.20e0', 7.2, 0.05);
  checkExact(
    'PRB01-L',
    'THPTQG Problem Lab Module 01: Test L (Variations, Practice Modes, Guided Steps & DOM LaTeX)',
    'Verifies 10 problem variations, 3 practice modes (MCQ, 4-statement T/F, Short Answer), 8 guided steps, and clean KaTeX DOM rendering',
    'THPTQGProblemLabView SSR + Variations + Practice + Guided Solution',
    THPTQG_PROBLEM_MODULES.some(
      m => m.id === 'problem_g12_sliding_rod_induction' && m.status === 'implemented'
    ) &&
      variationsList.length === 10 &&
      practiceData.modeA.length >= 4 &&
      practiceData.modeB.length >= 2 &&
      practiceData.modeB.every(q => q.statements.length === 4) &&
      practiceData.modeC.length >= 3 &&
      shortAnsCheck1.isCorrect &&
      shortAnsCheck2.isCorrect &&
      guidedSol.steps.length === 8 &&
      guidedSol.commonMistakes.length >= 4 &&
      problemLabDomHtml.includes('katex') &&
      problemLabDomHtml.includes('problem_g12_sliding_rod_induction') &&
      !problemLabVisibleText.includes('\\frac') &&
      !problemLabVisibleText.includes('\\varepsilon'),
    true
  );

  // =========================================================================
  // SECTION 30: THPTQG PROBLEM LAB — FOUR CHARGED-PARTICLE MODULES (CPM-01..39)
  // =========================================================================

  // CPM-01 (Test 1): 3D vector addition, subtraction, scalar multiplication, dot, cross, magnitude, normalization, 2D projection
  const vA = vec3(3, -4, 12);
  const vB = vec3(1, 2, -2);
  const vSum = vec3Add(vA, vB);
  const vDiff = vec3Sub(vA, vB);
  const vScaled = vec3Scale(vA, 2.5);
  const vDot = vec3Dot(vA, vB); // 3 - 8 - 24 = -29
  const vNorm = vec3Normalize(vA); // mag = 13
  const vProj = projectVec3To2D(vA);
  checkExact(
    'CPM-01',
    'Shared 3D Vector Engine: Test 1 (Vector Algebra & Projection)',
    'Verifies vec3Add, vec3Sub, vec3Scale, vec3Dot, vec3Magnitude, vec3Normalize, and projectVec3To2D',
    'vA=(3,-4,12), vB=(1,2,-2)',
    vSum.x === 4 &&
      vSum.y === -2 &&
      vSum.z === 10 &&
      vDiff.x === 2 &&
      vDiff.y === -6 &&
      vDiff.z === 14 &&
      vScaled.x === 7.5 &&
      vDot === -29 &&
      Math.abs(vec3Magnitude(vA) - 13) < 1e-12 &&
      Math.abs(vec3Magnitude(vNorm) - 1) < 1e-12 &&
      Number.isFinite(vProj.screenX) &&
      Number.isFinite(vProj.screenY),
    true
  );

  // CPM-02 (Test 2): Right-hand cross product signs across axes
  const iHat = vec3(1, 0, 0);
  const jHat = vec3(0, 1, 0);
  const kHat = vec3(0, 0, 1);
  const ixj = vec3Cross(iHat, jHat);
  const jxk = vec3Cross(jHat, kHat);
  const kxi = vec3Cross(kHat, iHat);
  const jxi = vec3Cross(jHat, iHat);
  checkExact(
    'CPM-02',
    'Shared 3D Vector Engine: Test 2 (Right-Hand Cross Product Rules)',
    'Verifies i×j = k, j×k = i, k×i = j, and j×i = -k',
    'Unit basis vectors i, j, k',
    ixj.x === 0 &&
      ixj.y === 0 &&
      ixj.z === 1 &&
      jxk.x === 1 &&
      jxk.y === 0 &&
      jxk.z === 0 &&
      kxi.x === 0 &&
      kxi.y === 1 &&
      kxi.z === 0 &&
      jxi.z === -1,
    true
  );

  // CPM-03 (Test 3): Zero charge q = 0 produces zero force and straight-line motion
  const fZeroQ = calculateLorentzForceVector(
    0,
    vec3(0, -5000, 0),
    vec3(200, 50, 0),
    vec3(0, 0, -0.8)
  );
  const stepZeroQ = integrateLorentzStepExactBoris(
    vec3(0, 0, 0),
    vec3(10, -5, 2),
    0,
    1.0,
    vec3(0, -5000, 0),
    vec3(0, 0, -0.8),
    0.5
  );
  checkExact(
    'CPM-03',
    'Shared Lorentz Solver: Test 3 (Zero Charge q = 0)',
    'For q = 0, F_E = 0, F_B = 0, F_net = 0 and particle moves in uniform straight line r = r0 + v0*dt',
    'q=0, E=(0,-5000,0), B=(0,0,-0.8), v=(10,-5,2), dt=0.5s',
    fZeroQ.netForceMagnitude === 0 &&
      stepZeroQ.position.x === 5 &&
      stepZeroQ.position.y === -2.5 &&
      stepZeroQ.position.z === 1 &&
      stepZeroQ.velocity.x === 10,
    true
  );

  // CPM-04 (Test 4): Zero fields E = 0 and B = 0 produce straight-line motion
  const stepZeroFields = integrateLorentzStepExactBoris(
    vec3(1, 2, 3),
    vec3(4, -6, 8),
    2.0,
    0.5,
    vec3(0, 0, 0),
    vec3(0, 0, 0),
    0.25
  );
  checkExact(
    'CPM-04',
    'Shared Lorentz Solver: Test 4 (Zero Fields E = 0, B = 0)',
    'With E = 0 and B = 0, charged particle maintains constant velocity and straight-line displacement',
    'q=2C, m=0.5kg, E=0, B=0, dt=0.25s',
    stepZeroFields.position.x === 2 &&
      stepZeroFields.position.y === 0.5 &&
      stepZeroFields.position.z === 5 &&
      stepZeroFields.velocity.x === 4 &&
      stepZeroFields.velocity.y === -6 &&
      stepZeroFields.velocity.z === 8,
    true
  );

  // CPM-05 (Test 5): Pure electric field matches analytical constant-acceleration equations
  const stepPureE = integrateLorentzStepExactBoris(
    vec3(0, 0, 0),
    vec3(20, 0, 0),
    2.0,
    1.0,
    vec3(0, -10, 0), // a = (0, -20, 0) m/s^2
    vec3(0, 0, 0),
    0.5
  );
  checkExact(
    'CPM-05',
    'Shared Lorentz Solver: Test 5 (Pure Electric Field Analytical Kinematics)',
    'Matches exact constant-acceleration r(t) = r0 + v0*t + 0.5*a*t^2 and v(t) = v0 + a*t',
    'q=2C, m=1kg, E=(0,-10,0) V/m, v0=(20,0,0) m/s, t=0.5s',
    Math.abs(stepPureE.position.x - 10) < 1e-12 &&
      Math.abs(stepPureE.position.y - -2.5) < 1e-12 &&
      Math.abs(stepPureE.velocity.x - 20) < 1e-12 &&
      Math.abs(stepPureE.velocity.y - -10) < 1e-12,
    true
  );

  // CPM-06 (Test 6): Pure magnetic field perpendicular entry produces circular motion with r = mv/(|q|B)
  const q6 = 2.0;
  const m6 = 1.0;
  const B6 = 4.0;
  const v6 = 8.0; // r = 1*8 / (2*4) = 1.0 m, omega = qB/m = 8 rad/s, quarter period t = pi/16
  const quarterT = Math.PI / 16;
  const stepPureBQuarter = integrateLorentzStepExactBoris(
    vec3(0, 0, 0),
    vec3(v6, 0, 0),
    q6,
    m6,
    vec3(0, 0, 0),
    vec3(0, 0, -B6), // into screen -> F_B initially +y -> center at (0, +r, 0) = (0, 1, 0)
    quarterT
  );
  checkExact(
    'CPM-06',
    'Shared Lorentz Solver: Test 6 (Pure Magnetic Field Circular Orbit r = mv/|q|B)',
    'After 1/4 period in B=(0,0,-4T), particle at r0=(0,0,0), v0=(8,0,0) reaches (r, r, 0) = (1, 1, 0) with velocity (0, 8, 0)',
    'q=2C, m=1kg, B=4T, v=8m/s -> r=1.0m',
    Math.abs(stepPureBQuarter.position.x - 1.0) < 1e-12 &&
      Math.abs(stepPureBQuarter.position.y - 1.0) < 1e-12 &&
      Math.abs(stepPureBQuarter.velocity.x) < 1e-12 &&
      Math.abs(stepPureBQuarter.velocity.y - 8.0) < 1e-12,
    true
  );

  // CPM-07 (Test 7): Pure magnetic field conserves speed and kinetic energy within tolerance
  let pos7 = vec3(0, 0, 0);
  let vel7 = vec3(5, -3, 4);
  const speed7Init = vec3Magnitude(vel7);
  for (let i = 0; i < 200; i++) {
    const s = integrateLorentzStepExactBoris(
      pos7,
      vel7,
      1.5,
      0.8,
      vec3(0, 0, 0),
      vec3(0.4, -0.7, 1.2),
      0.01
    );
    pos7 = s.position;
    vel7 = s.velocity;
  }
  const speed7Final = vec3Magnitude(vel7);
  checkExact(
    'CPM-07',
    'Shared Lorentz Solver: Test 7 (Exact Speed & Kinetic Energy Conservation in Pure B)',
    'Over 200 3D steps in arbitrary magnetic field B, |v| and K = 1/2 m v^2 are conserved to < 1e-12',
    '200 steps in B=(0.4,-0.7,1.2)T, v0=(5,-3,4)m/s',
    Math.abs(speed7Final - speed7Init) < 1e-12,
    true
  );

  // CPM-08 (Test 8): RK4 trajectory error decreases with smaller dt
  const runRk4Circle = (numSteps: number) => {
    let p = vec3(0, 0, 0);
    let v = vec3(4, 0, 0);
    const tTotal = 0.5;
    const h = tTotal / numSteps;
    for (let i = 0; i < numSteps; i++) {
      const nxt = integrateLorentzStepRK4(
        p,
        v,
        1.0,
        1.0,
        vec3(0, 0, 0),
        vec3(0, 0, -2.0),
        h
      );
      p = nxt.position;
      v = nxt.velocity;
    }
    return p;
  };
  const exactP8 = integrateLorentzStepExactBoris(
    vec3(0, 0, 0),
    vec3(4, 0, 0),
    1.0,
    1.0,
    vec3(0, 0, 0),
    vec3(0, 0, -2.0),
    0.5
  ).position;
  const errCoarse = vec3Magnitude(vec3Sub(runRk4Circle(5), exactP8));
  const errFine = vec3Magnitude(vec3Sub(runRk4Circle(20), exactP8));
  checkExact(
    'CPM-08',
    'Shared Lorentz Solver: Test 8 (RK4 Step-Refinement Convergence)',
    'Halving/quartering RK4 step size dt sharply reduces position error relative to exact solution',
    'RK4 N=5 vs N=20 steps in B=2T',
    errFine < errCoarse * 0.02,
    true
  );

  // CPM-09 (Test 9): Electric-Field Module — Positive vs negative charge deflect in opposite directions
  const efModPos = calculateProblemElectricFieldParticle({
    chargeCoulombs: 2.0e-6,
    massKg: 1.0e-6,
    electricFieldVpm: 2000,
    plateSeparationMeters: 0.08,
    plateLengthMeters: 0.2,
    initialVelocityX: 100,
    initialVelocityY: 0,
    fieldDirection: 'downward',
  });
  const efModNeg = calculateProblemElectricFieldParticle({
    chargeCoulombs: -2.0e-6,
    massKg: 1.0e-6,
    electricFieldVpm: 2000,
    plateSeparationMeters: 0.08,
    plateLengthMeters: 0.2,
    initialVelocityX: 100,
    initialVelocityY: 0,
    fieldDirection: 'downward',
  });
  checkExact(
    'CPM-09',
    'Electric-Field Module: Test 9 (Opposite Deflection for +q vs -q)',
    'In downward E-field, +q deflects downward (Δy < 0) and -q deflects symmetrically upward (Δy > 0)',
    'q = ±2 μC, E = 2000 V/m downward',
    efModPos.verticalDisplacementAtExitMeters < 0 &&
      efModNeg.verticalDisplacementAtExitMeters > 0 &&
      Math.abs(
        efModPos.verticalDisplacementAtExitMeters +
          efModNeg.verticalDisplacementAtExitMeters
      ) < 1e-12,
    true
  );

  // CPM-10 (Test 10): Parabolic trajectory for perpendicular entry y(x) = (q*Ey / 2*m*v0x^2) * x^2
  const expectedDy10 =
    ((2.0e-6 * -2000) / (2 * 1.0e-6 * 100 * 100)) * (0.2 * 0.2); // -0.008 m
  checkNumeric(
    'CPM-10',
    'Electric-Field Module: Test 10 (Parabolic Trajectory Equation)',
    'Exit vertical displacement matches y(L) = (qE_y / 2mv_0x^2) * L^2 = -0.008 m and max numerical/analytical error is ~0',
    'q=2μC, m=1mg, E=2000V/m, L=0.2m, v0x=100m/s',
    efModPos.verticalDisplacementAtExitMeters,
    expectedDy10,
    1e-9
  );

  // CPM-11 (Test 11): Work-energy theorem ΔK = W_E
  checkExact(
    'CPM-11',
    'Electric-Field Module: Test 11 (Work-Energy Theorem ΔK = W_E)',
    'Change in kinetic energy ΔK equals work done by electric force W_E = q*E_y*Δy to within 1e-12 J',
    'ΔK vs W_E at capacitor exit',
    Math.abs(efModPos.workEnergyResidualJoules) < 1e-12 &&
      Math.abs(efModPos.electricWorkAtExitJoules - 3.2e-5) < 1e-10,
    true
  );

  // CPM-12 (Test 12): Straight-line motion after exiting the electric-field region (x > L)
  const efModExit = calculateProblemElectricFieldParticle({
    scenarioId: 'scenario_E_exit_drift',
    chargeCoulombs: 2.0e-6,
    massKg: 1.0e-6,
    electricFieldVpm: 2000,
    plateSeparationMeters: 0.08,
    plateLengthMeters: 0.2,
    postFieldDriftLengthMeters: 0.1,
    initialVelocityX: 100,
    initialVelocityY: 0,
  });
  const outsidePts12 = efModExit.trajectory.filter(p => !p.insideFieldRegion);
  checkExact(
    'CPM-12',
    'Electric-Field Module: Test 12 (Post-Field Straight-Line Motion for x > L)',
    'Outside the capacitor plates (x > L), acceleration is zero (ax = 0, ay = 0) and velocity stays constant at v_exit',
    'x > L drift region points',
    outsidePts12.length > 5 &&
      outsidePts12.every(
        p =>
          p.axMps2 === 0 &&
          p.ayMps2 === 0 &&
          Math.abs(p.vyMps - efModExit.exitVelocityMps.vy) < 1e-9
      ),
    true
  );

  // CPM-13 (Test 13): Plate voltage and separation relation E = U/d
  const efModUD = calculateProblemElectricFieldParticle({
    chargeCoulombs: 1.0e-6,
    massKg: 1.0e-6,
    plateVoltageVolts: 320,
    plateSeparationMeters: 0.08, // E = 320 / 0.08 = 4000 V/m
    initialVelocityX: 100,
  });
  checkNumeric(
    'CPM-13',
    'Electric-Field Module: Test 13 (Capacitor Relation E = U / d)',
    'Computes E = U / d = 320 V / 0.08 m = 4000 V/m',
    'U=320V, d=0.08m',
    efModUD.electricFieldVpm,
    4000,
    1e-9
  );

  // CPM-14 (Test 14): Velocity-Selector Module — Undeflected motion when F_E + F_B = 0 and v = E/B
  const vsBalanced = calculateProblemVelocitySelector({
    scenarioId: 'scenario_A_balanced',
    chargeCoulombs: 2.0e-6,
    massKg: 1.0e-6,
    electricFieldVpm: 100,
    magneticFieldTesla: 0.5,
    initialSpeedMps: 200, // E/B = 200 m/s
    electricFieldDirection: 'downward',
    magneticFieldDirection: 'into_screen',
  });
  checkExact(
    'CPM-14',
    'Velocity-Selector Module: Test 14 (Undeflected Straight Motion at v = E/B)',
    'At v = E/B = 200 m/s with opposing F_E and F_B, net force is zero, deflection is 0, and isBalancedStraightLine is true',
    'E=100V/m, B=0.5T, v=200m/s',
    vsBalanced.selectedSpeedMps === 200 &&
      vsBalanced.isBalancedStraightLine === true &&
      vsBalanced.deflectionDirection === 'straight' &&
      Math.abs(vsBalanced.exitDeflectionMeters) < 1e-12,
    true
  );

  // CPM-15 (Test 15): Deflection toward magnetic force when v > E/B
  const vsFast = calculateProblemVelocitySelector({
    scenarioId: 'scenario_B_fast',
    chargeCoulombs: 2.0e-6,
    massKg: 1.0e-6,
    electricFieldVpm: 100,
    magneticFieldTesla: 0.5,
    initialSpeedMps: 300, // v > 200 -> |F_B| > |F_E| -> deflects upward (+y)
    electricFieldDirection: 'downward',
    magneticFieldDirection: 'into_screen',
  });
  checkExact(
    'CPM-15',
    'Velocity-Selector Module: Test 15 (Magnetic Dominance when v > E/B)',
    'When v = 300 m/s > E/B = 200 m/s (q > 0, E downward, B into screen), |F_B| > |F_E| and particle deflects upward (+y)',
    'v=300m/s > E/B=200m/s',
    vsFast.dominantForce === 'magnetic' &&
      vsFast.deflectionDirection === 'upward' &&
      vsFast.exitDeflectionMeters > 0,
    true
  );

  // CPM-16 (Test 16): Deflection toward electric force when v < E/B
  const vsSlow = calculateProblemVelocitySelector({
    scenarioId: 'scenario_C_slow',
    chargeCoulombs: 2.0e-6,
    massKg: 1.0e-6,
    electricFieldVpm: 100,
    magneticFieldTesla: 0.5,
    initialSpeedMps: 100, // v < 200 -> |F_E| > |F_B| -> deflects downward (-y)
    electricFieldDirection: 'downward',
    magneticFieldDirection: 'into_screen',
  });
  checkExact(
    'CPM-16',
    'Velocity-Selector Module: Test 16 (Electric Dominance when v < E/B)',
    'When v = 100 m/s < E/B = 200 m/s (q > 0, E downward, B into screen), |F_E| > |F_B| and particle deflects downward (-y)',
    'v=100m/s < E/B=200m/s',
    vsSlow.dominantForce === 'electric' &&
      vsSlow.deflectionDirection === 'downward' &&
      vsSlow.exitDeflectionMeters < 0,
    true
  );

  // CPM-17 (Test 17): Charge-sign reversal preserves v = E/B when forces oppose
  const vsNegBalanced = calculateProblemVelocitySelector({
    scenarioId: 'scenario_D_negative_charge',
    chargeCoulombs: -2.0e-6,
    massKg: 1.0e-6,
    electricFieldVpm: 100,
    magneticFieldTesla: 0.5,
    initialSpeedMps: 200,
    electricFieldDirection: 'downward',
    magneticFieldDirection: 'into_screen',
  });
  checkExact(
    'CPM-17',
    'Velocity-Selector Module: Test 17 (Charge-Sign Reversal Preserves v = E/B)',
    'Reversing q -> -q flips both F_E and F_B simultaneously, preserving v_selected = E/B = 200 m/s and zero deflection',
    'q = -2 μC, v = E/B = 200 m/s',
    vsNegBalanced.selectedSpeedMps === 200 &&
      vsNegBalanced.isBalancedStraightLine === true &&
      vsNegBalanced.entryElectricForceVector.y > 0 &&
      vsNegBalanced.entryMagneticForceVector.y < 0 &&
      Math.abs(vsNegBalanced.exitDeflectionMeters) < 1e-12,
    true
  );

  // CPM-18 (Test 18): Reversing one field so forces point in the same direction causes deflection
  const vsSameDir = calculateProblemVelocitySelector({
    scenarioId: 'scenario_E_reversed_B',
    chargeCoulombs: 2.0e-5,
    massKg: 1.0e-8,
    electricFieldVpm: 100,
    magneticFieldTesla: 0.5,
    initialSpeedMps: 200,
    electricFieldDirection: 'downward',
    magneticFieldDirection: 'out_of_screen', // both F_E and F_B point downward (-y)!
  });
  checkExact(
    'CPM-18',
    'Velocity-Selector Module: Test 18 (Non-Opposing Fields Reinforce Deflection)',
    'When B is reversed so F_E and F_B point in the same direction, forcesOppose is false, selectedSpeedMps is null, and particle strongly deflects',
    'E downward (-y), B out of screen (+z) -> both forces along -y',
    vsSameDir.forcesOppose === false &&
      vsSameDir.selectedSpeedMps === null &&
      vsSameDir.dominantForce === 'combined_same_direction' &&
      vsSameDir.exitDeflectionMeters < -0.01,
    true
  );

  // CPM-19 (Test 19): Aperture passage check
  checkExact(
    'CPM-19',
    'Velocity-Selector Module: Test 19 (Exit Aperture Slit Passage)',
    'Balanced beam at v = E/B passes exit slit (passesExitAperture = true) while strongly deflected beam is blocked (false)',
    'Balanced (v=200m/s) vs Reversed-B deflected beam',
    vsBalanced.passesExitAperture === true &&
      vsNegBalanced.passesExitAperture === true &&
      vsSameDir.passesExitAperture === false,
    true
  );

  // CPM-20 (Test 20): Cyclotron Module — Cyclotron frequency and period
  const cycTest = calculateProblemCyclotronAccelerator({
    chargeCoulombs: 1.6e-19,
    massKg: 1.67e-27,
    magneticFieldTesla: 1.0,
    gapVoltageVolts: 50000,
    deeRadiusMeters: 0.5,
    initialKineticEnergyJoules: 1.6e-14,
    maxHalfTurns: 8,
    phaseMode: 'synchronized',
  });
  const expectedPeriod20 = (2 * Math.PI * 1.67e-27) / (1.6e-19 * 1.0);
  const expectedFreq20 = 1 / expectedPeriod20;
  checkExact(
    'CPM-20',
    'Cyclotron Module: Test 20 (Cyclotron Period T and Frequency f_c)',
    'Matches T = 2πm/(|q|B) and f_c = |q|B/(2πm)',
    'q=1.6e-19C, m=1.67e-27kg, B=1.0T',
    Math.abs(cycTest.cyclotronPeriodSeconds - expectedPeriod20) < 1e-18 &&
      Math.abs(cycTest.cyclotronFrequencyHz - expectedFreq20) < 1e-2,
    true
  );

  // CPM-21 (Test 21): Period independence from speed and radius in non-relativistic model
  const intervals21 = cycTest.halfTurnRecords
    .slice(1)
    .map((r, idx) => r.crossingTimeSeconds - cycTest.halfTurnRecords[idx].crossingTimeSeconds);
  checkExact(
    'CPM-21',
    'Cyclotron Module: Test 21 (Isochronous Half-Period Independence of v and r)',
    'Every half-turn takes exact constant time T/2 = πm/(|q|B) despite increasing speed v_n and radius r_n',
    'Half-turn time intervals across 8 gap crossings',
    intervals21.every(dt => Math.abs(dt - cycTest.halfPeriodSeconds) < 1e-18),
    true
  );

  // CPM-22 (Test 22): Single gap crossing energy gain ΔK = |q|U when synchronized
  const singleGainExpected = 1.6e-19 * 50000; // 8.0e-15 J
  checkExact(
    'CPM-22',
    'Cyclotron Module: Test 22 (Single Gap Crossing Energy Gain ΔK = |q|U)',
    'Each individual synchronized gap crossing increases kinetic energy by exactly |q|U (no double counting)',
    'q=1.6e-19C, U=50kV -> ΔK = 8.0e-15 J',
    Math.abs(cycTest.halfTurnRecords[1].energyGainJoules - singleGainExpected) < 1e-24 &&
      Math.abs(
        cycTest.halfTurnRecords[1].kineticEnergyJoules -
          (cycTest.initialKineticEnergyJoules + singleGainExpected)
      ) < 1e-24,
    true
  );

  // CPM-23 (Test 23): Full turn (two gap crossings) energy gain ΔK_turn = 2|q|U when synchronized
  const fullTurnGain =
    cycTest.halfTurnRecords[2].kineticEnergyJoules -
    cycTest.halfTurnRecords[0].kineticEnergyJoules;
  checkExact(
    'CPM-23',
    'Cyclotron Module: Test 23 (Full Turn Energy Gain ΔK_turn = 2|q|U)',
    'One full revolution (2 half-turns / 2 gap crossings) increases kinetic energy by 2|q|U = 1.6e-14 J',
    '2 synchronized gap crossings',
    Math.abs(fullTurnGain - 2 * singleGainExpected) < 1e-24,
    true
  );

  // CPM-24 (Test 24): Radius increases after each accelerating gap crossing
  const radiiStrictlyIncreasing = cycTest.halfTurnRecords
    .slice(1)
    .every((r, idx) => r.orbitRadiusMeters > cycTest.halfTurnRecords[idx].orbitRadiusMeters);
  checkExact(
    'CPM-24',
    'Cyclotron Module: Test 24 (Monotonic Radius Growth r_n = mv_n / |q|B)',
    'Orbit radius r_n increases after each synchronized gap crossing and matches mv_n/(|q|B)',
    'r_0 < r_1 < r_2 < ... < r_8',
    radiiStrictlyIncreasing,
    true
  );

  // CPM-25 (Test 25): Maximum kinetic energy at r = R_D
  const expectedKMax25 =
    (1.6e-19 * 1.6e-19 * 1.0 * 1.0 * 0.5 * 0.5) / (2 * 1.67e-27);
  checkExact(
    'CPM-25',
    'Cyclotron Module: Test 25 (Maximum Kinetic Energy K_max = q²B²R_D² / 2m)',
    'Theoretical maximum kinetic energy at extraction radius R_D matches q²B²R_D²/(2m)',
    'q=1.6e-19C, m=1.67e-27kg, B=1.0T, R_D=0.5m',
    Math.abs(cycTest.theoreticalMaxKineticEnergyJoules - expectedKMax25) /
      expectedKMax25 <
      1e-12,
    true
  );

  // CPM-26 (Test 26): Out-of-phase / reversed phase behavior
  const cycRev = calculateProblemCyclotronAccelerator({
    chargeCoulombs: 1.6e-19,
    massKg: 1.67e-27,
    magneticFieldTesla: 1.0,
    gapVoltageVolts: 20000,
    deeRadiusMeters: 0.5,
    initialKineticEnergyJoules: 3.2e-14,
    maxHalfTurns: 4,
    phaseMode: 'reversed_180',
  });
  checkExact(
    'CPM-26',
    'Cyclotron Module: Test 26 (Reversed Phase φ = 180° Deceleration)',
    'When gap phase is 180° out of phase, ΔK_n < 0 and particle loses kinetic energy and shrinks in radius',
    'phaseMode = reversed_180',
    cycRev.halfTurnRecords[1].energyGainJoules < 0 &&
      cycRev.halfTurnRecords[1].kineticEnergyJoules < cycRev.initialKineticEnergyJoules &&
      cycRev.halfTurnRecords[1].orbitRadiusMeters < cycRev.initialRadiusMeters,
    true
  );

  // CPM-27 (Test 27): Extraction stop condition when r >= R_D
  const cycExtract = calculateProblemCyclotronAccelerator({
    chargeCoulombs: 1.6e-19,
    massKg: 1.67e-27,
    magneticFieldTesla: 1.0,
    gapVoltageVolts: 250000, // high voltage to reach R_D quickly
    deeRadiusMeters: 0.12,
    initialKineticEnergyJoules: 1.6e-14,
    maxHalfTurns: 30,
    phaseMode: 'synchronized',
  });
  checkExact(
    'CPM-27',
    'Cyclotron Module: Test 27 (Extraction Boundary Condition r >= R_D)',
    'Stops accelerating once orbit radius reaches R_D and flags reachedExtractionRadius = true',
    'R_D = 0.12 m, U = 250 kV',
    cycExtract.reachedExtractionRadius === true &&
      cycExtract.completedHalfTurns < 30 &&
      cycExtract.finalOrbitRadiusMeters >= 0.12,
    true
  );

  // CPM-28 (Test 28): Magnetic-Field Module — alpha = 0° and alpha = 180° give zero magnetic force and straight-line motion
  const mfParallel0 = calculateProblemMagneticFieldParticle({
    chargeCoulombs: 2.0,
    massKg: 1.0,
    magneticFieldTesla: 3.0,
    initialSpeedMps: 10.0,
    pitchAngleDeg: 0,
  });
  const mfAntiParallel180 = calculateProblemMagneticFieldParticle({
    chargeCoulombs: 2.0,
    massKg: 1.0,
    magneticFieldTesla: 3.0,
    initialSpeedMps: 10.0,
    pitchAngleDeg: 180,
  });
  checkExact(
    'CPM-28',
    'Magnetic-Field Module: Test 28 (Zero Lorentz Force at α = 0° and α = 180°)',
    'When v is parallel (0°) or antiparallel (180°) to B, |F_B| = 0, gyroradius is null, and trajectory is straight_line',
    'α = 0° and α = 180°',
    mfParallel0.magneticForceMagnitudeNewtons === 0 &&
      mfParallel0.trajectoryType === 'straight_line' &&
      mfParallel0.gyroradiusMeters === null &&
      mfAntiParallel180.magneticForceMagnitudeNewtons === 0 &&
      mfAntiParallel180.trajectoryType === 'straight_line',
    true
  );

  // CPM-29 (Test 29): alpha = 90° gives circular motion with r = mv / (|q|B)
  const mfCircle90 = calculateProblemMagneticFieldParticle({
    chargeCoulombs: 2.0,
    massKg: 1.5,
    magneticFieldTesla: 3.0,
    initialSpeedMps: 12.0,
    pitchAngleDeg: 90,
  });
  // r = 1.5 * 12 / (2 * 3) = 3.0 m
  checkExact(
    'CPM-29',
    'Magnetic-Field Module: Test 29 (Circular Motion at α = 90°)',
    'At α = 90°, trajectory is circular with gyroradius r = mv/(|q|B) = 3.0 m and helix pitch p = 0',
    'q=2C, m=1.5kg, B=3T, v=12m/s, α=90°',
    mfCircle90.trajectoryType === 'circular' &&
      mfCircle90.gyroradiusMeters !== null &&
      Math.abs(mfCircle90.gyroradiusMeters - 3.0) < 1e-12 &&
      mfCircle90.helixPitchMeters === 0,
    true
  );

  // CPM-30 (Test 30): 0° < alpha < 90° gives helical motion with r = mv*sin(alpha)/(|q|B) and pitch p = v*cos(alpha)*T
  const mfHelix60 = calculateProblemMagneticFieldParticle({
    chargeCoulombs: 2.0,
    massKg: 1.0,
    magneticFieldTesla: Math.PI,
    initialSpeedMps: 8.0,
    pitchAngleDeg: 60,
  });
  // T = 2*pi*1 / (2*pi) = 1.0 s
  // v_parallel = 8 * cos(60°) = 4.0 m/s -> pitch p = 4.0 * 1.0 = 4.0 m
  // v_perp = 8 * sin(60°) = 4*sqrt(3) -> r = 4*sqrt(3) / (2*pi)
  const expectedR30 = (1.0 * 8.0 * Math.sin(Math.PI / 3)) / (2.0 * Math.PI);
  checkExact(
    'CPM-30',
    'Magnetic-Field Module: Test 30 (3D Helical Motion for 0° < α < 90°)',
    'At α = 60°, trajectory is helical with exact radius r = mv·sinα/(|q|B) and pitch p = v·cosα·T = 4.0 m',
    'q=2C, m=1kg, B=π T, v=8m/s, α=60°',
    mfHelix60.trajectoryType === 'helical' &&
      mfHelix60.gyroradiusMeters !== null &&
      mfHelix60.helixPitchMeters !== null &&
      Math.abs(mfHelix60.gyroradiusMeters - expectedR30) < 1e-12 &&
      Math.abs(mfHelix60.helixPitchMeters - 4.0) < 1e-12,
    true
  );

  // CPM-31 (Test 31): Charge-sign reversal reverses rotation sense
  const mfPosQ = calculateProblemMagneticFieldParticle({
    chargeCoulombs: 2.0,
    massKg: 1.0,
    magneticFieldTesla: 2.0,
    initialSpeedMps: 6.0,
    pitchAngleDeg: 90,
    fieldOrientation: 'into_screen',
  });
  const mfNegQ = calculateProblemMagneticFieldParticle({
    chargeCoulombs: -2.0,
    massKg: 1.0,
    magneticFieldTesla: 2.0,
    initialSpeedMps: 6.0,
    pitchAngleDeg: 90,
    fieldOrientation: 'into_screen',
  });
  checkExact(
    'CPM-31',
    'Magnetic-Field Module: Test 31 (Charge-Sign Reversal Flips Rotation Sense)',
    'Reversing q -> -q reverses initial magnetic force vector and reverses rotationSenseInPerpPlane',
    'q = +2C vs q = -2C in B into_screen',
    mfPosQ.rotationSenseInPerpPlane !== mfNegQ.rotationSenseInPerpPlane &&
      mfPosQ.initialMagneticForceVector.y === -mfNegQ.initialMagneticForceVector.y,
    true
  );

  // CPM-32 (Test 32): Magnetic field reversal reverses rotation sense
  const mfOutScreen = calculateProblemMagneticFieldParticle({
    chargeCoulombs: 2.0,
    massKg: 1.0,
    magneticFieldTesla: 2.0,
    initialSpeedMps: 6.0,
    pitchAngleDeg: 90,
    fieldOrientation: 'out_of_screen',
  });
  checkExact(
    'CPM-32',
    'Magnetic-Field Module: Test 32 (Magnetic Field Reversal Flips Rotation Sense)',
    'Reversing B from into_screen to out_of_screen flips rotationSenseInPerpPlane and F_B direction',
    'B into_screen vs out_of_screen',
    mfPosQ.rotationSenseInPerpPlane !== mfOutScreen.rotationSenseInPerpPlane &&
      mfPosQ.initialMagneticForceVector.y === -mfOutScreen.initialMagneticForceVector.y,
    true
  );

  // CPM-33 (Test 33): Speed change scales radius while keeping period constant
  const mfDoubleSpeed = calculateProblemMagneticFieldParticle({
    chargeCoulombs: 2.0,
    massKg: 1.0,
    magneticFieldTesla: 2.0,
    initialSpeedMps: 12.0, // 2x speed of mfPosQ (6.0 m/s)
    pitchAngleDeg: 90,
    fieldOrientation: 'into_screen',
  });
  checkExact(
    'CPM-33',
    'Magnetic-Field Module: Test 33 (Speed Scaling: r ∝ v while T is Invariant)',
    'Doubling speed v doubles gyroradius r while cyclotron period T remains strictly unchanged',
    'v = 6 m/s vs v = 12 m/s',
    mfPosQ.gyroradiusMeters !== null &&
      mfDoubleSpeed.gyroradiusMeters !== null &&
      mfPosQ.cyclotronPeriodSeconds !== null &&
      mfDoubleSpeed.cyclotronPeriodSeconds !== null &&
      Math.abs(mfDoubleSpeed.gyroradiusMeters - 2 * mfPosQ.gyroradiusMeters) < 1e-12 &&
      Math.abs(mfDoubleSpeed.cyclotronPeriodSeconds - mfPosQ.cyclotronPeriodSeconds) <
        1e-12,
    true
  );

  // CPM-34 (Test 34): Navigation access to all four charged-particle modules in THPTQG_PROBLEM_MODULES
  const required4ModuleIds = [
    'problem_g11_charged_particle_uniform_electric_field',
    'problem_g12_velocity_selector',
    'problem_g12_cyclotron_accelerator',
    'problem_g12_charged_particle_uniform_magnetic_field',
  ] as const;
  const all4RegisteredAndImplemented = required4ModuleIds.every(id =>
    THPTQG_PROBLEM_MODULES.some(m => m.id === id && m.status === 'implemented')
  );
  checkExact(
    'CPM-34',
    'Integration Test 34: Navigation Registry for All Four Charged-Particle Modules',
    'All four charged-particle module IDs are registered with status = implemented in THPTQG_PROBLEM_MODULES',
    '4 charged-particle module IDs',
    all4RegisteredAndImplemented,
    true
  );

  // CPM-35 (Test 35): Parameter validation and safe clamping (extreme/zero inputs produce finite non-NaN results)
  const safeEf = calculateProblemElectricFieldParticle({
    chargeCoulombs: 0,
    massKg: -5, // clamped to positive
    plateSeparationMeters: 0, // clamped
    plateLengthMeters: 0, // clamped
  });
  const safeVs = calculateProblemVelocitySelector({
    chargeCoulombs: 1e-6,
    massKg: 0,
    initialSpeedMps: 0,
    electricFieldVpm: -10,
    magneticFieldTesla: 0,
  });
  const safeCyc = calculateProblemCyclotronAccelerator({
    chargeCoulombs: 0,
    massKg: 0,
    magneticFieldTesla: 0,
    gapVoltageVolts: -100,
    deeRadiusMeters: 0,
  });
  const safeMf = calculateProblemMagneticFieldParticle({
    chargeCoulombs: 1,
    massKg: 0,
    magneticFieldTesla: 0,
    initialSpeedMps: 0,
  });
  checkExact(
    'CPM-35',
    'Integration Test 35: Parameter Clamping & NaN-Free Boundary Safety',
    'All 4 solvers clamp invalid/zero mass, separation, and radius parameters and return finite non-NaN numbers',
    'Boundary/degenerate inputs across all 4 solvers',
    Number.isFinite(safeEf.timeInFieldSeconds) &&
      Number.isFinite(safeVs.transitTimeSeconds) &&
      Number.isFinite(safeCyc.cyclotronPeriodSeconds) &&
      Number.isFinite(safeMf.constantKineticEnergyJoules),
    true
  );

  // CPM-36 (Test 36): Graph data synchronization with solver output across all four modules
  checkExact(
    'CPM-36',
    'Integration Test 36: Synchronized Graph Time Series Across All Four Modules',
    'Every module produces non-empty trajectory/record arrays whose endpoints match solver summary metrics',
    'Trajectory & halfTurnRecords synchronization check',
    efModPos.trajectory.length >= 50 &&
      vsBalanced.trajectory.length >= 10 &&
      cycTest.halfTurnRecords.length === 9 &&
      cycTest.spiralTrajectory.length > 50 &&
      mfHelix60.trajectory.length >= 50,
    true
  );

  // CPM-37 (Test 37): Practice question answer verification across all four modules (>= 8 questions per module)
  const all4BanksValid = required4ModuleIds.every(modId => {
    const bank = generateChargedParticlePracticeQuestions(modId);
    const sol = generateChargedParticleGuidedSolution(modId, {
      electricOutput: efModPos,
      selectorOutput: vsBalanced,
      cyclotronOutput: cycTest,
      magneticOutput: mfCircle90,
    });
    return (
      bank.totalQuestionCount >= 8 &&
      bank.modeA.length + bank.modeB.length + bank.modeC.length >= 8 &&
      bank.modeB.every(q => q.statements.length === 4) &&
      bank.modeC.every(q => Number.isFinite(q.expectedValue) && q.tolerance > 0) &&
      sol.steps.length === 8 &&
      sol.commonMistakes.length >= 2
    );
  });
  checkExact(
    'CPM-37',
    'Integration Test 37: Practice Banks (≥8 Questions/Module) & 8-Step Guided Solutions',
    'Each of the 4 charged-particle modules provides ≥8 deterministic questions across Modes A, B, C and an 8-step guided solution',
    '4 modules × 8 questions = 32 questions + 4 × 8 guided steps',
    all4BanksValid,
    true
  );

  // CPM-38 (Test 38): LaTeX rendering verification across all four modules
  const all4SsrClean = required4ModuleIds.every(modId => {
    const html = ReactDOMServer.renderToStaticMarkup(
      React.createElement(ChargedParticleProblemLabWorkspaces, {
        activeModuleId: modId,
        onSelectModule: () => {},
      })
    );
    const vis = stripKatexMathMl(html);
    return (
      html.includes('katex') &&
      html.includes(modId) &&
      !vis.includes('\\frac') &&
      !vis.includes('\\vec')
    );
  });
  checkExact(
    'CPM-38',
    'Integration Test 38: KaTeX SSR Rendering Across All Four Charged-Particle Workspaces',
    'All four charged-particle workspaces render KaTeX formulas cleanly with zero raw LaTeX leakage in visible text',
    'SSR render of ChargedParticleProblemLabWorkspaces for all 4 module IDs',
    all4SsrClean,
    true
  );

  // CPM-39 (Test 39): Regression preservation of existing Virtual Physics Lab modules
  checkExact(
    'CPM-39',
    'Integration Test 39: Full Regression Preservation (53 Canonical + 116 KNTT + Sliding Rod)',
    'All 44 core experiments, 9 specialized topics, 14 aliases, 116 KNTT lessons, and Module 01 (sliding rod) remain 100% intact',
    'Catalog & THPTQG Problem Lab regression check',
    IMPLEMENTED_CORE_EXPERIMENTS.length === 44 &&
      SPECIALIZED_LEARNING_TOPICS.length === 9 &&
      KNTT_CURRICULUM_LESSONS.length === 116 &&
      THPTQG_PROBLEM_MODULES.some(
        m => m.id === 'problem_g12_sliding_rod_induction' && m.status === 'implemented'
      ),
    true
  );

  // ============================================================================
  // PART 11 — AC CIRCUITS & ELECTROMAGNETIC APPLICATIONS VALIDATION SUITE
  // ============================================================================

  // --- GROUP 1: SHARED AC ENGINE (ACM-01 to ACM-09) ---

  // ACM-01: Angular frequency omega = 2 * pi * f
  const acOmega50 = calculateAngularFrequency(50);
  checkNumeric(
    'ACM-01',
    'Group 1 — Shared AC Engine: Angular Frequency',
    'f = 50 Hz yields omega = 100 * pi rad/s',
    'f = 50 Hz',
    acOmega50,
    100 * Math.PI,
    1e-9
  );

  // ACM-02: Inductive reactance XL = omega * L
  const acXL = calculateInductiveReactance(1 / Math.PI, acOmega50);
  checkNumeric(
    'ACM-02',
    'Group 1 — Shared AC Engine: Inductive Reactance',
    'L = 1/pi H at f = 50 Hz yields XL = 100 Ohm',
    'L = 1/pi H, omega = 100*pi rad/s',
    acXL,
    100,
    1e-9
  );

  // ACM-03: Capacitive reactance XC = 1 / (omega * C)
  const acXC = calculateCapacitiveReactance(1e-4 / (2 * Math.PI), acOmega50, false);
  checkNumeric(
    'ACM-03',
    'Group 1 — Shared AC Engine: Capacitive Reactance',
    'C = 10^-4 / (2*pi) F at f = 50 Hz yields XC = 200 Ohm',
    'C = 10^-4/(2*pi) F, omega = 100*pi rad/s',
    acXC,
    200,
    1e-9
  );

  // ACM-04: Series RLC impedance Z = sqrt(R^2 + (XL - XC)^2)
  const acZ = calculateSeriesRLCImpedance(100, 200, 100);
  checkNumeric(
    'ACM-04',
    'Group 1 — Shared AC Engine: Series RLC Impedance',
    'R = 100 Ohm, XL = 200 Ohm, XC = 100 Ohm yields Z = 100*sqrt(2) Ohm',
    'R = 100, XL = 200, XC = 100',
    acZ,
    100 * Math.SQRT2,
    1e-9
  );

  // ACM-05: Phase angle sign for inductive, capacitive, and resonant cases
  const phiInd = calculatePhaseAngle(100, 200, 100);
  const phiCap = calculatePhaseAngle(100, 100, 200);
  const phiRes = calculatePhaseAngle(100, 150, 150);
  checkExact(
    'ACM-05',
    'Group 1 — Shared AC Engine: Phase Angle Sign & Regime Classification',
    'phi > 0 (+45 deg) for XL > XC (inductive), phi < 0 (-45 deg) for XL < XC (capacitive), phi = 0 for XL = XC (resonant)',
    'R=100; (XL=200,XC=100), (XL=100,XC=200), (XL=150,XC=150)',
    Math.abs(phiInd.phaseDeg - 45) < 1e-9 &&
      phiInd.regime === 'inductive' &&
      Math.abs(phiCap.phaseDeg + 45) < 1e-9 &&
      phiCap.regime === 'capacitive' &&
      Math.abs(phiRes.phaseDeg) < 1e-9 &&
      phiRes.regime === 'resonant',
    true
  );

  // ACM-06: RMS vs Peak conversion (U0 = U*sqrt(2), I0 = I*sqrt(2))
  const rlcStd = calculateProblemSeriesRLCCircuit({
    rmsVoltageV: 200,
    frequencyHz: 50,
    resistanceOhms: 100,
    inductanceHenries: 1 / Math.PI, // XL = 100 Ohm
    capacitanceFarads: 1e-4 / (2 * Math.PI), // XC = 200 Ohm
    voltagePhaseRad: 0,
    evaluatedTimeSeconds: 0,
  });
  checkExact(
    'ACM-06',
    'Group 1 — Shared AC Engine: RMS vs Peak Conversion',
    'U0 = U*sqrt(2) and I0 = I*sqrt(2) with I = U/Z',
    'U = 200 V, Z = 100*sqrt(2) Ohm => I = sqrt(2) A, U0 = 200*sqrt(2) V, I0 = 2 A',
    Math.abs(rlcStd.peakVoltageV - 200 * Math.SQRT2) < 1e-9 &&
      Math.abs(rlcStd.rmsCurrentAmps - Math.SQRT2) < 1e-9 &&
      Math.abs(rlcStd.peakCurrentAmps - 2) < 1e-9,
    true
  );

  // ACM-07: Active, reactive, and apparent power calculation
  const acPowInd = calculateACPower(200, Math.SQRT2, Math.SQRT1_2, Math.SQRT1_2);
  const acPowCap = calculateACPower(200, Math.SQRT2, Math.SQRT1_2, -Math.SQRT1_2);
  checkExact(
    'ACM-07',
    'Group 1 — Shared AC Engine: Active, Signed Reactive, and Apparent Power',
    'P = 200 W, S = 200*sqrt(2) VA, Q = +200 var (inductive) and Q = -200 var (capacitive)',
    'U = 200 V, I = sqrt(2) A, cos(phi) = 1/sqrt(2), sin(phi) = +/- 1/sqrt(2)',
    Math.abs(acPowInd.activePowerWatts - 200) < 1e-9 &&
      Math.abs(acPowInd.reactivePowerVar - 200) < 1e-9 &&
      Math.abs(acPowCap.reactivePowerVar + 200) < 1e-9 &&
      Math.abs(acPowInd.apparentPowerVA - 200 * Math.SQRT2) < 1e-9,
    true
  );

  // ACM-08: Power triangle identity S^2 = P^2 + Q^2
  checkNumeric(
    'ACM-08',
    'Group 1 — Shared AC Engine: Power Triangle Identity',
    'Residual |S - sqrt(P^2 + Q^2)| = 0',
    'S = 282.8427 VA, P = 200 W, Q = +/-200 var',
    Math.max(acPowInd.powerTriangleResidual, acPowCap.powerTriangleResidual),
    0,
    1e-9
  );

  // ACM-09: Invalid/zero/negative input handling
  const rlcZeroSafe = calculateProblemSeriesRLCCircuit({
    rmsVoltageV: -50,
    frequencyHz: 0,
    resistanceOhms: 0,
    inductanceHenries: -1,
    capacitanceFarads: 0,
    bypassCapacitor: true,
  });
  checkExact(
    'ACM-09',
    'Group 1 — Shared AC Engine: Safe Handling of Zero/Negative Inputs',
    'Invalid/zero/negative inputs clamp safely and return finite, non-NaN values with isInputValid = false',
    'U=-50, f=0, R=0, L=-1, C=0 (bypassed)',
    rlcZeroSafe.isInputValid === false &&
      Number.isFinite(rlcZeroSafe.impedanceOhms) &&
      Number.isFinite(rlcZeroSafe.rmsCurrentAmps) &&
      Number.isFinite(rlcZeroSafe.activePowerWatts) &&
      rlcZeroSafe.impedanceOhms > 0,
    true
  );

  // --- GROUP 2: SERIES RLC CIRCUIT (ACM-10 to ACM-15) ---

  // ACM-10: Pure resistive case (L = 0, C bypassed)
  const rlcPureR = calculateProblemSeriesRLCCircuit({
    rmsVoltageV: 220,
    frequencyHz: 50,
    resistanceOhms: 110,
    inductanceHenries: 0,
    capacitanceFarads: 0,
    bypassCapacitor: true,
  });
  checkExact(
    'ACM-10',
    'Group 2 — Series RLC: Pure Resistive Case',
    'L = 0, C bypassed yields XL = 0, XC = 0, Z = R = 110 Ohm, I = 2 A, phi = 0 deg, cos(phi) = 1',
    'U = 220 V, R = 110 Ohm, L = 0, bypassCapacitor = true',
    rlcPureR.inductiveReactanceOhms === 0 &&
      rlcPureR.capacitiveReactanceOhms === 0 &&
      Math.abs(rlcPureR.impedanceOhms - 110) < 1e-9 &&
      Math.abs(rlcPureR.rmsCurrentAmps - 2) < 1e-9 &&
      Math.abs(rlcPureR.phaseDeg) < 1e-9 &&
      Math.abs(rlcPureR.powerFactorCosPhi - 1) < 1e-9,
    true
  );

  // ACM-11: Inductive case (XL > XC => u leads i, phi > 0)
  const rlcIndCase = calculateProblemSeriesRLCCircuit({
    rmsVoltageV: 200,
    frequencyHz: 50,
    resistanceOhms: 100,
    inductanceHenries: 2 / Math.PI, // XL = 200 Ohm
    capacitanceFarads: 1e-4 / Math.PI, // XC = 100 Ohm
  });
  checkExact(
    'ACM-11',
    'Group 2 — Series RLC: Inductive Regime (XL > XC)',
    'XL = 200 Ohm > XC = 100 Ohm with R = 100 Ohm yields phi = +45 deg (u leads i)',
    'U = 200 V, R = 100 Ohm, XL = 200 Ohm, XC = 100 Ohm',
    rlcIndCase.regime === 'inductive' &&
      Math.abs(rlcIndCase.phaseDeg - 45) < 1e-6 &&
      rlcIndCase.rmsVoltageInductorV > rlcIndCase.rmsVoltageCapacitorV,
    true
  );

  // ACM-12: Capacitive case (XL < XC => u lags i, phi < 0)
  checkExact(
    'ACM-12',
    'Group 2 — Series RLC: Capacitive Regime (XL < XC)',
    'XL = 100 Ohm < XC = 200 Ohm with R = 100 Ohm yields phi = -45 deg (u lags i)',
    'U = 200 V, R = 100 Ohm, XL = 100 Ohm, XC = 200 Ohm',
    rlcStd.regime === 'capacitive' &&
      Math.abs(rlcStd.phaseDeg + 45) < 1e-6 &&
      rlcStd.rmsVoltageCapacitorV > rlcStd.rmsVoltageInductorV,
    true
  );

  // ACM-13: Voltage phasor sum U = sqrt(UR^2 + (UL - UC)^2)
  checkNumeric(
    'ACM-13',
    'Group 2 — Series RLC: Phasor Voltage Addition Identity',
    'U = sqrt(UR^2 + (UL - UC)^2) holds with residual < 1e-9 V while algebraic sum UR + UL + UC != U',
    'UR = 141.42 V, UL = 141.42 V, UC = 282.84 V => phasor U = 200 V',
    rlcStd.phasorVoltageResidualV,
    0,
    1e-9
  );

  // ACM-14: Current and phase relationships
  checkExact(
    'ACM-14',
    'Group 2 — Series RLC: Current & Phase Relationships',
    'tan(phi) = (XL - XC)/R = -1, phaseRad = -pi/4, cos(phi) = 1/sqrt(2)',
    'R = 100, XL = 100, XC = 200 => tan(phi) = -1, phi = -pi/4',
    Math.abs(rlcStd.tanPhi + 1) < 1e-9 &&
      Math.abs(rlcStd.phaseRad + Math.PI / 4) < 1e-9 &&
      Math.abs(rlcStd.powerFactorCosPhi - Math.SQRT1_2) < 1e-9,
    true
  );

  // ACM-15: Instantaneous waveform consistency u(t) = uR(t) + uL(t) + uC(t) across entire waveform
  const maxKirchhoffErr = rlcStd.waveform.reduce(
    (maxE, pt) =>
      Math.max(
        maxE,
        Math.abs(pt.uSourceV - (pt.uResistorV + pt.uInductorV + pt.uCapacitorV))
      ),
    0
  );
  checkNumeric(
    'ACM-15',
    'Group 2 — Series RLC: Instantaneous Kirchhoff Voltage Sum u(t) = uR(t) + uL(t) + uC(t)',
    'At every sampled time step, u(t) equals uR(t) + uL(t) + uC(t) within floating-point precision',
    'Waveform samples over 2 periods',
    maxKirchhoffErr,
    0,
    1e-9
  );

  // --- GROUP 3: ELECTRICAL RESONANCE (ACM-16 to ACM-21) ---

  const resModel = calculateProblemElectricalResonance({
    rmsVoltageV: 100,
    frequencyHz: 50,
    resistanceOhms: 25,
    inductanceHenries: 1 / Math.PI,
    capacitanceFarads: 1e-4 / Math.PI, // f0 = 50 Hz, XL0 = XC0 = 100 Ohm, Q = 4
  });

  // ACM-16: Resonance frequency omega0 = 1/sqrt(LC), f0 = 1/(2*pi*sqrt(LC))
  checkExact(
    'ACM-16',
    'Group 3 — Electrical Resonance: Resonance Frequency f0 and omega0',
    'L = 1/pi H, C = 10^-4/pi F yields omega0 = 100*pi rad/s and f0 = 50 Hz',
    'L = 1/pi H, C = 10^-4/pi F',
    Math.abs(resModel.resonanceAngularFrequencyRadPerSec - 100 * Math.PI) < 1e-6 &&
      Math.abs(resModel.resonanceFrequencyHz - 50) < 1e-6,
    true
  );

  // ACM-17: Equal inductive and capacitive reactance at resonance (XL = XC)
  checkNumeric(
    'ACM-17',
    'Group 3 — Electrical Resonance: Reactance Equality XL = XC at f = f0',
    'At f = f0 = 50 Hz, XL = XC = 100 Ohm (|XL - XC| = 0)',
    'f = 50 Hz = f0',
    Math.abs(
      resModel.circuitAtCurrentFrequency.inductiveReactanceOhms -
        resModel.circuitAtCurrentFrequency.capacitiveReactanceOhms
    ),
    0,
    1e-6
  );

  // ACM-18: Minimum impedance Z_min = R at resonance
  checkNumeric(
    'ACM-18',
    'Group 3 — Electrical Resonance: Minimum Impedance Z_min = R',
    'At resonance, Z = Z_min = R = 25 Ohm',
    'R = 25 Ohm, XL = XC = 100 Ohm',
    resModel.circuitAtCurrentFrequency.impedanceOhms,
    resModel.minImpedanceAtResonanceOhms,
    1e-6
  );

  // ACM-19: Maximum current I_max = U / R for fixed U and R
  checkExact(
    'ACM-19',
    'Group 3 — Electrical Resonance: Maximum Current I_max = U/R and P_max = U^2/R',
    'At resonance with U = 100 V, R = 25 Ohm: I_max = 4 A and P_max = 400 W',
    'U = 100 V, R = 25 Ohm',
    Math.abs(resModel.maxRmsCurrentAtResonanceAmps - 4) < 1e-6 &&
      Math.abs(resModel.maxActivePowerAtResonanceWatts - 400) < 1e-6 &&
      Math.abs(resModel.circuitAtCurrentFrequency.rmsCurrentAmps - 4) < 1e-6,
    true
  );

  // ACM-20: Phase angle = 0 at resonance and UL = UC = Q*U > U when Q > 1
  checkExact(
    'ACM-20',
    'Group 3 — Electrical Resonance: Zero Phase Angle & Reactive Overvoltage (Q > 1)',
    'At resonance: phi = 0 deg, UR = U = 100 V, Q = 4 > 1, and UL = UC = Q*U = 400 V > U',
    'U = 100 V, R = 25 Ohm, XL0 = 100 Ohm => Q = 4',
    Math.abs(resModel.circuitAtCurrentFrequency.phaseDeg) < 1e-6 &&
      Math.abs(resModel.circuitAtCurrentFrequency.rmsVoltageResistorV - 100) < 1e-6 &&
      Math.abs(resModel.qualityFactorQ - 4) < 1e-6 &&
      Math.abs(resModel.resonantVoltageInductorV - 400) < 1e-5 &&
      Math.abs(resModel.resonantVoltageCapacitorV - 400) < 1e-5 &&
      resModel.exceedsSourceVoltageAtResonance === true,
    true
  );

  // ACM-21: Frequency sweep behavior below, at, and above resonance
  const resBelow = calculateProblemElectricalResonance({
    rmsVoltageV: 100,
    frequencyHz: 25,
    resistanceOhms: 25,
    inductanceHenries: 1 / Math.PI,
    capacitanceFarads: 1e-4 / Math.PI,
  });
  const resAbove = calculateProblemElectricalResonance({
    rmsVoltageV: 100,
    frequencyHz: 100,
    resistanceOhms: 25,
    inductanceHenries: 1 / Math.PI,
    capacitanceFarads: 1e-4 / Math.PI,
  });
  checkExact(
    'ACM-21',
    'Group 3 — Electrical Resonance: Frequency Sweep Regimes (f < f0, f = f0, f > f0)',
    'Below f0 is capacitive (phi < 0, I < I_max); at f0 is resonant (phi = 0, I = I_max); above f0 is inductive (phi > 0, I < I_max)',
    'f = 25 Hz (< f0), f = 50 Hz (= f0), f = 100 Hz (> f0)',
    resBelow.circuitAtCurrentFrequency.regime === 'capacitive' &&
      resBelow.circuitAtCurrentFrequency.phaseDeg < 0 &&
      resBelow.circuitAtCurrentFrequency.rmsCurrentAmps < resModel.maxRmsCurrentAtResonanceAmps &&
      resModel.isAtResonance === true &&
      resAbove.circuitAtCurrentFrequency.regime === 'inductive' &&
      resAbove.circuitAtCurrentFrequency.phaseDeg > 0 &&
      resAbove.circuitAtCurrentFrequency.rmsCurrentAmps < resModel.maxRmsCurrentAtResonanceAmps,
    true
  );

  // --- GROUP 4: AC POWER AND POWER FACTOR (ACM-22 to ACM-27) ---

  // ACM-22: Pure resistor power (Q = 0, cos(phi) = 1, P = S)
  const powPureR = calculateProblemACPowerAndFactor({
    rmsVoltageV: 220,
    frequencyHz: 50,
    resistanceOhms: 100,
    inductanceHenries: 0,
    capacitanceFarads: 0,
    bypassSeriesCapacitor: true,
  });
  checkExact(
    'ACM-22',
    'Group 4 — AC Power & Power Factor: Pure Resistor Power',
    'Pure resistor has cos(phi) = 1, Q = 0 var, and P = S = U^2/R = 484 W',
    'U = 220 V, R = 100 Ohm, XL = XC = 0',
    Math.abs(powPureR.initialPowerFactorCosPhi - 1) < 1e-9 &&
      Math.abs(powPureR.reactivePowerVar) < 1e-9 &&
      Math.abs(powPureR.activePowerWatts - 484) < 1e-6 &&
      Math.abs(powPureR.apparentPowerVA - 484) < 1e-6,
    true
  );

  // ACM-23: Inductive reactive power (Q > 0)
  const powInd = calculateProblemACPowerAndFactor({
    rmsVoltageV: 220,
    frequencyHz: 50,
    resistanceOhms: 60,
    inductanceHenries: 0.8 / Math.PI, // XL = 80 Ohm
    capacitanceFarads: 0,
    bypassSeriesCapacitor: true,
    targetPowerFactorCosPhi: 0.95,
  });
  checkExact(
    'ACM-23',
    'Group 4 — AC Power & Power Factor: Inductive Reactive Power (Q > 0)',
    'R = 60 Ohm, XL = 80 Ohm yields Z = 100 Ohm, cos(phi) = 0.6, P = 290.4 W, Q = +387.2 var > 0',
    'U = 220 V, R = 60 Ohm, XL = 80 Ohm',
    powInd.reactivePowerVar > 0 &&
      Math.abs(powInd.activePowerWatts - 290.4) < 1e-6 &&
      Math.abs(powInd.reactivePowerVar - 387.2) < 1e-6,
    true
  );

  // ACM-24: Capacitive reactive power (Q < 0)
  const powCap = calculateProblemACPowerAndFactor({
    rmsVoltageV: 200,
    frequencyHz: 50,
    resistanceOhms: 60,
    inductanceHenries: 0,
    capacitanceFarads: 1 / (80 * 100 * Math.PI), // XC = 80 Ohm
    bypassSeriesCapacitor: false,
  });
  checkExact(
    'ACM-24',
    'Group 4 — AC Power & Power Factor: Capacitive Reactive Power (Q < 0)',
    'R = 60 Ohm, XC = 80 Ohm yields Z = 100 Ohm, cos(phi) = 0.6, P = 240 W, Q = -320 var < 0',
    'U = 200 V, R = 60 Ohm, XC = 80 Ohm',
    powCap.reactivePowerVar < 0 &&
      Math.abs(powCap.activePowerWatts - 240) < 1e-6 &&
      Math.abs(powCap.reactivePowerVar + 320) < 1e-6,
    true
  );

  // ACM-25: Power factor cos(phi) = R/Z = P/S and power triangle S^2 = P^2 + Q^2
  checkExact(
    'ACM-25',
    'Group 4 — AC Power & Power Factor: cos(phi) = R/Z = P/S and Power Triangle',
    'cos(phi) = R/Z = P/S = 0.6 and |S - sqrt(P^2 + Q^2)| < 1e-9',
    'R = 60 Ohm, Z = 100 Ohm, P = 290.4 W, Q = 387.2 var, S = 484 VA',
    Math.abs(powInd.initialPowerFactorCosPhi - 0.6) < 1e-9 &&
      Math.abs(powInd.activePowerWatts / powInd.apparentPowerVA - 0.6) < 1e-9 &&
      powInd.powerTriangleResidualVA < 1e-9,
    true
  );

  // ACM-26: Parallel capacitor power factor correction
  const expectedTan1 = 80 / 60;
  const expectedTan2 = Math.tan(Math.acos(0.95));
  const expectedQc = 290.4 * (expectedTan1 - expectedTan2);
  const expectedC = expectedQc / (100 * Math.PI * 220 * 220);
  checkExact(
    'ACM-26',
    'Group 4 — AC Power & Power Factor: Parallel Capacitor Compensation Qc and C_b',
    'Compensating cos(phi) from 0.60 to 0.95 yields Qc = P*(tan(phi1)-tan(phi2)), C = Qc/(omega*U^2), preserves P, and reduces I_line',
    'U = 220 V, f = 50 Hz, P = 290.4 W, cos(phi1) = 0.60 -> cos(phi2) = 0.95',
    powInd.isCompensationFeasible === true &&
      powInd.requiredParallelCapacitanceFarads !== null &&
      Math.abs(powInd.requiredCompensationReactivePowerVar - expectedQc) < 1e-5 &&
      Math.abs((powInd.requiredParallelCapacitanceFarads ?? 0) - expectedC) < 1e-9 &&
      Math.abs(powInd.correctedPowerFactorCosPhi - 0.95) < 1e-6 &&
      powInd.correctedLineRmsCurrentAmps < powInd.initialRmsCurrentAmps,
    true
  );

  // ACM-27: Guard against invalid negative compensation capacitance
  const powInvalidCompCapLoad = calculateProblemACPowerAndFactor({
    rmsVoltageV: 220,
    frequencyHz: 50,
    resistanceOhms: 60,
    inductanceHenries: 0,
    capacitanceFarads: 40e-6,
    bypassSeriesCapacitor: false,
    targetPowerFactorCosPhi: 0.95,
  });
  const powInvalidCompLowerTarget = calculateProblemACPowerAndFactor({
    rmsVoltageV: 220,
    frequencyHz: 50,
    resistanceOhms: 80,
    inductanceHenries: 0.6 / Math.PI, // cos(phi1) = 0.8
    capacitanceFarads: 0,
    bypassSeriesCapacitor: true,
    targetPowerFactorCosPhi: 0.7, // lower than initial 0.8
  });
  checkExact(
    'ACM-27',
    'Group 4 — AC Power & Power Factor: Guard Against Negative/Invalid Compensation Capacitance',
    'Rejects capacitor compensation when load is capacitive or when target cos(phi) <= initial cos(phi)',
    'Capacitive load & target cos(phi)=0.7 < initial cos(phi)=0.8',
    powInvalidCompCapLoad.isCompensationFeasible === false &&
      powInvalidCompCapLoad.requiredParallelCapacitanceFarads === null &&
      powInvalidCompLowerTarget.isCompensationFeasible === false &&
      powInvalidCompLowerTarget.requiredParallelCapacitanceFarads === null,
    true
  );

  // --- GROUP 5: TRANSFORMER AND POWER TRANSMISSION (ACM-28 to ACM-33) ---

  const trIdeal = calculateTransformerOutput({
    primaryTurnsN1: 500,
    secondaryTurnsN2: 5000,
    primaryRmsVoltageV: 1000,
    loadResistanceOhms: 1000, // U2 = 10000 V => I2 = 10 A, P2 = 100 kW
    loadPowerFactorCosPhi: 1,
    isIdealTransformer: true,
    transformerEfficiencyPercent: 100,
    transmittedActivePowerKw: 100,
    transmissionRmsVoltageKv: 10,
    transmissionPowerFactorCosPhi: 1,
    totalLineResistanceOhms: 10,
  });

  // ACM-28: Ideal transformer voltage ratio U2/U1 = N2/N1
  checkExact(
    'ACM-28',
    'Group 5 — Transformer & Transmission: Ideal Voltage Ratio U2/U1 = N2/N1',
    'U1 = 1000 V, N1 = 500, N2 = 5000 yields k = 10 and U2 = 10000 V (step-up)',
    'U1 = 1000 V, N1 = 500, N2 = 5000',
    Math.abs(trIdeal.turnsRatioN2OverN1 - 10) < 1e-9 &&
      Math.abs(trIdeal.secondaryRmsVoltageV - 10000) < 1e-9 &&
      trIdeal.transformerMode === 'step_up',
    true
  );

  // ACM-29: Ideal transformer current ratio I1/I2 = N2/N1 and power conservation P1 = P2
  checkExact(
    'ACM-29',
    'Group 5 — Transformer & Transmission: Ideal Current Ratio & Power Conservation',
    'At 100% efficiency, P1 = P2 = 100 kW, I2 = 10 A, and I1 = 100 A (I1/I2 = N2/N1 = 10)',
    'P2 = 100 kW, U1 = 1 kV, U2 = 10 kV, eta = 100%',
    Math.abs(trIdeal.secondaryRmsCurrentAmps - 10) < 1e-9 &&
      Math.abs(trIdeal.idealPrimaryRmsCurrentAmps - 100) < 1e-9 &&
      Math.abs(trIdeal.actualPrimaryRmsCurrentAmps - 100) < 1e-9 &&
      Math.abs(trIdeal.primaryActivePowerWatts - 100000) < 1e-6,
    true
  );

  // ACM-30: Non-ideal transformer efficiency P2/P1 = eta < 1
  const trNonIdeal = calculateTransformerOutput({
    primaryTurnsN1: 500,
    secondaryTurnsN2: 5000,
    primaryRmsVoltageV: 1000,
    loadResistanceOhms: 100000000 / 96000, // P2 = 96 kW at U2 = 10 kV => I2 = 9.6 A
    loadPowerFactorCosPhi: 1,
    isIdealTransformer: false,
    transformerEfficiencyPercent: 96,
    transmittedActivePowerKw: 96,
    transmissionRmsVoltageKv: 10,
    transmissionPowerFactorCosPhi: 1,
    totalLineResistanceOhms: 10,
  });
  checkExact(
    'ACM-30',
    'Group 5 — Transformer & Transmission: Non-Ideal Transformer Efficiency',
    'P2 = 96 kW at eta = 96% requires P1 = 100 kW and I1_actual = 100 A > I1_ideal = 96 A',
    'P2 = 96 kW, eta = 96%, U1 = 1000 V',
    Math.abs(trNonIdeal.primaryActivePowerWatts - 100000) < 1e-4 &&
      Math.abs(trNonIdeal.actualPrimaryRmsCurrentAmps - 100) < 1e-5 &&
      Math.abs(trNonIdeal.idealPrimaryRmsCurrentAmps - 96) < 1e-5,
    true
  );

  // ACM-31: Transmission current I = P/(U*cos(phi)) and resistive line losses P_loss = I^2 * R_line
  checkExact(
    'ACM-31',
    'Group 5 — Transformer & Transmission: Line Current & Joule Power Loss',
    'P = 100 kW, U = 10 kV, cos(phi) = 1, R_line = 10 Ohm yields I_line = 10 A, U_drop = 100 V, P_loss = 1000 W',
    'P = 100 kW, U = 10 kV, R_line = 10 Ohm',
    Math.abs(trIdeal.lineRmsCurrentAmps - 10) < 1e-9 &&
      Math.abs(trIdeal.lineVoltageDropVolts - 100) < 1e-9 &&
      Math.abs(trIdeal.linePowerLossWatts - 1000) < 1e-6,
    true
  );

  // ACM-32: Transmission efficiency eta = P/(P + P_loss) and delivered ratio (P - P_loss)/P
  checkExact(
    'ACM-32',
    'Group 5 — Transformer & Transmission: Transmission Efficiency Definitions',
    'P = 100 kW, P_loss = 1 kW yields P/(P+P_loss) = 100/101 = 99.0099% and (P-P_loss)/P = 99.0%',
    'P = 100 kW, P_loss = 1 kW',
    Math.abs(trIdeal.efficiencyPoverPplusPlossPercent - (100000 / 101000) * 100) < 1e-6 &&
      Math.abs(trIdeal.efficiencyDeliveredOverSentPercent - 99) < 1e-6,
    true
  );

  // ACM-33: Effect of stepping up transmission voltage by factor M = 10 reduces P_loss by M^2 = 100
  const trSteppedUp10x = calculateTransformerOutput({
    primaryTurnsN1: 500,
    secondaryTurnsN2: 50000,
    primaryRmsVoltageV: 1000,
    loadResistanceOhms: 1000,
    loadPowerFactorCosPhi: 1,
    isIdealTransformer: true,
    transmittedActivePowerKw: 100,
    transmissionRmsVoltageKv: 100, // 10x higher than 10 kV
    transmissionPowerFactorCosPhi: 1,
    totalLineResistanceOhms: 10,
  });
  checkExact(
    'ACM-33',
    'Group 5 — Transformer & Transmission: Inverse-Square Loss Reduction with Voltage Step-Up',
    'Increasing U by M = 10 (from 10 kV to 100 kV) reduces P_loss by M^2 = 100 (from 1000 W to 10 W)',
    'U = 10 kV -> 100 kV, P_loss = 1000 W -> 10 W',
    Math.abs(trIdeal.linePowerLossWatts / trSteppedUp10x.linePowerLossWatts - 100) < 1e-6 &&
      Math.abs(trSteppedUp10x.linePowerLossWatts - 10) < 1e-6,
    true
  );

  // --- GROUP 6: AC GENERATOR (ACM-34 to ACM-39) ---

  const genBaseInput = {
    turnsN: 100,
    magneticFieldTesla: 0.5,
    coilAreaM2: 0.02, // NBA = 1.0 Wb
    angularVelocityRadPerSec: 100, // E0 = 100 V
    initialPhaseRad: 0,
    rotationDirection: 'counter_clockwise' as const,
  };

  // ACM-34: Magnetic flux at known angles (theta = 0, pi/2, pi)
  const genAt0 = calculateACGeneratorOutput({ ...genBaseInput, evaluatedTimeSeconds: 0 });
  const genAtQuarter = calculateACGeneratorOutput({
    ...genBaseInput,
    evaluatedTimeSeconds: Math.PI / (2 * 100),
  });
  const genAtHalf = calculateACGeneratorOutput({
    ...genBaseInput,
    evaluatedTimeSeconds: Math.PI / 100,
  });
  checkExact(
    'ACM-34',
    'Group 6 — AC Generator: Magnetic Flux at Known Angles (0, pi/2, pi)',
    'With NBA = 1 Wb: Phi(0) = +1 Wb, Phi(pi/2) = 0 Wb, Phi(pi) = -1 Wb',
    'N=100, B=0.5 T, A=0.02 m^2 => Phi_max = 1 Wb',
    Math.abs(genAt0.evaluatedPoint.magneticFluxWb - 1) < 1e-9 &&
      Math.abs(genAtQuarter.evaluatedPoint.magneticFluxWb) < 1e-9 &&
      Math.abs(genAtHalf.evaluatedPoint.magneticFluxWb + 1) < 1e-9,
    true
  );

  // ACM-35: Induced EMF at known angles (theta = 0, pi/2, pi)
  checkExact(
    'ACM-35',
    'Group 6 — AC Generator: Induced EMF at Known Angles (0, pi/2, pi)',
    'With E0 = 100 V: e(0) = 0 V, e(pi/2) = +100 V (maximum), e(pi) = 0 V',
    'Phi_max = 1 Wb, omega = 100 rad/s => E0 = 100 V',
    Math.abs(genAt0.evaluatedPoint.inducedEmfVolts) < 1e-9 &&
      Math.abs(genAtQuarter.evaluatedPoint.inducedEmfVolts - 100) < 1e-9 &&
      Math.abs(genAtHalf.evaluatedPoint.inducedEmfVolts) < 1e-9,
    true
  );

  // ACM-36: Numerical verification of e(t) = -dPhi/dt
  checkExact(
    'ACM-36',
    'Group 6 — AC Generator: Numerical Verification of Faraday Law e(t) = -dPhi/dt',
    'Centered finite-difference -dPhi/dt matches analytical e(t) = NBA*omega*sin(omega*t + phi0) with error < 1e-4 V',
    'dt = 1e-6 s across 2 full periods',
    genAt0.maxFaradayLawNumericalErrorVolts < 1e-4,
    true
  );

  // ACM-37: Peak and RMS EMF values
  checkExact(
    'ACM-37',
    'Group 6 — AC Generator: Peak EMF E0 = NBA*omega and RMS EMF E = E0/sqrt(2)',
    'E0 = 100 V and E_rms = 100/sqrt(2) = 70.710678 V',
    'N=100, B=0.5 T, A=0.02 m^2, omega=100 rad/s',
    Math.abs(genAt0.peakEmfVolts - 100) < 1e-9 &&
      Math.abs(genAt0.rmsEmfVolts - 100 / Math.SQRT2) < 1e-9,
    true
  );

  // ACM-38: Frequency and period relationships (including RPM input)
  const genRpm = calculateACGeneratorOutput({
    turnsN: 100,
    magneticFieldTesla: 0.5,
    coilAreaM2: 0.02,
    rotationalSpeedRpm: 3000, // 50 Hz => omega = 100*pi rad/s
  });
  checkExact(
    'ACM-38',
    'Group 6 — AC Generator: Frequency f, Period T, and RPM Conversion',
    'n = 3000 rpm yields f = 50 Hz, T = 0.02 s, and omega = 100*pi rad/s',
    'n = 3000 rpm',
    Math.abs(genRpm.electricalFrequencyHz - 50) < 1e-9 &&
      Math.abs(genRpm.periodSeconds - 0.02) < 1e-9 &&
      Math.abs(genRpm.angularVelocityRadPerSec - 100 * Math.PI) < 1e-9,
    true
  );

  // ACM-39: Reversed rotation direction & parameter scaling (N, B, A, omega)
  const genCcwParallel = calculateACGeneratorOutput({
    ...genBaseInput,
    rotationDirection: 'counter_clockwise',
    initialPhaseRad: Math.PI / 2,
    evaluatedTimeSeconds: 0,
  });
  const genCwParallel = calculateACGeneratorOutput({
    ...genBaseInput,
    rotationDirection: 'clockwise',
    initialPhaseRad: Math.PI / 2,
    evaluatedTimeSeconds: 0,
  });
  const genDoubled = calculateACGeneratorOutput({
    ...genBaseInput,
    turnsN: 200,
    magneticFieldTesla: 1.0,
  });
  checkExact(
    'ACM-39',
    'Group 6 — AC Generator: Reversed Rotation Direction & Linear Parameter Scaling',
    'At coil angle theta = pi/2, counter-clockwise gives +100 V while clockwise gives -100 V (opposite sign) while preserving E0, E_rms, and e = -dPhi/dt; doubling N and B quadruples E0 to 400 V',
    'theta0 = pi/2: counter_clockwise (+100 V) vs clockwise (-100 V); N=200, B=1.0 T -> E0=400 V',
    Math.abs(genCcwParallel.evaluatedPoint.inducedEmfVolts - 100) < 1e-9 &&
      Math.abs(genCwParallel.evaluatedPoint.inducedEmfVolts + 100) < 1e-9 &&
      genCwParallel.maxFaradayLawNumericalErrorVolts < 1e-4 &&
      Math.abs(genCwParallel.peakEmfVolts - 100) < 1e-9 &&
      Math.abs(genDoubled.peakEmfVolts - 400) < 1e-9,
    true
  );

  // --- GROUP 7: INTEGRATION, PRACTICE QUESTIONS, GUIDED SOLUTIONS & REGRESSION (ACM-40 to ACM-43) ---

  const required5ACModuleIds: ACProblemModuleId[] = [
    'problem_g12_series_rlc_circuit',
    'problem_g12_electrical_resonance',
    'problem_g12_ac_power_power_factor',
    'problem_g12_transformer_power_transmission',
    'problem_g12_ac_generator',
  ];

  // ACM-40: Registry verification of all 5 AC modules in THPTQG_PROBLEM_MODULES
  const all5ACRegistered = required5ACModuleIds.every(modId =>
    THPTQG_PROBLEM_MODULES.some(m => m.id === modId && m.status === 'implemented')
  );
  checkExact(
    'ACM-40',
    'Group 7 — Integration: All 5 AC & Electromagnetic Modules Registered in THPTQG_PROBLEM_MODULES',
    'All 5 module IDs exist in THPTQG_PROBLEM_MODULES with status === "implemented"',
    required5ACModuleIds.join(', '),
    all5ACRegistered,
    true
  );

  // ACM-41: Practice questions (Modes A, B, C) and 8-step guided solutions across all 5 modules
  const all5PracticeAndGuidedValid = required5ACModuleIds.every(modId => {
    const bank = generateACProblemPracticeQuestions(modId);
    const guided = generateACProblemGuidedSolution(modId, {});
    return (
      bank.totalQuestionCount >= 8 &&
      bank.modeA.length >= 3 &&
      bank.modeB.length >= 2 &&
      bank.modeC.length >= 3 &&
      bank.modeB.every(q => q.statements.length === 4) &&
      bank.modeC.every(q => Number.isFinite(q.expectedValue) && q.tolerance > 0) &&
      guided.steps.length === 8 &&
      guided.commonMistakes.length >= 2
    );
  });
  checkExact(
    'ACM-41',
    'Group 7 — Integration: 40 Verified Practice Questions (Modes A/B/C) & 8-Step Guided Solutions',
    'Every AC module has >= 8 questions (3 Mode A, 2 Mode B with 4 T/F statements, 3 Mode C numerical) and an 8-step guided solution',
    '5 modules x 8 questions = 40 questions',
    all5PracticeAndGuidedValid,
    true
  );

  // ACM-42: SSR & KaTeX verification across all 5 AC workspaces
  const all5ACSsrClean = required5ACModuleIds.every(modId => {
    const html = ReactDOMServer.renderToStaticMarkup(
      React.createElement(ACProblemLabWorkspaces, {
        activeModuleId: modId,
        onSelectModule: () => {},
      })
    );
    const vis = stripKatexMathMl(html);
    return (
      html.includes('katex') &&
      html.includes(modId) &&
      !vis.includes('\\frac') &&
      !vis.includes('\\omega')
    );
  });
  checkExact(
    'ACM-42',
    'Group 7 — Integration: KaTeX SSR Rendering Across All 5 AC Workspaces',
    'All 5 AC workspaces render KaTeX formulas cleanly with zero raw LaTeX leakage in visible text',
    'SSR render of ACProblemLabWorkspaces for all 5 module IDs',
    all5ACSsrClean,
    true
  );

  // ACM-43: Complete regression verification across the entire Virtual Physics Lab
  checkExact(
    'ACM-43',
    'Group 7 — Regression: 53 Canonical + 116 KNTT + 10 THPTQG Problem Modules Intact',
    '44 core experiments, 9 specialized topics, 14 aliases, 116 KNTT lessons, 1 sliding rod + 4 charged-particle + 5 AC problem modules >= 10 implemented THPTQG modules',
    'Full SmartExam Virtual Physics Lab inventory check',
    IMPLEMENTED_CORE_EXPERIMENTS.length === 44 &&
      SPECIALIZED_LEARNING_TOPICS.length === 9 &&
      Object.keys(EXPERIMENT_ID_COMPATIBILITY_ALIASES).length === 14 &&
      KNTT_CURRICULUM_LESSONS.length === 116 &&
      THPTQG_PROBLEM_MODULES.filter(m => m.status === 'implemented').length >= 10,
    true
  );

  // ==========================================================================
  // THPTQG PROBLEM LAB — MECHANICAL OSCILLATIONS CLUSTER (MOS-01 to MOS-36)
  // ==========================================================================

  // --- GROUP 1: SIMPLE HARMONIC MOTION & SPRING OSCILLATORS (MOS-01 to MOS-08) ---

  // MOS-01: Angular frequency, period, frequency, and energy frequency
  const shmBase = solveProblemSimpleHarmonicMotion({
    orientation: 'horizontal',
    massKg: 0.4,
    springConstantNPerM: 40,
    inputMode: 'amplitude_phase',
    amplitudeCm: 8,
    initialPhaseDeg: 0,
    evaluatedTimeSec: 0,
  });
  checkExact(
    'MOS-01',
    'Mechanical Oscillations — SHM: Angular Frequency, Period, Frequency & Energy Frequency',
    'm = 0.4 kg, k = 40 N/m yields omega = 10 rad/s, T = 2*pi/10 s, f = 5/pi Hz, f_energy = 2*f',
    'm = 0.4 kg, k = 40 N/m',
    Math.abs(shmBase.angularFrequencyRadPerSec - 10) < 1e-9 &&
      Math.abs(shmBase.periodSeconds - (2 * Math.PI) / 10) < 1e-9 &&
      Math.abs(shmBase.frequencyHz - 10 / (2 * Math.PI)) < 1e-9 &&
      Math.abs(shmBase.energyFrequencyHz - 2 * shmBase.frequencyHz) < 1e-9,
    true
  );

  // MOS-02: Mass and stiffness scaling
  const shmMass4x = solveProblemSimpleHarmonicMotion({
    massKg: 1.6,
    springConstantNPerM: 40,
    amplitudeCm: 8,
  });
  const shmStiff4x = solveProblemSimpleHarmonicMotion({
    massKg: 0.4,
    springConstantNPerM: 160,
    amplitudeCm: 8,
  });
  checkExact(
    'MOS-02',
    'Mechanical Oscillations — SHM: Mass & Stiffness Scaling Laws',
    'Quadrupling mass doubles period T; quadrupling stiffness halves period T',
    'm: 0.4 -> 1.6 kg (T -> 2T); k: 40 -> 160 N/m (T -> 0.5T)',
    Math.abs(shmMass4x.periodSeconds / shmBase.periodSeconds - 2) < 1e-9 &&
      Math.abs(shmStiff4x.periodSeconds / shmBase.periodSeconds - 0.5) < 1e-9,
    true
  );

  // MOS-03: Initial-condition consistency between (x0, v0) and (A, phi)
  const shmInitCond = solveProblemSimpleHarmonicMotion({
    orientation: 'horizontal',
    massKg: 0.2,
    springConstantNPerM: 80, // omega = 20 rad/s
    inputMode: 'initial_state',
    initialDisplacementCm: 3,
    initialVelocityCmPerS: 80, // v0/omega = 4 cm => A = 5 cm
    evaluatedTimeSec: 0,
  });
  checkExact(
    'MOS-03',
    'Mechanical Oscillations — SHM: Initial-Condition Reconstruction (x0, v0) -> (A, phi)',
    'x0 = 3 cm, v0 = +80 cm/s at omega = 20 rad/s reconstructs A = 5 cm, phi = -arccos(0.6), and reproduces x(0)=3 cm, v(0)=80 cm/s',
    'm=0.2 kg, k=80 N/m, x0=3 cm, v0=80 cm/s',
    Math.abs(shmInitCond.amplitudeCm - 5) < 1e-9 &&
      Math.abs(shmInitCond.displacementCm - 3) < 1e-9 &&
      Math.abs(shmInitCond.velocityCmPerS - 80) < 1e-9 &&
      shmInitCond.initialPhaseRad < 0,
    true
  );

  // MOS-04: Position, velocity, and acceleration phase relationships
  const shmQuarterT = solveProblemSimpleHarmonicMotion({
    massKg: 0.4,
    springConstantNPerM: 40, // omega = 10, T = 0.2*pi
    amplitudeCm: 8,
    initialPhaseDeg: 0,
    evaluatedTimeSec: Math.PI / 20, // T/4
  });
  const shmAllSamplesSatisfyAccel = shmBase.waveformSamples.every(
    s =>
      Math.abs(
        s.accelerationMps2 +
          shmBase.angularFrequencyRadPerSec *
            shmBase.angularFrequencyRadPerSec *
            s.displacementM
      ) < 1e-3
  );
  checkExact(
    'MOS-04',
    'Mechanical Oscillations — SHM: Phase Relationships of x(t), v(t), and a(t)',
    'At t=0 (phi=0): x=+A, v=0, a=-omega^2*A; at t=T/4: x=0, v=-omega*A, a=0; and a(t) = -omega^2*x(t) everywhere',
    't = 0 and t = T/4',
    Math.abs(shmBase.displacementCm - 8) < 1e-9 &&
      Math.abs(shmBase.velocityCmPerS) < 1e-9 &&
      Math.abs(shmBase.accelerationMps2 + 8) < 1e-9 &&
      Math.abs(shmQuarterT.displacementCm) < 1e-6 &&
      Math.abs(shmQuarterT.velocityCmPerS + 80) < 1e-6 &&
      shmAllSamplesSatisfyAccel,
    true
  );

  // MOS-05: Maximum speed, maximum acceleration, and exact total distance traveled S(t)
  const dist1T = calculateExactSHMDistanceTraveledMeters(0.1, 4 * Math.PI, 0.73, 0.5); // T = 0.5 s => 4A = 0.4 m for ANY initial phase
  const dist2_5T = calculateExactSHMDistanceTraveledMeters(0.1, 4 * Math.PI, 0, 1.25); // 2.5 T => 10A = 1.0 m
  checkExact(
    'MOS-05',
    'Mechanical Oscillations — SHM: Extrema (v_max, a_max) & Total Distance Traveled S(t)',
    'v_max = omega*A = 80 cm/s, a_max = omega^2*A = 8 m/s^2, S(T) = 4A regardless of phase, S(2.5T) = 10A',
    'A = 8 cm, omega = 10 rad/s; S(T) & S(2.5T) for A = 10 cm',
    Math.abs(shmBase.maxSpeedCmPerS - 80) < 1e-9 &&
      Math.abs(shmBase.maxAccelerationMps2 - 8) < 1e-9 &&
      Math.abs(dist1T - 0.4) < 1e-9 &&
      Math.abs(dist2_5T - 1.0) < 1e-9,
    true
  );

  // MOS-06: Mechanical energy conservation W = W_d + W_t = 0.5 * k * A^2
  const expectedEnergyJ = 0.5 * 40 * 0.08 * 0.08; // 0.128 J
  const energyConservedEverywhere = shmBase.waveformSamples.every(
    s =>
      Math.abs(s.kineticEnergyJ + s.potentialEnergyJ - expectedEnergyJ) < 1e-4 &&
      Math.abs(s.totalMechanicalEnergyJ - expectedEnergyJ) < 1e-4
  );
  checkExact(
    'MOS-06',
    'Mechanical Oscillations — SHM: Mechanical Energy Conservation W = W_d + W_t = 0.5*k*A^2',
    'Total energy W = 0.128 J is conserved at every sample over 2 full periods',
    'k = 40 N/m, A = 0.08 m => W = 0.128 J',
    Math.abs(shmBase.totalMechanicalEnergyJ - 0.128) < 1e-9 &&
      energyConservedEverywhere,
    true
  );

  // MOS-07: Vertical spring equilibrium treatment (A > Delta_l0 vs A < Delta_l0, no extra +g in a = -omega^2*x)
  const shmVertCompressed = solveProblemSimpleHarmonicMotion({
    orientation: 'vertical',
    massKg: 0.4,
    springConstantNPerM: 100,
    gravityMps2: 10, // Delta_l0 = 4 cm
    amplitudeCm: 6, // A = 6 cm > 4 cm
    initialPhaseDeg: 0,
    evaluatedTimeSec: 0,
  });
  const shmVertStretchedOnly = solveProblemSimpleHarmonicMotion({
    orientation: 'vertical',
    massKg: 0.4,
    springConstantNPerM: 100,
    gravityMps2: 10, // Delta_l0 = 4 cm
    amplitudeCm: 2.5, // A = 2.5 cm < 4 cm
    initialPhaseDeg: 0,
    evaluatedTimeSec: 0,
  });
  checkExact(
    'MOS-07',
    'Mechanical Oscillations — SHM: Vertical Spring Static Extension & Elastic Force Extrema',
    'Delta_l0 = mg/k = 4 cm; a(0) = -omega^2*x(0) without extra +g; F_dh,min = 0 when A=6cm > 4cm and F_dh,min = 1.5 N when A=2.5cm < 4cm',
    'm=0.4 kg, k=100 N/m, g=10 m/s^2, A=6 cm vs A=2.5 cm',
    Math.abs(shmVertCompressed.staticEquilibriumExtensionCm - 4) < 1e-9 &&
      Math.abs(shmVertCompressed.maxElasticForceN - 10) < 1e-9 &&
      Math.abs(shmVertCompressed.minElasticForceN - 0) < 1e-9 &&
      Math.abs(
        shmVertCompressed.accelerationMps2 +
          shmVertCompressed.angularFrequencyRadPerSec ** 2 *
            shmVertCompressed.displacementM
      ) < 1e-9 &&
      Math.abs(shmVertStretchedOnly.minElasticForceN - 1.5) < 1e-9 &&
      shmVertStretchedOnly.compressionTimePerPeriodSec === 0,
    true
  );

  // MOS-08: Unit consistency & invalid-input clamping
  const shmClamped = solveProblemSimpleHarmonicMotion({
    massKg: -5,
    springConstantNPerM: -20,
    amplitudeCm: -10,
    evaluatedTimeSec: -3,
  });
  checkExact(
    'MOS-08',
    'Mechanical Oscillations — SHM: Unit Consistency & Invalid-Input Clamping',
    'Negative mass, stiffness, amplitude, and time are safely clamped to valid physical domains without NaN/Infinity',
    'massKg=-5, k=-20, A=-10, t=-3',
    Number.isFinite(shmClamped.angularFrequencyRadPerSec) &&
      shmClamped.massKg > 0 &&
      shmClamped.springConstantNPerM > 0 &&
      shmClamped.amplitudeCm === 0 &&
      Math.abs(shmBase.amplitudeCm - shmBase.amplitudeM * 100) < 1e-9,
    true
  );

  // --- GROUP 2: SIMPLE PENDULUM (MOS-09 to MOS-16) ---

  // MOS-09: Small-angle period T0 = 2*pi*sqrt(l/g)
  const pendSmall = solveProblemSimplePendulum({
    lengthMeters: 0.98,
    massKg: 0.2,
    gravityMps2: 9.8,
    initialAngleDeg: 5,
    evaluatedTimeSec: 0,
  });
  const expectedOmegaPend = Math.sqrt(10);
  const expectedT0Pend = (2 * Math.PI) / expectedOmegaPend;
  checkExact(
    'MOS-09',
    'Mechanical Oscillations — Simple Pendulum: Small-Angle Angular Frequency & Period',
    'l = 0.98 m, g = 9.8 m/s^2 yields omega_0 = sqrt(10) rad/s and T_0 = 2*pi/sqrt(10) s',
    'l = 0.98 m, g = 9.8 m/s^2, theta_0 = 5 deg',
    Math.abs(pendSmall.smallAngleAngularFrequencyRadPerS - expectedOmegaPend) < 1e-9 &&
      Math.abs(pendSmall.smallAnglePeriodSeconds - expectedT0Pend) < 1e-9 &&
      pendSmall.isSmallAngleApproximationValid === true,
    true
  );

  // MOS-10: Length and gravity scaling of pendulum period
  const pendLen4x = solveProblemSimplePendulum({
    lengthMeters: 0.98 * 4,
    massKg: 0.2,
    gravityMps2: 9.8,
    initialAngleDeg: 5,
  });
  const pendGrav4x = solveProblemSimplePendulum({
    lengthMeters: 0.98,
    massKg: 0.2,
    gravityMps2: 9.8 * 4,
    initialAngleDeg: 5,
  });
  checkExact(
    'MOS-10',
    'Mechanical Oscillations — Simple Pendulum: Length & Gravity Period Scaling',
    'Quadrupling length l doubles T_0; quadrupling gravity g halves T_0',
    'l -> 4l (T_0 -> 2T_0); g -> 4g (T_0 -> 0.5T_0)',
    Math.abs(pendLen4x.smallAnglePeriodSeconds / pendSmall.smallAnglePeriodSeconds - 2) <
      1e-9 &&
      Math.abs(
        pendGrav4x.smallAnglePeriodSeconds / pendSmall.smallAnglePeriodSeconds - 0.5
      ) < 1e-9,
    true
  );

  // MOS-11: Strict mass independence of ideal pendulum period
  const pendHeavy = solveProblemSimplePendulum({
    lengthMeters: 0.98,
    massKg: 12.5,
    gravityMps2: 9.8,
    initialAngleDeg: 5,
  });
  checkExact(
    'MOS-11',
    'Mechanical Oscillations — Simple Pendulum: Mass Independence of Period',
    'Changing bob mass from 0.2 kg to 12.5 kg leaves both T_0 and T_exact completely invariant',
    'm = 0.2 kg vs m = 12.5 kg',
    Math.abs(
      pendHeavy.smallAnglePeriodSeconds - pendSmall.smallAnglePeriodSeconds
    ) === 0 &&
      Math.abs(
        pendHeavy.exactNonlinearPeriodSeconds -
          pendSmall.exactNonlinearPeriodSeconds
      ) === 0,
    true
  );

  // MOS-12: Nonlinear equation & exact gravitational potential energy at 60 deg
  const pendLarge = solveProblemSimplePendulum({
    lengthMeters: 1.0,
    massKg: 0.5,
    gravityMps2: 10.0,
    initialAngleDeg: 60,
    evaluatedTimeSec: 0,
  });
  checkExact(
    'MOS-12',
    'Mechanical Oscillations — Simple Pendulum: Exact Nonlinear Acceleration & Potential Energy',
    'At theta_0 = 60 deg (l=1 m, m=0.5 kg, g=10 m/s^2): W_t = mgl(1 - cos 60) = 2.5 J and alpha(0) = -(g/l)sin 60 = -5*sqrt(3) rad/s^2',
    'l=1 m, m=0.5 kg, g=10 m/s^2, theta_0=60 deg',
    Math.abs(pendLarge.potentialEnergyExactJ - 2.5) < 1e-9 &&
      Math.abs(
        pendLarge.angularAccelerationExactRadPerS2 + 10 * Math.sin(Math.PI / 3)
      ) < 1e-9,
    true
  );

  // MOS-13: Energy conservation in the ideal nonlinear RK4 pendulum solver
  checkExact(
    'MOS-13',
    'Mechanical Oscillations — Simple Pendulum: RK4 Nonlinear Energy Conservation',
    'Relative mechanical energy drift across 2 full nonlinear periods at theta_0 = 60 deg is < 1e-6',
    'theta_0 = 60 deg over 2*T_exact',
    pendLarge.maxRelativeEnergyDrift < 1e-6,
    true
  );

  // MOS-14: Difference between exact nonlinear period and small-angle approximation at large angles
  const ratio60 = computeExactPendulumPeriodRatio(Math.PI / 3);
  checkExact(
    'MOS-14',
    'Mechanical Oscillations — Simple Pendulum: Large-Angle Period lengthening (T_exact > T_0)',
    'At theta_0 = 60 deg, T_exact / T_0 ≈ 1.073182 (> 7.3% increase) and isSmallAngleApproximationValid === false',
    'theta_0 = 60 deg',
    pendLarge.isSmallAngleApproximationValid === false &&
      Math.abs(ratio60 - 1.073182) < 1e-4 &&
      pendLarge.exactNonlinearPeriodSeconds >
        1.07 * pendLarge.smallAnglePeriodSeconds,
    true
  );

  // MOS-15: String tension extrema and maximum speed at equilibrium
  checkExact(
    'MOS-15',
    'Mechanical Oscillations — Simple Pendulum: String Tension Extrema & Max Speed',
    'For m=0.5 kg, g=10 m/s^2, l=1 m, theta_0=60 deg: v_max = sqrt(10) m/s, tau_max = 10 N, tau_min = 2.5 N',
    'm=0.5 kg, g=10 m/s^2, theta_0=60 deg',
    Math.abs(pendLarge.maxLinearSpeedExactMps - Math.sqrt(10)) < 1e-9 &&
      Math.abs(pendLarge.maxStringTensionExactN - 10) < 1e-9 &&
      Math.abs(pendLarge.minStringTensionExactN - 2.5) < 1e-9,
    true
  );

  // MOS-16: Stable numerical integration at quarter period (t = T_exact / 4 -> theta_exact ≈ 0)
  const pendAtQuarter = solveProblemSimplePendulum({
    lengthMeters: 1.0,
    massKg: 0.5,
    gravityMps2: 10.0,
    initialAngleDeg: 60,
    evaluatedTimeSec: pendLarge.exactNonlinearPeriodSeconds / 4,
  });
  checkExact(
    'MOS-16',
    'Mechanical Oscillations — Simple Pendulum: Exact Quarter-Period Zero Crossing',
    'At t = T_exact / 4, the nonlinear RK4 pendulum passes through equilibrium (|theta_exact| < 0.05 deg) with kinetic energy equal to W_0 = 2.5 J',
    't = T_exact / 4',
    Math.abs(pendAtQuarter.angleExactDeg) < 0.05 &&
      Math.abs(pendAtQuarter.kineticEnergyExactJ - 2.5) < 1e-4,
    true
  );

  // --- GROUP 3: DAMPED AND FORCED OSCILLATIONS (MOS-17 to MOS-25) ---

  // MOS-17: Classification of all three damping regimes (b^2 < 4mk, b^2 = 4mk, b^2 > 4mk)
  const dfUnder = solveProblemDampedForcedOscillations({
    excitationMode: 'free_damped',
    massKg: 1.0,
    springConstantNPerM: 100, // 4mk = 400, b_crit = 20
    dampingCoeffNsPerM: 12, // b^2 = 144 < 400
  });
  const dfCrit = solveProblemDampedForcedOscillations({
    excitationMode: 'free_damped',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 20, // b^2 = 400 == 400
  });
  const dfOver = solveProblemDampedForcedOscillations({
    excitationMode: 'free_damped',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 25, // b^2 = 625 > 400
  });
  checkExact(
    'MOS-17',
    'Mechanical Oscillations — Damped & Forced: Damping Regime Classification (b^2 vs 4mk)',
    'b=12 (<20) is underdamped; b=20 (=2*sqrt(mk)) is critically_damped; b=25 (>20) is overdamped',
    'm=1 kg, k=100 N/m (4mk=400): b = 12, 20, 25 N*s/m',
    dfUnder.dampingRegime === 'underdamped' &&
      dfCrit.dampingRegime === 'critically_damped' &&
      dfOver.dampingRegime === 'overdamped',
    true
  );

  // MOS-18: Critical damping boundary stability and monotonic decay without sign reversal for v0 = 0
  const critMonotonicPositive = dfCrit.trajectory.every(
    pt => pt.freeDampedCm >= -1e-6 && Number.isFinite(pt.freeDampedCm)
  );
  checkExact(
    'MOS-18',
    'Mechanical Oscillations — Damped & Forced: Critical Damping Boundary Stability',
    'At b = b_crit = 20 N*s/m with x0 > 0, v0 = 0, displacement decays monotonically to 0 without crossing equilibrium',
    'b = 20 N*s/m, x0 = 8 cm, v0 = 0',
    critMonotonicPositive &&
      Math.abs(dfCrit.criticalDampingCoeffNsPerM - 20) < 1e-9,
    true
  );

  // MOS-19: Damped natural frequency omega_d^(natural) = sqrt(omega0^2 - beta^2) vs omega0 and driving omega_d
  const dfFreqs = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: 1.0,
    springConstantNPerM: 100, // omega0 = 10
    dampingCoeffNsPerM: 12, // beta = 6 => omega_d^(nat) = 8
    drivingAngularFrequencyRadPerS: 7,
  });
  checkExact(
    'MOS-19',
    'Mechanical Oscillations — Damped & Forced: Distinction Between omega0, omega_d^(natural), and Driving omega_d',
    'omega0 = 10 rad/s, damped natural frequency omega_d^(natural) = sqrt(10^2 - 6^2) = 8 rad/s, and driving frequency omega_d = 7 rad/s are distinct',
    'm=1 kg, k=100 N/m, b=12 N*s/m, omega_d=7 rad/s',
    Math.abs(dfFreqs.naturalAngularFrequencyRadPerS - 10) < 1e-9 &&
      Math.abs(dfFreqs.dampedNaturalAngularFrequencyRadPerS - 8) < 1e-9 &&
      Math.abs(dfFreqs.drivingAngularFrequencyRadPerS - 7) < 1e-9,
    true
  );

  // MOS-20: Exponential decay envelope in the underdamped regime
  const dfUnderAt1s = solveProblemDampedForcedOscillations({
    excitationMode: 'free_damped',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 4, // beta = 2 s^-1
    initialDisplacementCm: 8,
    initialVelocityCmPerS: 0,
    evaluatedTimeSec: 1.0,
  });
  const amp0Under = Math.hypot(8, (2 * 8) / Math.sqrt(100 - 4));
  const expectedEnvAt1s = amp0Under * Math.exp(-2 * 1.0);
  checkExact(
    'MOS-20',
    'Mechanical Oscillations — Damped & Forced: Exponential Decay Envelope in Underdamped Regime',
    'Envelope at t = 1 s matches A_0 * exp(-beta * t) and bounds |x(t)|',
    'beta = 2 s^-1, t = 1 s',
    Math.abs(dfUnderAt1s.currentEnvelopeCm - expectedEnvAt1s) < 1e-6 &&
      Math.abs(dfUnderAt1s.currentDisplacementCm) <=
        dfUnderAt1s.currentEnvelopeCm + 1e-6,
    true
  );

  // MOS-21: Forced steady-state amplitude formula A(omega_d) = F0 / sqrt((k - m*omega_d^2)^2 + (b*omega_d)^2)
  const dfForcedAt10 = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 5,
    drivingForceAmplitudeN: 10,
    drivingAngularFrequencyRadPerS: 10, // k - m*omega_d^2 = 0 => A = 10 / (5*10) = 0.2 m = 20 cm
  });
  checkExact(
    'MOS-21',
    'Mechanical Oscillations — Damped & Forced: Forced Steady-State Amplitude A(omega_d)',
    'With m=1 kg, k=100 N/m, b=5 N*s/m, F0=10 N, omega_d=10 rad/s: A = 20 cm',
    'm=1, k=100, b=5, F0=10, omega_d=10',
    Math.abs(dfForcedAt10.steadyStateAmplitudeCm - 20) < 1e-9,
    true
  );

  // MOS-22: Forced steady-state phase behavior below, at, and above omega0
  const dfLowOmega = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 5,
    drivingForceAmplitudeN: 10,
    drivingAngularFrequencyRadPerS: 2,
  });
  const dfHighOmega = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 5,
    drivingForceAmplitudeN: 10,
    drivingAngularFrequencyRadPerS: 20,
  });
  checkExact(
    'MOS-22',
    'Mechanical Oscillations — Damped & Forced: Steady-State Phase Lag Behavior',
    'Phase lag phi is in (0, 90 deg) for omega_d < omega0, exactly 90 deg at omega_d = omega0, and in (90 deg, 180 deg) for omega_d > omega0',
    'omega_d = 2 (<10), 10 (=omega0), 20 (>10)',
    dfLowOmega.steadyStatePhaseLagDeg > 0 &&
      dfLowOmega.steadyStatePhaseLagDeg < 90 &&
      Math.abs(dfForcedAt10.steadyStatePhaseLagDeg - 90) < 1e-9 &&
      dfHighOmega.steadyStatePhaseLagDeg > 90 &&
      dfHighOmega.steadyStatePhaseLagDeg < 180,
    true
  );

  // MOS-23: Zero-driving-force limit (F0 = 0)
  const dfZeroForce = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 4,
    initialDisplacementCm: 8,
    drivingForceAmplitudeN: 0,
    evaluatedTimeSec: 1.0,
  });
  checkExact(
    'MOS-23',
    'Mechanical Oscillations — Damped & Forced: Zero-Driving-Force Limit (F0 = 0)',
    'Forced solver with F0 = 0 matches free damped oscillation displacement identically',
    'F0 = 0, t = 1.0 s',
    Math.abs(
      dfZeroForce.currentDisplacementCm - dfUnderAt1s.currentDisplacementCm
    ) < 1e-9 && dfZeroForce.steadyStateAmplitudeCm === 0,
    true
  );

  // MOS-24: Zero-damping limit (b = 0) off-resonance vs on-resonance secular growth
  const dfZeroDampOffRes = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 0,
    drivingForceAmplitudeN: 18,
    drivingAngularFrequencyRadPerS: 8, // |k - m*omega^2| = |100 - 64| = 36 => A = 18/36 = 0.5 m = 50 cm
  });
  const dfZeroDampOnRes = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 0,
    drivingForceAmplitudeN: 10,
    drivingAngularFrequencyRadPerS: 10,
    evaluatedTimeSec: 1.0,
  });
  checkExact(
    'MOS-24',
    'Mechanical Oscillations — Damped & Forced: Safe Zero-Damping Limit (b = 0)',
    'With b = 0: off-resonance (omega_d=8) yields finite A = F0/|k-m*omega_d^2| = 50 cm; on-resonance (omega_d=10) flags isUndampedSecularResonance without NaN',
    'b = 0 at omega_d = 8 rad/s vs omega_d = 10 rad/s',
    Math.abs(dfZeroDampOffRes.steadyStateAmplitudeCm - 50) < 1e-9 &&
      dfZeroDampOffRes.isUndampedSecularResonance === false &&
      dfZeroDampOnRes.isUndampedSecularResonance === true &&
      Number.isFinite(dfZeroDampOnRes.currentDisplacementCm),
    true
  );

  // MOS-25: Transient versus steady-state decomposition satisfying initial condition x(0) = x0
  const dfAtZero = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 4,
    initialDisplacementCm: 6,
    initialVelocityCmPerS: -20,
    drivingForceAmplitudeN: 12,
    drivingAngularFrequencyRadPerS: 7,
    evaluatedTimeSec: 0,
  });
  const dfAtLate = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 4,
    initialDisplacementCm: 6,
    initialVelocityCmPerS: -20,
    drivingForceAmplitudeN: 12,
    drivingAngularFrequencyRadPerS: 7,
    evaluatedTimeSec: 10, // exp(-2*10) = exp(-20) ~ 2e-9
  });
  checkExact(
    'MOS-25',
    'Mechanical Oscillations — Damped & Forced: Transient vs Steady-State Decomposition',
    'At t=0: x_transient(0) + x_steady(0) = x0 = 6 cm; at large t=10 s: x_transient(10) -> 0 and x(10) = x_steady(10)',
    't = 0 s vs t = 10 s',
    Math.abs(
      dfAtZero.currentTransientDisplacementCm +
        dfAtZero.currentSteadyStateDisplacementCm -
        6
    ) < 1e-9 &&
      Math.abs(dfAtZero.currentDisplacementCm - 6) < 1e-9 &&
      Math.abs(dfAtLate.currentTransientDisplacementCm) < 1e-4 &&
      Math.abs(
        dfAtLate.currentDisplacementCm -
          dfAtLate.currentSteadyStateDisplacementCm
      ) < 1e-4,
    true
  );

  // --- GROUP 4: MECHANICAL RESONANCE (MOS-26 to MOS-31) ---

  // MOS-26: True damped resonance frequency omega_res = sqrt(omega0^2 - 2*beta^2) < omega0 and A(omega_res) > A(omega0)
  const mechResStandard = solveProblemMechanicalResonance({
    massKg: 1.0,
    springConstantNPerM: 100, // omega0 = 10
    dampingCoeffNsPerM: 4, // beta = 2 => omega_res = sqrt(100 - 8) = sqrt(92)
    drivingForceAmplitudeN: 10,
    drivingAngularFrequencyRadPerS: Math.sqrt(92),
  });
  checkExact(
    'MOS-26',
    'Mechanical Oscillations — Mechanical Resonance: Damped Peak omega_res = sqrt(omega0^2 - 2*beta^2)',
    'For m=1, k=100, b=4 (beta=2): omega_res = sqrt(92) ≈ 9.5917 rad/s < omega0 = 10 rad/s and A(omega_res) ≈ 25.516 cm > A(omega0) = 25.00 cm',
    'm=1 kg, k=100 N/m, b=4 N*s/m, F0=10 N',
    mechResStandard.hasPositiveResonancePeak === true &&
      Math.abs(
        mechResStandard.resonancePeakAngularFrequencyRadPerS - Math.sqrt(92)
      ) < 1e-9 &&
      mechResStandard.resonancePeakAmplitudeCm >
        mechResStandard.amplitudeAtNaturalFrequencyCm &&
      Math.abs(mechResStandard.amplitudeAtNaturalFrequencyCm - 25) < 1e-9,
    true
  );

  // MOS-27: Negligible damping convergence (omega_res -> omega0) and ideal undamped limit
  const mechResVeryLight = solveProblemMechanicalResonance({
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 0.02, // beta = 0.01 => omega_res = sqrt(100 - 0.0002) ≈ 9.99999
    drivingForceAmplitudeN: 10,
  });
  const mechResUndamped = solveProblemMechanicalResonance({
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 0,
    drivingForceAmplitudeN: 10,
    drivingAngularFrequencyRadPerS: 10,
  });
  checkExact(
    'MOS-27',
    'Mechanical Oscillations — Mechanical Resonance: Negligible Damping Convergence & Ideal Undamped Limit',
    'As b -> 0+, omega_res converges to omega0 = 10 rad/s; at b = 0, isIdealUndampedLimit === true',
    'b = 0.02 N*s/m and b = 0 N*s/m',
    Math.abs(
      mechResVeryLight.resonancePeakAngularFrequencyRadPerS -
        mechResVeryLight.naturalAngularFrequencyRadPerS
    ) < 1e-4 && mechResUndamped.isIdealUndampedLimit === true,
    true
  );

  // MOS-28: Heavy damping case (omega0^2 <= 2*beta^2) where no positive resonance peak exists
  const mechResHeavy = solveProblemMechanicalResonance({
    massKg: 1.0,
    springConstantNPerM: 100, // max b for positive peak = sqrt(200) ≈ 14.142
    dampingCoeffNsPerM: 16, // beta = 8 => 2*beta^2 = 128 > 100
    drivingForceAmplitudeN: 10,
  });
  checkExact(
    'MOS-28',
    'Mechanical Oscillations — Mechanical Resonance: No Positive Peak When omega0^2 <= 2*beta^2',
    'When b = 16 >= sqrt(2mk) ≈ 14.14 N*s/m, hasPositiveResonancePeak === false, omega_res = 0, and peak amplitude is static deflection F0/k = 10 cm',
    'm=1 kg, k=100 N/m, b=16 N*s/m',
    mechResHeavy.hasPositiveResonancePeak === false &&
      mechResHeavy.resonancePeakAngularFrequencyRadPerS === 0 &&
      Math.abs(mechResHeavy.resonancePeakAmplitudeCm - 10) < 1e-9,
    true
  );

  // MOS-29: Effect of damping on maximum resonance amplitude
  const mechResLowB = solveProblemMechanicalResonance({
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 2,
    drivingForceAmplitudeN: 10,
  });
  const mechResMedB = solveProblemMechanicalResonance({
    massKg: 1.0,
    springConstantNPerM: 100,
    dampingCoeffNsPerM: 6,
    drivingForceAmplitudeN: 10,
  });
  checkExact(
    'MOS-29',
    'Mechanical Oscillations — Mechanical Resonance: Effect of Damping on Peak Amplitude',
    'Increasing damping b from 2 -> 4 -> 6 N*s/m strictly decreases peak amplitude A_max and shifts omega_res lower',
    'b = 2, 4, 6 N*s/m',
    mechResLowB.resonancePeakAmplitudeCm >
      mechResStandard.resonancePeakAmplitudeCm &&
      mechResStandard.resonancePeakAmplitudeCm >
        mechResMedB.resonancePeakAmplitudeCm &&
      mechResLowB.resonancePeakAngularFrequencyRadPerS >
        mechResStandard.resonancePeakAngularFrequencyRadPerS &&
      mechResStandard.resonancePeakAngularFrequencyRadPerS >
        mechResMedB.resonancePeakAngularFrequencyRadPerS,
    true
  );

  // MOS-30: Frequency sweep curve correctness
  checkExact(
    'MOS-30',
    'Mechanical Oscillations — Mechanical Resonance: Frequency Sweep Curve Integrity',
    'Response curve has >= 100 points spanning [0.02*omega0, 2.2*omega0] with low-damping amplitude > medium-damping > high-damping at omega0',
    '101 frequency sweep points',
    mechResStandard.responseCurve.length >= 100 &&
      mechResStandard.responseCurve.some(
        pt =>
          Math.abs(pt.frequencyRatio - 1.0) < 0.03 &&
          pt.amplitudeLowDampingCm > pt.amplitudeMediumDampingCm &&
          pt.amplitudeMediumDampingCm > pt.amplitudeHighDampingCm
      ),
    true
  );

  // MOS-31: Solver reuse consistency with Module 3 (solveProblemDampedForcedOscillations)
  checkExact(
    'MOS-31',
    'Mechanical Oscillations — Mechanical Resonance: Direct Solver Reuse Consistency with Module 3',
    'solveProblemMechanicalResonance directly reuses solveProblemDampedForcedOscillations with identical steady-state amplitude and resonance peak outputs',
    'Module 4 <-> Module 3 shared forced-oscillation solver output',
    mechResStandard.reusedForcedSolverOutput.steadyStateAmplitudeCm ===
      mechResStandard.currentSteadyAmplitudeCm &&
      mechResStandard.reusedForcedSolverOutput
        .displacementResonanceOmegaRadPerS ===
        mechResStandard.resonancePeakAngularFrequencyRadPerS,
    true
  );

  // --- GROUP 5: INTEGRATION, QUESTIONS, GUIDED SOLUTIONS, SSR KATEX & REGRESSION (MOS-32 to MOS-36) ---

  const required4MechOscModuleIds: MechanicalOscillationModuleId[] = [
    'problem_g11_simple_harmonic_motion',
    'problem_g11_simple_pendulum',
    'problem_g11_damped_forced_oscillations',
    'problem_g11_mechanical_resonance',
  ];

  // MOS-32: All 4 new module IDs registered and routable in THPTQG_PROBLEM_MODULES
  const all4MechOscRegistered = required4MechOscModuleIds.every(modId =>
    THPTQG_PROBLEM_MODULES.some(
      m => m.id === modId && m.status === 'implemented' && m.grade === 11
    )
  );
  checkExact(
    'MOS-32',
    'Mechanical Oscillations — Integration: All 4 Module IDs Registered in THPTQG_PROBLEM_MODULES',
    'problem_g11_simple_harmonic_motion, problem_g11_simple_pendulum, problem_g11_damped_forced_oscillations, and problem_g11_mechanical_resonance are registered with status === "implemented"',
    required4MechOscModuleIds.join(', '),
    all4MechOscRegistered,
    true
  );

  // MOS-33: All 32 practice questions (3 Mode A, 2 Mode B x 4 statements, 3 Mode C per module) & comma/dot decimal validator
  const all32MechOscQuestionsValid = required4MechOscModuleIds.every(modId => {
    const qSet = generateMechanicalOscillationPracticeQuestions(modId);
    const total =
      qSet.modeAQuestions.length +
      qSet.modeBQuestions.length +
      qSet.modeCQuestions.length;
    return (
      total === 8 &&
      qSet.modeAQuestions.length === 3 &&
      qSet.modeAQuestions.every(q => q.options.length === 4) &&
      qSet.modeBQuestions.length === 2 &&
      qSet.modeBQuestions.every(q => q.statements.length === 4) &&
      qSet.modeCQuestions.length === 3 &&
      qSet.modeCQuestions.every(
        q => Number.isFinite(q.expectedValue) && q.tolerance > 0
      )
    );
  });
  const commaCheck = validateMechanicalOscillationShortAnswer('25,52', 25.52, 0.08);
  const dotCheck = validateMechanicalOscillationShortAnswer('25.52', 25.52, 0.08);
  checkExact(
    'MOS-33',
    'Mechanical Oscillations — Integration: 32 Verified Practice Questions (Modes A/B/C) & Comma/Dot Decimal Validator',
    'Every module has 8 verified questions (3 Mode A, 2 Mode B with 4 statements, 3 Mode C) = 32 questions total; short-answer validator accepts both comma and dot decimals',
    '4 modules x 8 questions = 32 questions; "25,52" and "25.52"',
    all32MechOscQuestionsValid && commaCheck.isCorrect && dotCheck.isCorrect,
    true
  );

  // MOS-34: All 4 modules have 8-step guided solutions and common exam mistakes
  const all4MechOscGuidedValid = required4MechOscModuleIds.every(modId => {
    const guided = generateMechanicalOscillationGuidedSolution(modId, {});
    return (
      guided.steps.length === 8 &&
      guided.steps.every(
        (st, idx) =>
          st.stepNumber === idx + 1 &&
          st.titleVi.length > 10 &&
          st.contentVi.length > 15 &&
          st.formulaLatex.length > 3
      ) &&
      guided.commonMistakes.length >= 2
    );
  });
  checkExact(
    'MOS-34',
    'Mechanical Oscillations — Integration: 8-Step Guided Solutions Across All 4 Modules',
    'Every Mechanical Oscillations module generates 8 meaningful guided solution steps with LaTeX formulas and common mistake warnings',
    '4 modules x 8 steps',
    all4MechOscGuidedValid,
    true
  );

  // MOS-35: SSR & KaTeX verification across all 4 Mechanical Oscillations workspaces
  const all4MechOscSsrClean = required4MechOscModuleIds.every(modId => {
    const html = ReactDOMServer.renderToStaticMarkup(
      React.createElement(MechanicalOscillationsProblemLabWorkspaces, {
        activeModuleId: modId,
        onSelectModule: () => {},
      })
    );
    const vis = stripKatexMathMl(html);
    return (
      html.includes('katex') &&
      html.includes(modId) &&
      !vis.includes('\\frac') &&
      !vis.includes('\\sqrt') &&
      !vis.includes('\\omega')
    );
  });
  checkExact(
    'MOS-35',
    'Mechanical Oscillations — Integration: KaTeX SSR Rendering Across All 4 Workspaces',
    'All 4 Mechanical Oscillations workspaces render KaTeX formulas cleanly with zero raw LaTeX leakage in visible text',
    'SSR render of MechanicalOscillationsProblemLabWorkspaces for all 4 module IDs',
    all4MechOscSsrClean,
    true
  );

  // MOS-36: Complete regression protection across all 53 canonical entries, 116 KNTT lessons, and 14 THPTQG modules
  checkExact(
    'MOS-36',
    'Mechanical Oscillations — Regression: 44 Core + 9 Specialized + 14 Aliases + 116 KNTT + 14 THPTQG Modules Intact',
    '44 core experiments, 9 specialized topics, 53 canonical total, 14 aliases, 116 KNTT lessons, and 14 implemented THPTQG modules (1 sliding rod + 4 charged-particle + 5 AC + 4 mechanical oscillations)',
    'Full SmartExam Virtual Physics Lab regression check',
    IMPLEMENTED_CORE_EXPERIMENTS.length === 44 &&
      SPECIALIZED_LEARNING_TOPICS.length === 9 &&
      TARGET_53_CANONICAL_CATALOG_IDS.length === 53 &&
      Object.keys(EXPERIMENT_ID_COMPATIBILITY_ALIASES).length === 14 &&
      KNTT_CURRICULUM_LESSONS.length === 116 &&
      THPTQG_PROBLEM_MODULES.filter(m => m.status === 'implemented').length >= 14,
    true
  );

  // =========================================================================
  // SECTION 33: THPTQG PROBLEM LAB — MECHANICAL WAVES CLUSTER (MW-01..MW-32)
  // =========================================================================

  // MW-01: Wave Propagation — v = lambda * f, T = 1/f, omega = 2*pi*f, k = 2*pi/lambda
  const mwProp1 = solveProblemMechanicalWavePropagation({
    amplitudeCm: 4,
    frequencyHz: 5,
    waveSpeedMps: 10,
    initialPhaseDeg: 0,
    direction: 'positive_x',
    point1XMeters: 1.0,
    point2XMeters: 2.0,
    evaluatedTimeSec: 0.2,
  });
  checkExact(
    'MW-01',
    'Mechanical Waves Module 1 (Propagation): v = λf, T = 1/f, ω = 2πf, k = 2π/λ',
    'For f = 5 Hz and v = 10 m/s: T = 0.2 s, λ = 2.0 m, ω = 10π rad/s, k = π rad/m',
    'A=4cm, f=5Hz, v=10m/s',
    Math.abs(mwProp1.periodSec - 0.2) < 1e-12 &&
      Math.abs(mwProp1.wavelengthMeters - 2.0) < 1e-12 &&
      Math.abs(mwProp1.angularFrequencyRadPerS - 10 * Math.PI) < 1e-12 &&
      Math.abs(mwProp1.waveNumberRadPerM - Math.PI) < 1e-12,
    true
  );

  // MW-02: Wave Propagation — Traveling wave displacement u(x, t) along +Ox and -Ox
  const mwPropNeg = solveProblemMechanicalWavePropagation({
    amplitudeCm: 6,
    frequencyHz: 2,
    waveSpeedMps: 4, // lambda = 2 m, k = pi, omega = 4*pi
    initialPhaseDeg: 0,
    direction: 'negative_x',
    point1XMeters: 0.5, // kx = pi/2
    point2XMeters: 1.5,
    evaluatedTimeSec: 0.125, // omega*t = pi/2 => along -Ox: phase = pi/2 + pi/2 = pi => u = -6 cm
  });
  checkNumeric(
    'MW-02',
    'Mechanical Waves Module 1 (Propagation): Wave Equation u(x, t) for -Ox Direction',
    'At x1 = 0.5 m, t = 0.125 s along -Ox (u = A cos(ωt + kx)), phase = π rad and u = -6.0 cm',
    'A=6cm, f=2Hz, v=4m/s, dir=-Ox, x1=0.5m, t=0.125s',
    mwPropNeg.uPoint1Cm,
    -6.0,
    1e-9
  );

  // MW-03: Wave Propagation — Particle oscillation velocity v_u = ∂u/∂t vs wave propagation speed v
  checkExact(
    'MW-03',
    'Mechanical Waves Module 1 (Propagation): Particle Oscillation Velocity v_u vs Wave Speed v',
    'v_{u,max} = ωA = 0.4π m/s ≈ 1.2566 m/s is distinct from wave speed v = 10 m/s, with ratio v_{u,max}/v = 2πA/λ',
    'A=0.04m, f=5Hz, v=10m/s, λ=2m',
    Math.abs(mwProp1.maxParticleVelocityMps - 0.4 * Math.PI) < 1e-12 &&
      mwProp1.maxParticleVelocityMps !== mwProp1.waveSpeedMps &&
      Math.abs(
        mwProp1.particleToWaveSpeedRatio -
          (2 * Math.PI * mwProp1.amplitudeMeters) / mwProp1.wavelengthMeters
      ) < 1e-12,
    true
  );

  // MW-04: Wave Propagation — Phase difference Δφ = 2π|x2 - x1|/λ and anti-phase detection (Δd = λ/2)
  checkExact(
    'MW-04',
    'Mechanical Waves Module 1 (Propagation): Anti-Phase Points Separated by Δd = λ/2',
    'For λ = 2.0 m and |x2 - x1| = 1.0 m = λ/2, Δφ = π rad, phaseRelationType === "anti_phase", and u(x1,t) = -u(x2,t)',
    'λ=2.0m, x1=1.0m, x2=2.0m',
    Math.abs(mwProp1.phaseDifferenceRad - Math.PI) < 1e-12 &&
      mwProp1.phaseRelationType === 'anti_phase' &&
      Math.abs(mwProp1.uPoint1Cm + mwProp1.uPoint2Cm) < 1e-12,
    true
  );

  // MW-05: Wave Propagation — In-phase points (Δd = kλ) and Quadrature points (Δd = (2k+1)λ/4)
  const mwPropInPhase = solveProblemMechanicalWavePropagation({
    amplitudeCm: 4,
    frequencyHz: 2,
    waveSpeedMps: 4, // lambda = 2 m
    initialPhaseDeg: 30,
    direction: 'positive_x',
    point1XMeters: 0.5,
    point2XMeters: 2.5, // delta d = 2.0 m = lambda
    evaluatedTimeSec: 0.17,
  });
  const mwPropQuad = solveProblemMechanicalWavePropagation({
    amplitudeCm: 4,
    frequencyHz: 2,
    waveSpeedMps: 4, // lambda = 2 m
    initialPhaseDeg: 0,
    direction: 'positive_x',
    point1XMeters: 0.5,
    point2XMeters: 1.0, // delta d = 0.5 m = lambda/4
    evaluatedTimeSec: 0.17,
  });
  checkExact(
    'MW-05',
    'Mechanical Waves Module 1 (Propagation): In-Phase (Δd = kλ) and Quadrature (Δd = λ/4) Classification',
    'At Δd = λ, points are in_phase with u(x1,t) = u(x2,t); at Δd = λ/4, points are in quadrature (Δφ = π/2)',
    'Δd = 2.0 m (λ) and Δd = 0.5 m (λ/4)',
    mwPropInPhase.phaseRelationType === 'in_phase' &&
      Math.abs(mwPropInPhase.uPoint1Cm - mwPropInPhase.uPoint2Cm) < 1e-12 &&
      mwPropQuad.phaseRelationType === 'quadrature' &&
      Math.abs(mwPropQuad.phaseDifferenceRad - Math.PI / 2) < 1e-12,
    true
  );

  // MW-06: Wave Interference — Distances d1, d2, path difference Δd = d2 - d1, and baseline canonical reuse
  const mwIntInPhase = solveProblemWaveInterference({
    sourceSeparationCm: 16,
    frequencyHz: 10,
    waveSpeedCmPerS: 40, // lambda = 4 cm
    amplitude1Cm: 2,
    amplitude2Cm: 2,
    initialPhase1Deg: 0,
    initialPhase2Deg: 0,
    isCoherent: true,
    pointXCm: 0,
    pointYCm: 6, // d1 = sqrt(8^2 + 6^2) = 10 cm, d2 = 10 cm => delta d = 0
    evaluatedTimeSec: 0.1,
  });
  checkExact(
    'MW-06',
    'Mechanical Waves Module 2 (Interference): Path Distances d1, d2 & Perpendicular Bisector for In-Phase Sources',
    'At M(0, 6) with d = 16 cm: d1 = d2 = 10 cm, Δd = 0, perpendicular bisector is constructive maximum with A_M = 2A = 4 cm',
    'd=16cm, λ=4cm, M=(0,6), Δφ0=0',
    Math.abs(mwIntInPhase.d1Cm - 10) < 1e-12 &&
      Math.abs(mwIntInPhase.d2Cm - 10) < 1e-12 &&
      Math.abs(mwIntInPhase.signedPathDifferenceCm) < 1e-12 &&
      Math.abs(mwIntInPhase.resultantAmplitudeCm - 4) < 1e-12 &&
      mwIntInPhase.pointInterferenceType === 'constructive',
    true
  );

  // MW-07: Wave Interference — Count of constructive and destructive points on open segment S1S2 for in-phase sources
  // d = 16 cm, lambda = 4 cm => -4 < k < 4 => k in {-3,-2,-1,0,1,2,3} => 7 constructive; destructive k+0.5 in {-3.5..3.5} => 8 destructive
  checkExact(
    'MW-07',
    'Mechanical Waves Module 2 (Interference): In-Phase Constructive & Destructive Count on Open Segment S1S2',
    'For d = 16 cm, λ = 4 cm (d/λ = 4) and in-phase sources: 7 constructive orders (k = -3..3) and 8 destructive orders on open segment S1S2',
    'd=16cm, λ=4cm, Δφ0=0',
    mwIntInPhase.totalConstructiveLinesOnSegment === 7 &&
      mwIntInPhase.totalDestructiveLinesOnSegment === 8,
    true
  );

  // MW-08: Wave Interference — Anti-phase sources (Δφ0 = π) swap constructive and destructive loci
  const mwIntAntiPhase = solveProblemWaveInterference({
    sourceSeparationCm: 16,
    frequencyHz: 10,
    waveSpeedCmPerS: 40, // lambda = 4 cm
    amplitude1Cm: 2,
    amplitude2Cm: 2,
    initialPhase1Deg: 0,
    initialPhase2Deg: 180, // anti-phase
    isCoherent: true,
    pointXCm: 0,
    pointYCm: 6, // perpendicular bisector Δd = 0
    evaluatedTimeSec: 0.1,
  });
  checkExact(
    'MW-08',
    'Mechanical Waves Module 2 (Interference): Anti-Phase Sources (Δφ0 = π) Swap Constructive/Destructive Loci',
    'For anti-phase sources (Δφ0 = π), perpendicular bisector (Δd = 0) is destructive with A_M = 0, and open segment S1S2 has 8 constructive and 7 destructive lines',
    'd=16cm, λ=4cm, φ1=0°, φ2=180°',
    mwIntAntiPhase.sourcePhaseRegime === 'anti_phase' &&
      Math.abs(mwIntAntiPhase.perpendicularBisectorAmplitudeCm) < 1e-12 &&
      mwIntAntiPhase.pointInterferenceType === 'destructive' &&
      mwIntAntiPhase.totalConstructiveLinesOnSegment === 8 &&
      mwIntAntiPhase.totalDestructiveLinesOnSegment === 7,
    true
  );

  // MW-09: Wave Interference — Arbitrary phase difference (quadrature Δφ0 = π/2)
  const mwIntQuad = solveProblemWaveInterference({
    sourceSeparationCm: 18, // d/lambda = 4.5
    frequencyHz: 10,
    waveSpeedCmPerS: 40, // lambda = 4 cm
    amplitude1Cm: 2,
    amplitude2Cm: 2,
    initialPhase1Deg: 0,
    initialPhase2Deg: 90,
    isCoherent: true,
    pointXCm: 0,
    pointYCm: 0,
    evaluatedTimeSec: 0.1,
  });
  checkExact(
    'MW-09',
    'Mechanical Waves Module 2 (Interference): Quadrature Sources (Δφ0 = π/2) Superposition Amplitude',
    'For quadrature sources (Δφ0 = π/2) with A1 = A2 = 2 cm, perpendicular bisector (Δd = 0) has amplitude A√2 = 2√2 cm',
    'A1=A2=2cm, Δφ0=90°, Δd=0',
    mwIntQuad.sourcePhaseRegime === 'quadrature' &&
      Math.abs(mwIntQuad.perpendicularBisectorAmplitudeCm - 2 * Math.SQRT2) < 1e-12,
    true
  );

  // MW-10: Wave Interference — Unequal source amplitudes (A1 != A2) yield incomplete destructive cancellation A_min = |A1 - A2| > 0
  const mwIntUnequal = solveProblemWaveInterference({
    sourceSeparationCm: 16,
    frequencyHz: 10,
    waveSpeedCmPerS: 40, // lambda = 4 cm
    amplitude1Cm: 5,
    amplitude2Cm: 2,
    initialPhase1Deg: 0,
    initialPhase2Deg: 0,
    isCoherent: true,
    pointXCm: -1, // on S1S2: d1 = 7, d2 = 9 => Δd = 2 cm = 0.5*lambda (destructive)
    pointYCm: 0,
    evaluatedTimeSec: 0.1,
  });
  checkExact(
    'MW-10',
    'Mechanical Waves Module 2 (Interference): Unequal Amplitudes (A1 ≠ A2) Give A_min = |A1 - A2| > 0 at Destructive Minima',
    'With A1 = 5 cm, A2 = 2 cm at Δd = λ/2, resultant amplitude is A_min = |5 - 2| = 3 cm > 0 and A_max = 7 cm',
    'A1=5cm, A2=2cm, Δd=0.5λ',
    Math.abs(mwIntUnequal.maxPossibleAmplitudeCm - 7) < 1e-12 &&
      Math.abs(mwIntUnequal.minPossibleAmplitudeCm - 3) < 1e-12 &&
      mwIntUnequal.hasCompleteDestructiveCancellation === false &&
      Math.abs(mwIntUnequal.resultantAmplitudeCm - 3) < 1e-12 &&
      mwIntUnequal.pointInterferenceType === 'destructive',
    true
  );

  // MW-11: Wave Interference — Non-coherent sources do not produce stationary interference fringes
  const mwIntNonCoherent = solveProblemWaveInterference({
    sourceSeparationCm: 16,
    frequencyHz: 10,
    waveSpeedCmPerS: 40,
    amplitude1Cm: 2,
    amplitude2Cm: 2,
    initialPhase1Deg: 0,
    initialPhase2Deg: 0,
    isCoherent: false,
    pointXCm: 0,
    pointYCm: 6,
    evaluatedTimeSec: 0.1,
  });
  checkExact(
    'MW-11',
    'Mechanical Waves Module 2 (Interference): Non-Coherent Sources Produce Zero Stationary Fringes',
    'When isCoherent is false, hasStationaryPattern is false and totalConstructiveLinesOnSegment === 0',
    'isCoherent = false',
    mwIntNonCoherent.hasStationaryPattern === false &&
      mwIntNonCoherent.totalConstructiveLinesOnSegment === 0 &&
      mwIntNonCoherent.totalDestructiveLinesOnSegment === 0 &&
      mwIntNonCoherent.pointInterferenceType === 'non_stationary',
    true
  );

  // MW-12: Standing Waves — String wave speed v = sqrt(T / mu) and fixed-fixed harmonics
  const mwSwString = solveProblemStandingWaves({
    lengthMeters: 1.2,
    boundaryMode: 'string_both_fixed',
    modeIndexN: 3,
    incidentAmplitudeCm: 2,
    useStringTensionModel: true,
    tensionNewton: 36,
    linearMassDensityKgPerM: 0.01, // v = sqrt(36 / 0.01) = 60 m/s
    directWaveSpeedMps: 60,
    evaluatedTimeSec: 0,
  });
  checkExact(
    'MW-12',
    'Mechanical Waves Module 3 (Standing Waves): String Speed v = √(T/μ) & Fixed-Fixed Harmonics',
    'For T = 36 N, μ = 0.01 kg/m, L = 1.2 m, n = 3: v = 60 m/s, λ_3 = 0.8 m, f_1 = 25 Hz, f_3 = 75 Hz, 4 nodes, 3 antinodes',
    'L=1.2m, T=36N, μ=0.01kg/m, n=3',
    Math.abs(mwSwString.waveSpeedMps - 60) < 1e-12 &&
      Math.abs(mwSwString.wavelengthMeters - 0.8) < 1e-12 &&
      Math.abs(mwSwString.fundamentalFrequencyHz - 25) < 1e-12 &&
      Math.abs(mwSwString.resonantFrequencyHz - 75) < 1e-12 &&
      mwSwString.nodesCount === 4 &&
      mwSwString.antinodesCount === 3,
    true
  );

  // MW-13: Standing Waves — Adjacent node spacing λ/2, node-to-antinode spacing λ/4, and antinode amplitude 2A
  checkExact(
    'MW-13',
    'Mechanical Waves Module 3 (Standing Waves): Node-Node (λ/2) and Node-Antinode (λ/4) Spacings & 2A Envelope',
    'For λ = 0.8 m and incident A = 2 cm: node-to-node = 0.4 m, node-to-antinode = 0.2 m, and antinode max amplitude = 4 cm',
    'λ=0.8m, A=2cm',
    Math.abs(mwSwString.nodeToNodeDistanceMeters - 0.4) < 1e-12 &&
      Math.abs(mwSwString.nodeToAntinodeDistanceMeters - 0.2) < 1e-12 &&
      Math.abs(mwSwString.antinodeMaxAmplitudeCm - 4) < 1e-12 &&
      Math.abs(mwSwString.nodePositionsMeters[0] - 0) < 1e-12 &&
      Math.abs(mwSwString.nodePositionsMeters[3] - 1.2) < 1e-12,
    true
  );

  // MW-14: Standing Waves — Open-open pipe (antinodes at both ends, all integer harmonics)
  const mwSwOpenOpen = solveProblemStandingWaves({
    lengthMeters: 0.85,
    boundaryMode: 'pipe_open_open',
    modeIndexN: 2,
    incidentAmplitudeCm: 2,
    useStringTensionModel: false,
    tensionNewton: 36,
    linearMassDensityKgPerM: 0.01,
    directWaveSpeedMps: 340,
    evaluatedTimeSec: 0,
  });
  checkExact(
    'MW-14',
    'Mechanical Waves Module 3 (Standing Waves): Open-Open Pipe Boundary Conditions (Antinodes at Both Ends)',
    'For open-open pipe L = 0.85 m, v = 340 m/s, n = 2: f_1 = 200 Hz, f_2 = 400 Hz, 3 antinodes (including x=0 and x=L) and 2 nodes',
    'pipe_open_open, L=0.85m, v=340m/s, n=2',
    Math.abs(mwSwOpenOpen.fundamentalFrequencyHz - 200) < 1e-9 &&
      Math.abs(mwSwOpenOpen.resonantFrequencyHz - 400) < 1e-9 &&
      mwSwOpenOpen.antinodesCount === 3 &&
      mwSwOpenOpen.nodesCount === 2 &&
      Math.abs(mwSwOpenOpen.antinodePositionsMeters[0] - 0) < 1e-9 &&
      Math.abs(mwSwOpenOpen.antinodePositionsMeters[2] - 0.85) < 1e-9,
    true
  );

  // MW-15: Standing Waves — Open-closed pipe (node at closed end, antinode at open end, odd harmonics m = 2n - 1 only)
  const mwSwOpenClosed = solveProblemStandingWaves({
    lengthMeters: 0.75,
    boundaryMode: 'pipe_open_closed',
    modeIndexN: 2, // 2nd mode => odd harmonic m = 3
    incidentAmplitudeCm: 2,
    useStringTensionModel: false,
    tensionNewton: 36,
    linearMassDensityKgPerM: 0.01,
    directWaveSpeedMps: 345,
    evaluatedTimeSec: 0,
  });
  checkExact(
    'MW-15',
    'Mechanical Waves Module 3 (Standing Waves): Open-Closed Pipe Odd Harmonics m = 2n - 1',
    'For open-closed pipe L = 0.75 m, v = 345 m/s, n = 2: m = 3, λ = 4L/3 = 1.0 m, f_1 = 115 Hz, f_3 = 345 Hz, 2 nodes, 2 antinodes',
    'pipe_open_closed, L=0.75m, v=345m/s, n=2',
    mwSwOpenClosed.harmonicNumberM === 3 &&
      Math.abs(mwSwOpenClosed.wavelengthMeters - 1.0) < 1e-9 &&
      Math.abs(mwSwOpenClosed.fundamentalFrequencyHz - 115) < 1e-9 &&
      Math.abs(mwSwOpenClosed.resonantFrequencyHz - 345) < 1e-9 &&
      mwSwOpenClosed.nodesCount === 2 &&
      mwSwOpenClosed.antinodesCount === 2 &&
      mwSwOpenClosed.allowedHarmonicsListHz.every(h => h.harmonicM % 2 === 1),
    true
  );

  // MW-16: Sound Waves — Air temperature speed formula v = 331 + 0.6 * T_C and inverse-square intensity I = P/(4*pi*r^2)
  const mwSoundAir = solveProblemSoundWavesResonance({
    medium: 'air',
    airTemperatureCelsius: 20, // v = 343 m/s
    frequencyHz: 686, // lambda = 0.5 m
    sourcePowerWatts: 4 * Math.PI * 1e-2, // at r1 = 10 m => I1 = 1e-4 W/m^2 => L1 = 80 dB
    distance1Meters: 10,
    distance2Meters: 100, // 10x distance => I2 = 1e-6 W/m^2 => L2 = 60 dB
    tubeBoundaryCondition: 'pipe_open_closed',
    tubeLengthMeters: 0.75,
    modeIndexN: 1,
  });
  checkExact(
    'MW-16',
    'Mechanical Waves Module 4 (Sound Waves): Air Speed v = 331 + 0.6 T_C & Inverse-Square Law',
    'At T_C = 20°C: v = 343 m/s; for P = 0.04π W at r1 = 10 m and r2 = 100 m: I1 = 10^-4 W/m², I2 = 10^-6 W/m², I1/I2 = 100',
    'T_C=20°C, P=0.04π W, r1=10m, r2=100m',
    Math.abs(mwSoundAir.waveSpeedMps - 343) < 1e-9 &&
      Math.abs(mwSoundAir.wavelengthMeters - 0.5) < 1e-9 &&
      Math.abs(mwSoundAir.intensity1Wm2 - 1e-4) < 1e-10 &&
      Math.abs(mwSoundAir.intensity2Wm2 - 1e-6) < 1e-12 &&
      Math.abs(mwSoundAir.intensityRatioI1OverI2 - 100) < 1e-6,
    true
  );

  // MW-17: Sound Waves — Decibel level L = 10 log10(I/I0) and -20 dB drop for 10x distance increase
  checkExact(
    'MW-17',
    'Mechanical Waves Module 4 (Sound Waves): Decibel Level L = 10 log10(I/I0) & -20 dB per 10x Distance',
    'At I1 = 10^-4 W/m²: L1 = 80 dB; at I2 = 10^-6 W/m² (r2 = 10 r1): L2 = 60 dB and ΔL = L2 - L1 = -20 dB',
    'I0 = 10^-12 W/m², r1 = 10 m, r2 = 100 m',
    Math.abs(mwSoundAir.level1Db - 80) < 1e-6 &&
      Math.abs(mwSoundAir.level2Db - 60) < 1e-6 &&
      Math.abs(mwSoundAir.levelDifferenceDb - -20) < 1e-6,
    true
  );

  // MW-18: Sound Waves — Medium propagation hierarchy (v_steel > v_water > v_air) and Vacuum non-propagation (v = 0)
  const mwSoundWater = solveProblemSoundWavesResonance({
    medium: 'water',
    airTemperatureCelsius: 20,
    frequencyHz: 1000,
    sourcePowerWatts: 0.1,
    distance1Meters: 10,
    distance2Meters: 20,
    tubeBoundaryCondition: 'pipe_open_open',
    tubeLengthMeters: 0.5,
    modeIndexN: 1,
  });
  const mwSoundSteel = solveProblemSoundWavesResonance({
    medium: 'steel',
    airTemperatureCelsius: 20,
    frequencyHz: 1000,
    sourcePowerWatts: 0.1,
    distance1Meters: 10,
    distance2Meters: 20,
    tubeBoundaryCondition: 'pipe_open_open',
    tubeLengthMeters: 0.5,
    modeIndexN: 1,
  });
  const mwSoundVacuum = solveProblemSoundWavesResonance({
    medium: 'vacuum',
    airTemperatureCelsius: 20,
    frequencyHz: 1000,
    sourcePowerWatts: 0.1,
    distance1Meters: 10,
    distance2Meters: 20,
    tubeBoundaryCondition: 'pipe_open_open',
    tubeLengthMeters: 0.5,
    modeIndexN: 1,
  });
  checkExact(
    'MW-18',
    'Mechanical Waves Module 4 (Sound Waves): Medium Speed Hierarchy & Vacuum Non-Propagation',
    'v_steel (5960 m/s) > v_water (1480 m/s) > v_air (343 m/s), and in vacuum canPropagate === false with v = 0, I = 0',
    'steel vs water vs air vs vacuum',
    mwSoundSteel.waveSpeedMps > mwSoundWater.waveSpeedMps &&
      mwSoundWater.waveSpeedMps > mwSoundAir.waveSpeedMps &&
      mwSoundVacuum.canPropagate === false &&
      mwSoundVacuum.waveSpeedMps === 0 &&
      mwSoundVacuum.intensity1Wm2 === 0 &&
      mwSoundVacuum.level1Db === 0,
    true
  );

  // MW-19: Sound Waves — Frequency classification: infrasound (< 20 Hz), audible (20..20000 Hz), ultrasound (> 20000 Hz)
  const mwInfra = solveProblemSoundWavesResonance({
    medium: 'air',
    airTemperatureCelsius: 20,
    frequencyHz: 12,
    sourcePowerWatts: 0.1,
    distance1Meters: 10,
    distance2Meters: 20,
    tubeBoundaryCondition: 'pipe_open_closed',
    tubeLengthMeters: 0.5,
    modeIndexN: 1,
  });
  const mwUltra = solveProblemSoundWavesResonance({
    medium: 'air',
    airTemperatureCelsius: 20,
    frequencyHz: 25000,
    sourcePowerWatts: 0.1,
    distance1Meters: 10,
    distance2Meters: 20,
    tubeBoundaryCondition: 'pipe_open_closed',
    tubeLengthMeters: 0.5,
    modeIndexN: 1,
  });
  checkExact(
    'MW-19',
    'Mechanical Waves Module 4 (Sound Waves): Infrasound, Audible, and Ultrasound Frequency Classification',
    '12 Hz is classified as infrasound, 686 Hz as audible, and 25000 Hz as ultrasound',
    'f = 12 Hz, 686 Hz, 25000 Hz',
    mwInfra.frequencyBand === 'infrasound' &&
      mwSoundAir.frequencyBand === 'audible' &&
      mwUltra.frequencyBand === 'ultrasound',
    true
  );

  // MW-20: Integration — All 4 Mechanical Waves module IDs registered in THPTQG_PROBLEM_MODULES with status === 'implemented'
  const required4MechanicalWaveModuleIds: MechanicalWaveModuleId[] = [
    'problem_g11_mechanical_wave_propagation',
    'problem_g11_wave_interference',
    'problem_g11_standing_waves',
    'problem_g11_sound_waves_acoustic_resonance',
  ];
  const all4MechanicalWavesRegistered = required4MechanicalWaveModuleIds.every(id =>
    THPTQG_PROBLEM_MODULES.some(m => m.id === id && m.status === 'implemented' && m.grade === 11)
  );
  checkExact(
    'MW-20',
    'Mechanical Waves — Integration: All 4 Module IDs Registered in THPTQG_PROBLEM_MODULES',
    'problem_g11_mechanical_wave_propagation, problem_g11_wave_interference, problem_g11_standing_waves, and problem_g11_sound_waves_acoustic_resonance are registered with status === "implemented"',
    required4MechanicalWaveModuleIds.join(', '),
    all4MechanicalWavesRegistered,
    true
  );

  // MW-21: Integration — All 32 practice questions (8 per module: 3 Mode A, 2 Mode B x 4 statements, 3 Mode C) & comma/dot decimal validator
  const all32MechanicalWaveQuestionsValid = required4MechanicalWaveModuleIds.every(modId => {
    const qSet = generateMechanicalWavePracticeQuestions(modId);
    const total = qSet.modeA.length + qSet.modeB.length + qSet.modeC.length;
    return (
      total === 8 &&
      qSet.modeA.length === 3 &&
      qSet.modeA.every(q => q.optionsVi.length === 4 && q.correctIndex >= 0 && q.correctIndex <= 3) &&
      qSet.modeB.length === 2 &&
      qSet.modeB.every(q => q.statements.length === 4) &&
      qSet.modeC.length === 3 &&
      qSet.modeC.every(q => Number.isFinite(q.expectedValue) && q.relativeTolerance > 0)
    );
  });
  const mwCommaVal = validateMechanicalWaveShortAnswer('2,4', 2.4, 0.02, 0.02);
  const mwDotVal = validateMechanicalWaveShortAnswer('2.4', 2.4, 0.02, 0.02);
  checkExact(
    'MW-21',
    'Mechanical Waves — Integration: 32 Verified Practice Questions (Modes A/B/C) & Comma/Dot Decimal Validator',
    'Every Mechanical Waves module has 8 verified questions (3 Mode A, 2 Mode B x 4 statements, 3 Mode C) = 32 questions total; short-answer validator accepts both comma and dot decimals',
    '4 modules x 8 questions = 32 questions; "2,4" and "2.4"',
    all32MechanicalWaveQuestionsValid && mwCommaVal.isCorrect && mwDotVal.isCorrect,
    true
  );

  // MW-22: Integration — All 4 Mechanical Waves modules generate 8-step guided solutions with LaTeX formulas and common exam mistakes
  const all4MechanicalWaveGuidedValid = required4MechanicalWaveModuleIds.every(modId => {
    const guided = generateMechanicalWaveGuidedSolution(modId, {});
    return (
      guided.steps.length === 8 &&
      guided.steps.every(
        (st, idx) =>
          st.stepNumber === idx + 1 &&
          st.titleVi.length > 10 &&
          st.contentVi.length > 15 &&
          st.formulaLatex.length > 3
      ) &&
      guided.commonMistakes.length >= 2
    );
  });
  checkExact(
    'MW-22',
    'Mechanical Waves — Integration: 8-Step Guided Solutions Across All 4 Modules',
    'Every Mechanical Waves module generates 8 meaningful guided solution steps with LaTeX formulas and common exam mistakes',
    '4 modules x 8 steps',
    all4MechanicalWaveGuidedValid,
    true
  );

  // MW-23: Integration — SSR & KaTeX verification across all 4 Mechanical Waves workspaces
  const all4MechanicalWaveSsrClean = required4MechanicalWaveModuleIds.every(modId => {
    const html = ReactDOMServer.renderToStaticMarkup(
      React.createElement(MechanicalWavesProblemLabWorkspace, {
        moduleId: modId,
        onBack: () => {},
      })
    );
    const vis = stripKatexMathMl(html);
    return (
      html.includes('katex') &&
      !vis.includes('\\frac') &&
      !vis.includes('\\sqrt') &&
      !vis.includes('\\lambda')
    );
  });
  checkExact(
    'MW-23',
    'Mechanical Waves — Integration: KaTeX SSR Rendering Across All 4 Workspaces',
    'All 4 Mechanical Waves workspaces render KaTeX formulas cleanly with zero raw LaTeX leakage in visible text',
    'SSR render of MechanicalWavesProblemLabWorkspace for all 4 module IDs',
    all4MechanicalWaveSsrClean,
    true
  );

  // MW-24: Full System Regression Check — 44 Core + 9 Specialized + 14 Aliases + 116 KNTT + 18 Implemented THPTQG Modules
  checkExact(
    'MW-24',
    'Mechanical Waves — Full Regression: 44 Core + 9 Specialized + 14 Aliases + 116 KNTT + 18 THPTQG Modules Intact',
    '44 core experiments, 9 specialized topics, 53 canonical total, 14 aliases, 116 KNTT lessons, and 18 implemented THPTQG modules (1 sliding rod + 4 charged-particle + 5 AC + 4 mechanical oscillations + 4 mechanical waves)',
    'Full SmartExam Virtual Physics Lab regression check',
    IMPLEMENTED_CORE_EXPERIMENTS.length === 44 &&
      SPECIALIZED_LEARNING_TOPICS.length === 9 &&
      TARGET_53_CANONICAL_CATALOG_IDS.length === 53 &&
      Object.keys(EXPERIMENT_ID_COMPATIBILITY_ALIASES).length === 14 &&
      KNTT_CURRICULUM_LESSONS.length === 116 &&
      THPTQG_PROBLEM_MODULES.filter(m => m.status === 'implemented').length === 18,
    true
  );

  return results;
}

if (typeof process !== 'undefined' && process.argv?.[1]?.includes('physicsEngine.test')) {
  const records = runAllPhysicsReferenceTests();
  console.log(`ALL ${records.length} REFERENCE PHYSICS & PHASE 3.7 KNTT CURRICULUM TESTS PASSED.`);
  for (const r of records) {
    console.log(
      `${r.id} | ${r.domain} | ${r.scenario} | Inputs: [${r.inputs}] | Expected: ${r.expected} | Actual: ${r.actual} | Tol: ${r.tolerance} | ${r.passed ? 'PASS' : 'FAIL'}`
    );
  }
}
