/**
 * SmartExam — Virtual Physics Laboratory Calculation Engine
 * Pure, deterministic physics simulation and calculation functions in SI units.
 * Separated from UI/Canvas rendering for testability and numerical accuracy.
 */

export const PHYSICS_CONSTANTS = {
  G_DEFAULT: 9.8, // m/s^2
  COULOMB_K: 8.9875517923e9, // N·m^2/C^2
  COULOMB_K_TEXTBOOK: 9e9, // N·m^2/C^2 (standard high school curriculum value)
  GAS_R: 8.314462618, // J/(mol·K)
  BOLTZMANN_K: 1.380649e-23, // J/K
  AVOGADRO_NA: 6.02214076e23, // 1/mol
  MU_0: 4 * Math.PI * 1e-7, // T·m/A
};

export function clampValue(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

// ============================================================================
// SUBJECT 1: MECHANICS (CƠ HỌC)
// ============================================================================

/**
 * Experiment 1: Uniform and Uniformly Accelerated Linear Motion
 * x(t) = x0 + v0*t + 0.5*a*t^2
 * v(t) = v0 + a*t
 */
export interface LinearMotionInput {
  x0: number; // m
  v0: number; // m/s
  a: number; // m/s^2
  t: number; // s (>= 0)
}

export interface LinearMotionOutput {
  t: number; // s
  x: number; // m
  displacement: number; // Δx = x - x0 (m)
  distanceTraveled: number; // total path length s (m), accounting for any velocity sign reversal
  v: number; // m/s
  a: number; // m/s^2
  turningTime: number | null; // time t_stop = -v0/a if object reverses direction within [0, t]
  motionType: 'uniform' | 'accelerated' | 'decelerated' | 'stationary';
}

export function calculateLinearMotion(input: LinearMotionInput): LinearMotionOutput {
  const t = clampValue(input.t, 0, 1e5);
  const x0 = Number.isFinite(input.x0) ? input.x0 : 0;
  const v0 = Number.isFinite(input.v0) ? input.v0 : 0;
  const a = Number.isFinite(input.a) ? input.a : 0;

  const displacement = v0 * t + 0.5 * a * t * t;
  const x = x0 + displacement;
  const v = v0 + a * t;

  // Calculate true path length (quãng đường đi được) if v(t) changes sign during [0, t]
  let turningTime: number | null = null;
  let distanceTraveled = Math.abs(displacement);
  if (Math.abs(a) > 1e-8 && v0 * a < 0) {
    const tStop = -v0 / a;
    if (tStop > 0 && tStop < t) {
      turningTime = tStop;
      const d1 = Math.abs(v0 * tStop + 0.5 * a * tStop * tStop);
      const dt2 = t - tStop;
      const d2 = Math.abs(0.5 * a * dt2 * dt2);
      distanceTraveled = d1 + d2;
    }
  }

  let motionType: LinearMotionOutput['motionType'] = 'uniform';
  if (Math.abs(a) < 1e-6 && Math.abs(v0) < 1e-6) {
    motionType = 'stationary';
  } else if (Math.abs(a) < 1e-6) {
    motionType = 'uniform';
  } else if (Math.abs(v) < 1e-6) {
    motionType = a !== 0 ? 'accelerated' : 'stationary';
  } else if (v * a > 0) {
    motionType = 'accelerated';
  } else {
    motionType = 'decelerated';
  }

  return {
    t,
    x,
    displacement,
    distanceTraveled,
    v,
    a,
    turningTime,
    motionType,
  };
}

/**
 * Experiment 2: Inclined Plane (Mặt phẳng nghiêng)
 */
export interface InclinedPlaneInput {
  mass: number; // m (kg), > 0
  angleDeg: number; // θ (degrees), 0..85
  muStatic: number; // μ_s >= 0
  muKinetic: number; // μ_k >= 0
  g?: number; // m/s^2
  enableFriction?: boolean;
  t?: number; // s
}

export interface InclinedPlaneOutput {
  weight: number; // P = m*g (N)
  pParallel: number; // P_|| = m*g*sin(θ) (N)
  pPerpendicular: number; // P_⊥ = m*g*cos(θ) (N)
  normalForce: number; // N = m*g*cos(θ) (N)
  maxStaticFriction: number; // F_ms_max = μ_s * N (N)
  frictionForce: number; // Actual F_ms acting on block (N)
  netForce: number; // F_hl (N)
  acceleration: number; // a = F_hl / m (m/s^2)
  criticalAngleDeg: number; // θ_gh = arctan(μ_s) (deg)
  isSliding: boolean;
  velocityAtT: number; // v(t) = a*t (m/s)
  distanceAtT: number; // s(t) = 0.5*a*t^2 (m)
}

export function calculateInclinedPlane(input: InclinedPlaneInput): InclinedPlaneOutput {
  const m = clampValue(input.mass, 0.01, 1e4);
  const angleDeg = clampValue(input.angleDeg, 0, 85);
  const theta = degToRad(angleDeg);
  const g = input.g !== undefined && input.g > 0 ? clampValue(input.g, 0.1, 100) : PHYSICS_CONSTANTS.G_DEFAULT;
  const enableFriction = input.enableFriction ?? true;
  const muS = enableFriction ? clampValue(input.muStatic, 0, 5) : 0;
  const muK = enableFriction ? clampValue(input.muKinetic, 0, muS) : 0;
  const t = clampValue(input.t ?? 0, 0, 1e4);

  const weight = m * g;
  const pParallel = weight * Math.sin(theta);
  const pPerpendicular = weight * Math.cos(theta);
  const normalForce = pPerpendicular;
  const maxStaticFriction = muS * normalForce;
  const criticalAngleDeg = radToDeg(Math.atan(muS));

  let isSliding = false;
  let frictionForce = 0;
  let netForce = 0;

  if (pParallel > maxStaticFriction + 1e-7) {
    isSliding = true;
    frictionForce = muK * normalForce;
    netForce = Math.max(0, pParallel - frictionForce);
  } else {
    isSliding = false;
    frictionForce = pParallel;
    netForce = 0;
  }

  const acceleration = netForce / m;
  const velocityAtT = acceleration * t;
  const distanceAtT = 0.5 * acceleration * t * t;

  return {
    weight,
    pParallel,
    pPerpendicular,
    normalForce,
    maxStaticFriction,
    frictionForce,
    netForce,
    acceleration,
    criticalAngleDeg,
    isSliding,
    velocityAtT,
    distanceAtT,
  };
}

/**
 * Experiment 3: Horizontal Projectile Motion (Chuyển động ném ngang)
 * x(t) = v0 * t
 * y(t) = h - 0.5 * g * t^2 (height above ground; y=0 at ground)
 */
export interface HorizontalProjectileInput {
  v0: number; // m/s (>= 0)
  h: number; // m (>= 0)
  g?: number; // m/s^2 (> 0)
  t?: number; // s
}

export interface HorizontalProjectileOutput {
  flightTime: number; // T = sqrt(2h/g) (s)
  range: number; // L = v0 * T (m)
  t: number; // clamped to [0, T]
  x: number; // m
  y: number; // height above ground (m)
  dropDistance: number; // 0.5 * g * t^2 (m)
  vx: number; // m/s
  vy: number; // m/s (downward magnitude = g*t)
  v: number; // sqrt(vx^2 + vy^2) (m/s)
  impactVelocity: number; // sqrt(v0^2 + 2gh) (m/s)
  impactAngleDeg: number; // angle below horizontal (deg)
}

export function calculateHorizontalProjectile(
  input: HorizontalProjectileInput
): HorizontalProjectileOutput {
  const v0 = clampValue(input.v0, 0, 1e4);
  const h = clampValue(input.h, 0, 1e5);
  const g = input.g !== undefined && input.g > 0 ? clampValue(input.g, 0.1, 100) : PHYSICS_CONSTANTS.G_DEFAULT;

  const flightTime = Math.sqrt((2 * h) / g);
  const range = v0 * flightTime;
  const t = clampValue(input.t ?? 0, 0, flightTime);

  const x = v0 * t;
  const dropDistance = Math.min(h, 0.5 * g * t * t);
  const y = Math.max(0, h - dropDistance);
  const vx = v0;
  const vy = g * t;
  const v = Math.hypot(vx, vy);
  const impactVy = g * flightTime;
  const impactVelocity = Math.hypot(v0, impactVy);
  const impactAngleDeg = v0 > 0 ? radToDeg(Math.atan2(impactVy, v0)) : h > 0 ? 90 : 0;

  return {
    flightTime,
    range,
    t,
    x,
    y,
    dropDistance,
    vx,
    vy,
    v,
    impactVelocity,
    impactAngleDeg,
  };
}

/**
 * Experiment 4: Oblique Projectile Motion (Chuyển động ném xiên)
 */
export interface ObliqueProjectileInput {
  v0: number; // m/s (>= 0)
  angleDeg: number; // α (0..90 deg)
  h0: number; // m (>= 0)
  g?: number; // m/s^2 (> 0)
  t?: number; // s
}

export interface ObliqueProjectileOutput {
  v0x: number; // v0 * cos(α)
  v0y: number; // v0 * sin(α)
  timeToPeak: number; // t_peak = v0y / g
  maxHeight: number; // H_max = h0 + v0y^2 / (2g)
  flightTime: number; // T = (v0y + sqrt(v0y^2 + 2*g*h0)) / g
  range: number; // L = v0x * T
  t: number; // clamped to [0, T]
  x: number; // m
  y: number; // m
  vx: number; // m/s
  vy: number; // m/s (positive upward, negative downward)
  v: number; // m/s
}

export function calculateObliqueProjectile(
  input: ObliqueProjectileInput
): ObliqueProjectileOutput {
  const v0 = clampValue(input.v0, 0, 1e4);
  const alpha = degToRad(clampValue(input.angleDeg, 0, 90));
  const h0 = clampValue(input.h0, 0, 1e5);
  const g = input.g !== undefined && input.g > 0 ? clampValue(input.g, 0.1, 100) : PHYSICS_CONSTANTS.G_DEFAULT;

  const v0x = v0 * Math.cos(alpha);
  const v0y = v0 * Math.sin(alpha);
  const timeToPeak = v0y / g;
  const maxHeight = h0 + (v0y * v0y) / (2 * g);
  const discriminant = Math.max(0, v0y * v0y + 2 * g * h0);
  const flightTime = v0 === 0 && h0 === 0 ? 0 : (v0y + Math.sqrt(discriminant)) / g;
  const range = v0x * flightTime;

  const t = clampValue(input.t ?? 0, 0, flightTime);
  const x = v0x * t;
  const y = Math.max(0, h0 + v0y * t - 0.5 * g * t * t);
  const vx = v0x;
  const vy = v0y - g * t;
  const v = Math.hypot(vx, vy);

  return {
    v0x,
    v0y,
    timeToPeak,
    maxHeight,
    flightTime,
    range,
    t,
    x,
    y,
    vx,
    vy,
    v,
  };
}

/**
 * Experiment 5: Newton's Laws and Horizontal Dynamics
 * Applied force F at angle θ above horizontal on block of mass m with friction coefficient μ
 */
export interface NewtonDynamicsInput {
  mass: number; // kg (> 0)
  appliedForce: number; // F (N)
  forceAngleDeg: number; // θ (-45..60 deg)
  mu: number; // friction coefficient (>= 0)
  v0?: number; // initial velocity m/s (>= 0)
  secondMass?: number; // m_B (kg) for Newton's 3rd law interaction
  g?: number; // m/s^2
  t?: number; // s
}

export interface NewtonDynamicsOutput {
  weight: number; // P = mg
  fx: number; // F * cos(θ)
  fy: number; // F * sin(θ)
  normalForce: number; // N = max(0, mg - F*sin(θ))
  maxFriction: number; // μ * N
  frictionForce: number; // actual friction magnitude opposing motion/tendency
  netForceX: number; // F_hl
  acceleration: number; // a = F_hl / m
  velocityAtT: number;
  positionAtT: number;
  actionForce: number; // |F_AB| = |F|
  reactionForce: number; // |F_BA| = |F|
  accelerationA_Law3: number; // a_A = -|F| / m_A
  accelerationB_Law3: number; // a_B = +|F| / m_B
}

export function calculateNewtonDynamics(input: NewtonDynamicsInput): NewtonDynamicsOutput {
  const m = clampValue(input.mass, 0.1, 1e4);
  const mB = clampValue(input.secondMass ?? input.mass, 0.1, 1e4);
  const F = Number.isFinite(input.appliedForce) ? input.appliedForce : 0;
  const theta = degToRad(clampValue(input.forceAngleDeg, -45, 60));
  const mu = clampValue(input.mu, 0, 5);
  const v0 = Number.isFinite(input.v0) ? input.v0! : 0;
  const g = input.g !== undefined && input.g > 0 ? clampValue(input.g, 0.1, 100) : PHYSICS_CONSTANTS.G_DEFAULT;
  const t = clampValue(input.t ?? 0, 0, 1e4);

  const weight = m * g;
  const fx = F * Math.cos(theta);
  const fy = F * Math.sin(theta);
  const normalForce = Math.max(0, weight - fy);
  const maxFriction = mu * normalForce;

  let frictionSigned = 0;
  let netForceX = 0;
  let velocityAtT = 0;
  let positionAtT = 0;

  if (Math.abs(v0) < 1e-6) {
    if (Math.abs(fx) <= maxFriction) {
      frictionSigned = -fx;
      netForceX = 0;
    } else {
      frictionSigned = -Math.sign(fx) * maxFriction;
      netForceX = fx + frictionSigned;
    }
    const acc = netForceX / m;
    velocityAtT = acc * t;
    positionAtT = 0.5 * acc * t * t;
  } else {
    const dir = Math.sign(v0);
    frictionSigned = -dir * maxFriction;
    netForceX = fx + frictionSigned;
    const acc = netForceX / m;
    // If friction decelerates moving block to rest and |fx| <= maxFriction, block stops at tStop
    if (acc * v0 < 0 && Math.abs(fx) <= maxFriction) {
      const tStop = -v0 / acc;
      if (t >= tStop) {
        velocityAtT = 0;
        positionAtT = v0 * tStop + 0.5 * acc * tStop * tStop;
      } else {
        velocityAtT = v0 + acc * t;
        positionAtT = v0 * t + 0.5 * acc * t * t;
      }
    } else {
      velocityAtT = v0 + acc * t;
      positionAtT = v0 * t + 0.5 * acc * t * t;
    }
  }

  const acceleration = netForceX / m;
  const actionMag = Math.abs(F);

  return {
    weight,
    fx,
    fy,
    normalForce,
    maxFriction,
    frictionForce: Math.abs(frictionSigned),
    netForceX,
    acceleration,
    velocityAtT,
    positionAtT,
    actionForce: actionMag,
    reactionForce: actionMag,
    accelerationA_Law3: -actionMag / m,
    accelerationB_Law3: actionMag / mB,
  };
}

// ============================================================================
// SUBJECT 2: WAVES (SÓNG CƠ)
// ============================================================================

/**
 * Experiment 6: Two-Source Wave Interference (Giao thoa sóng)
 * Two coherent in-phase sources S1(-d/2, 0) and S2(d/2, 0)
 */
export interface WaveInterferenceInput {
  sourceDistance: number; // d (cm, > 0)
  frequency: number; // f (Hz, > 0)
  amplitude: number; // A (cm, >= 0)
  waveSpeed: number; // v (cm/s, > 0)
  pointX: number; // x coordinate relative to midpoint (cm)
  pointY: number; // y coordinate relative to midpoint (cm)
  t?: number; // s
}

export interface WaveInterferenceOutput {
  wavelength: number; // λ = v / f
  d1: number; // distance from S1 to M
  d2: number; // distance from S2 to M
  pathDifference: number; // Δd = d2 - d1
  phaseDifference: number; // Δφ = 2π * Δd / λ (rad)
  interferenceOrder: number; // k = Δd / λ
  resultingAmplitude: number; // A_M = 2A * |cos(π * Δd / λ)|
  instantDisplacement: number; // u_M(t)
  interferenceType: 'constructive' | 'destructive' | 'intermediate';
  maxAntinodalOrder: number; // floor((d - ε) / λ)
  totalAntinodalLines: number; // 2 * maxAntinodalOrder + 1
}

export function calculateWaveInterference(
  input: WaveInterferenceInput
): WaveInterferenceOutput {
  const d = clampValue(input.sourceDistance, 0.1, 1e4);
  const f = clampValue(input.frequency, 0.1, 1e4);
  const A = clampValue(input.amplitude, 0, 1e3);
  const v = clampValue(input.waveSpeed, 0.1, 1e5);
  const t = Number.isFinite(input.t) ? input.t! : 0;

  const wavelength = v / f;
  const s1x = -d / 2;
  const s2x = d / 2;
  const d1 = Math.hypot(input.pointX - s1x, input.pointY);
  const d2 = Math.hypot(input.pointX - s2x, input.pointY);
  const pathDifference = d2 - d1;
  const phaseDifference = (2 * Math.PI * pathDifference) / wavelength;
  const interferenceOrder = pathDifference / wavelength;

  const cosFactor = Math.cos((Math.PI * pathDifference) / wavelength);
  const resultingAmplitude = 2 * A * Math.abs(cosFactor);
  const omega = 2 * Math.PI * f;
  const instantDisplacement =
    2 * A * cosFactor * Math.cos(omega * t - (Math.PI * (d1 + d2)) / wavelength);

  const absCos = Math.abs(cosFactor);
  let interferenceType: WaveInterferenceOutput['interferenceType'] = 'intermediate';
  if (absCos >= 0.96) {
    interferenceType = 'constructive';
  } else if (absCos <= 0.12) {
    interferenceType = 'destructive';
  }

  // Strictly on open segment S1S2 (-d < k*λ < d)
  const maxAntinodalOrder = Math.floor((d - 1e-7) / wavelength);
  const totalAntinodalLines = 2 * maxAntinodalOrder + 1;

  return {
    wavelength,
    d1,
    d2,
    pathDifference,
    phaseDifference,
    interferenceOrder,
    resultingAmplitude,
    instantDisplacement,
    interferenceType,
    maxAntinodalOrder,
    totalAntinodalLines,
  };
}

/**
 * Experiment 7: Standing Waves on a String (Sóng dừng trên dây hai đầu cố định)
 */
export interface StandingWaveInput {
  length: number; // L (m, > 0)
  tension: number; // T (N, > 0)
  linearMassDensity: number; // μ (kg/m, > 0)
  harmonic: number; // n = 1, 2, 3, ...
}

export interface StandingWaveOutput {
  waveSpeed: number; // v = sqrt(T / μ) (m/s)
  harmonic: number; // n
  wavelength: number; // λ_n = 2L / n (m)
  frequency: number; // f_n = n * v / (2L) (Hz)
  fundamentalFrequency: number; // f_1 = v / (2L) (Hz)
  nodesCount: number; // n + 1 (including both fixed ends)
  antinodesCount: number; // n
  nodePositions: number[]; // m
  antinodePositions: number[]; // m
}

export function calculateStandingWave(input: StandingWaveInput): StandingWaveOutput {
  const L = clampValue(input.length, 0.1, 100);
  const T = clampValue(input.tension, 0.1, 1e5);
  const mu = clampValue(input.linearMassDensity, 1e-5, 10);
  const n = Math.max(1, Math.round(clampValue(input.harmonic, 1, 20)));

  const waveSpeed = Math.sqrt(T / mu);
  const wavelength = (2 * L) / n;
  const fundamentalFrequency = waveSpeed / (2 * L);
  const frequency = n * fundamentalFrequency;

  const nodePositions: number[] = [];
  for (let k = 0; k <= n; k++) {
    nodePositions.push((k * L) / n);
  }

  const antinodePositions: number[] = [];
  for (let k = 0; k < n; k++) {
    antinodePositions.push(((k + 0.5) * L) / n);
  }

  return {
    waveSpeed,
    harmonic: n,
    wavelength,
    frequency,
    fundamentalFrequency,
    nodesCount: n + 1,
    antinodesCount: n,
    nodePositions,
    antinodePositions,
  };
}

// ============================================================================
// SUBJECT 3: ELECTRIC FIELDS (ĐIỆN TRƯỜNG)
// ============================================================================

/**
 * Experiment 8: Coulomb's Law — Interaction Between Two Point Charges
 */
export interface TwoChargesInput {
  q1MicroC: number; // μC
  q2MicroC: number; // μC
  distanceMeters: number; // r (m, > 0)
  dielectricEpsilon?: number; // ε >= 1 (default 1 in vacuum)
}

export interface TwoChargesOutput {
  q1Coulomb: number;
  q2Coulomb: number;
  distanceMeters: number;
  coulombForce: number; // F = k |q1 q2| / (ε r^2) (N)
  interactionType: 'repulsive' | 'attractive' | 'neutral';
  fieldAtQ2DueToQ1: number; // E1 = k |q1| / (ε r^2) (V/m)
  fieldAtQ1DueToQ2: number; // E2 = k |q2| / (ε r^2) (V/m)
  midpointField: number; // Net |E| at midpoint between q1 and q2 (V/m)
  midpointFieldDirection: 'right' | 'left' | 'zero';
}

export function calculateTwoPointCharges(input: TwoChargesInput): TwoChargesOutput {
  const q1 = (Number.isFinite(input.q1MicroC) ? input.q1MicroC : 0) * 1e-6;
  const q2 = (Number.isFinite(input.q2MicroC) ? input.q2MicroC : 0) * 1e-6;
  const r = clampValue(input.distanceMeters, 0.02, 100);
  const eps = clampValue(input.dielectricEpsilon ?? 1, 1, 100);
  const k = PHYSICS_CONSTANTS.COULOMB_K_TEXTBOOK;

  const coulombForce = (k * Math.abs(q1 * q2)) / (eps * r * r);
  let interactionType: TwoChargesOutput['interactionType'] = 'neutral';
  if (q1 * q2 > 0) interactionType = 'repulsive';
  else if (q1 * q2 < 0) interactionType = 'attractive';

  const fieldAtQ2DueToQ1 = (k * Math.abs(q1)) / (eps * r * r);
  const fieldAtQ1DueToQ2 = (k * Math.abs(q2)) / (eps * r * r);

  // At midpoint (r/2 from q1 at left and q2 at right):
  // E_x = k*q1/(eps*(r/2)^2) - k*q2/(eps*(r/2)^2)
  const halfR = r / 2;
  const midEx = (k * (q1 - q2)) / (eps * halfR * halfR);
  const midpointField = Math.abs(midEx);
  let midpointFieldDirection: TwoChargesOutput['midpointFieldDirection'] = 'zero';
  if (midEx > 1e-5) midpointFieldDirection = 'right';
  else if (midEx < -1e-5) midpointFieldDirection = 'left';

  return {
    q1Coulomb: q1,
    q2Coulomb: q2,
    distanceMeters: r,
    coulombForce,
    interactionType,
    fieldAtQ2DueToQ1,
    fieldAtQ1DueToQ2,
    midpointField,
    midpointFieldDirection,
  };
}

/**
 * Experiment 9: Superposition of Multiple Point Charges
 * E(r) = sum_i k * q_i / (ε * |r - r_i|^3) * (r - r_i)
 */
export interface PointCharge2D {
  id: string;
  qMicroC: number; // μC
  x: number; // m
  y: number; // m
}

export interface SuperpositionFieldOutput {
  Ex: number; // V/m
  Ey: number; // V/m
  E: number; // magnitude V/m
  angleDeg: number; // direction of E in degrees
  potentialV: number; // Electric potential V = sum k*q_i/(ε*r_i) (V)
  Fx: number; // N (force on test charge q_test)
  Fy: number; // N
  forceOnTestChargeN: number; // |F| = |q_test| * E (N)
  forceAngleDeg: number; // direction of F in degrees (opposite to E if q_test < 0)
}

export function calculateElectricFieldSuperposition(
  charges: PointCharge2D[],
  targetX: number,
  targetY: number,
  testChargeMicroC = 1,
  dielectricEpsilon = 1
): SuperpositionFieldOutput {
  const k = PHYSICS_CONSTANTS.COULOMB_K_TEXTBOOK;
  const eps = clampValue(dielectricEpsilon, 1, 100);
  let Ex = 0;
  let Ey = 0;
  let potentialV = 0;

  for (const ch of charges) {
    const q = (Number.isFinite(ch.qMicroC) ? ch.qMicroC : 0) * 1e-6;
    const dx = targetX - ch.x;
    const dy = targetY - ch.y;
    const rawR = Math.hypot(dx, dy);
    const safeR = Math.max(0.025, rawR);
    const E_mag = (k * q) / (eps * safeR * safeR);
    if (rawR > 1e-7) {
      Ex += E_mag * (dx / rawR);
      Ey += E_mag * (dy / rawR);
    }
    potentialV += (k * q) / (eps * safeR);
  }

  const E = Math.hypot(Ex, Ey);
  const angleDeg = E > 1e-9 ? radToDeg(Math.atan2(Ey, Ex)) : 0;
  const qTest = (Number.isFinite(testChargeMicroC) ? testChargeMicroC : 0) * 1e-6;
  const Fx = qTest * Ex;
  const Fy = qTest * Ey;
  const forceOnTestChargeN = Math.hypot(Fx, Fy);
  const forceAngleDeg = forceOnTestChargeN > 1e-12 ? radToDeg(Math.atan2(Fy, Fx)) : angleDeg;

  return {
    Ex,
    Ey,
    E,
    angleDeg,
    potentialV,
    Fx,
    Fy,
    forceOnTestChargeN,
    forceAngleDeg,
  };
}

// ============================================================================
// SUBJECT 4: ELECTRIC CIRCUITS (MẠCH ĐIỆN MỘT CHIỀU DC)
// ============================================================================

/**
 * Experiment 10: Interactive DC Circuit Solver
 * Predefined supported topologies:
 * - 'series': R1 nt R2 nt ...
 * - 'parallel': R1 // R2 // ...
 * - 'mixed': R1 in series with parallel group (R2 // R3 // ...)
 */
export type CircuitTopology = 'series' | 'parallel' | 'mixed';

export interface CircuitComponentSpec {
  id: string;
  label: string;
  type: 'resistor' | 'bulb';
  resistance: number; // Ω (> 0)
  ratedPowerWatts?: number; // W (for bulb brightness reference, e.g., 12W)
  branchSwitchClosed?: boolean; // Per-branch switch
}

export interface DCCircuitInput {
  topology: CircuitTopology;
  sourceVoltage: number; // E (V, >= 0)
  internalResistance?: number; // r (Ω, >= 0)
  mainSwitchClosed: boolean;
  components: CircuitComponentSpec[];
}

export interface ComponentReading {
  id: string;
  label: string;
  type: 'resistor' | 'bulb';
  resistance: number; // Ω
  current: number; // I_i (A)
  voltage: number; // U_i (V)
  power: number; // P_i = U_i * I_i (W)
  brightnessRatio: number; // P_i / P_rated
  isOverloaded: boolean; // true if bulb power > 1.5 * ratedPowerWatts
  isConducting: boolean;
}

export interface DCCircuitOutput {
  isCircuitClosed: boolean;
  equivalentResistance: number; // R_td (Ω)
  totalResistanceWithInternal: number; // R_td + r (Ω)
  totalCurrent: number; // I_main (A)
  internalVoltageDrop: number; // U_r = I_main * r (V)
  terminalVoltage: number; // U_AB = E - I_main * r (V)
  totalPower: number; // P_external = U_AB * I_main (W)
  sourceTotalPower: number; // P_source = E * I_main (W)
  ammeterReading: number; // A
  voltmeterReading: number; // V
  kvlCheckSummary: string;
  kclCheckSummary: string;
  componentReadings: ComponentReading[];
}

export function solveDCCircuit(input: DCCircuitInput): DCCircuitOutput {
  const U = clampValue(input.sourceVoltage, 0, 1000);
  const r = clampValue(input.internalResistance ?? 0, 0, 500);
  const comps = input.components.map(c => ({
    ...c,
    resistance: clampValue(c.resistance, 0.1, 1e5),
    branchSwitchClosed: c.branchSwitchClosed ?? true,
  }));

  const makeOpenOutput = (): DCCircuitOutput => ({
    isCircuitClosed: false,
    equivalentResistance: Infinity,
    totalResistanceWithInternal: Infinity,
    totalCurrent: 0,
    internalVoltageDrop: 0,
    terminalVoltage: U,
    totalPower: 0,
    sourceTotalPower: 0,
    ammeterReading: 0,
    voltmeterReading: U,
    kvlCheckSummary: `Mạch hở: I = 0 A ⇒ U_AB = E = ${U.toFixed(2)} V`,
    kclCheckSummary: `Mạch hở: I_chính = 0.00 A`,
    componentReadings: comps.map(c => ({
      id: c.id,
      label: c.label,
      type: c.type,
      resistance: c.resistance,
      current: 0,
      voltage: 0,
      power: 0,
      brightnessRatio: 0,
      isOverloaded: false,
      isConducting: false,
    })),
  });

  if (!input.mainSwitchClosed || comps.length === 0) {
    return makeOpenOutput();
  }

  if (input.topology === 'series') {
    const allBranchesClosed = comps.every(c => c.branchSwitchClosed !== false);
    if (!allBranchesClosed) {
      return makeOpenOutput();
    }

    const req = comps.reduce((sum, c) => sum + c.resistance, 0);
    const totalR = req + r;
    const I = totalR > 0 ? U / totalR : 0;
    const internalDrop = I * r;
    const terminalV = U - internalDrop;
    const totalPower = terminalV * I;

    const readings: ComponentReading[] = comps.map(c => {
      const vComp = I * c.resistance;
      const pComp = vComp * I;
      const rated = c.ratedPowerWatts ?? 12;
      const ratio = pComp / rated;
      return {
        id: c.id,
        label: c.label,
        type: c.type,
        resistance: c.resistance,
        current: I,
        voltage: vComp,
        power: pComp,
        brightnessRatio: Math.min(2.5, ratio),
        isOverloaded: c.type === 'bulb' && ratio > 1.5,
        isConducting: I > 1e-6,
      };
    });

    const sumU = readings.map(rd => rd.voltage.toFixed(2)).join(' + ');
    return {
      isCircuitClosed: true,
      equivalentResistance: req,
      totalResistanceWithInternal: totalR,
      totalCurrent: I,
      internalVoltageDrop: internalDrop,
      terminalVoltage: terminalV,
      totalPower,
      sourceTotalPower: U * I,
      ammeterReading: I,
      voltmeterReading: terminalV,
      kvlCheckSummary: `KVL (Nối tiếp): U_AB = ∑Uᵢ = ${sumU} = ${terminalV.toFixed(2)} V`,
      kclCheckSummary: `KCL (Nối tiếp): I_chính = I₁ = I₂ = ${I.toFixed(2)} A`,
      componentReadings: readings,
    };
  }

  if (input.topology === 'parallel') {
    const activeComps = comps.filter(c => c.branchSwitchClosed !== false);
    if (activeComps.length === 0) {
      return makeOpenOutput();
    }

    const invSum = activeComps.reduce((sum, c) => sum + 1 / c.resistance, 0);
    const req = 1 / invSum;
    const totalR = req + r;
    const totalCurrent = U / totalR;
    const internalDrop = totalCurrent * r;
    const terminalV = U - internalDrop;
    const totalPower = terminalV * totalCurrent;

    const readings: ComponentReading[] = comps.map(c => {
      const closed = c.branchSwitchClosed !== false;
      const iBranch = closed ? terminalV / c.resistance : 0;
      const vBranch = closed ? terminalV : 0;
      const pBranch = vBranch * iBranch;
      const rated = c.ratedPowerWatts ?? 12;
      const ratio = pBranch / rated;
      return {
        id: c.id,
        label: c.label,
        type: c.type,
        resistance: c.resistance,
        current: iBranch,
        voltage: vBranch,
        power: pBranch,
        brightnessRatio: Math.min(2.5, ratio),
        isOverloaded: c.type === 'bulb' && ratio > 1.5,
        isConducting: closed && iBranch > 1e-6,
      };
    });

    const sumI = readings.map(rd => rd.current.toFixed(2)).join(' + ');
    return {
      isCircuitClosed: true,
      equivalentResistance: req,
      totalResistanceWithInternal: totalR,
      totalCurrent,
      internalVoltageDrop: internalDrop,
      terminalVoltage: terminalV,
      totalPower,
      sourceTotalPower: U * totalCurrent,
      ammeterReading: totalCurrent,
      voltmeterReading: terminalV,
      kvlCheckSummary: `KVL (Song song): U_AB = U_nhánh = ${terminalV.toFixed(2)} V`,
      kclCheckSummary: `KCL (Song song): I_chính = ∑I_nhánh = ${sumI} = ${totalCurrent.toFixed(2)} A`,
      componentReadings: readings,
    };
  }

  // Mixed topology: Component 0 in series with parallel combination of Component 1..N-1
  const c0 = comps[0];
  const parallelComps = comps.slice(1);
  const activeParallel = parallelComps.filter(c => c.branchSwitchClosed !== false);

  if (c0.branchSwitchClosed === false || (parallelComps.length > 0 && activeParallel.length === 0)) {
    return makeOpenOutput();
  }

  const rParallel =
    activeParallel.length > 0
      ? 1 / activeParallel.reduce((sum, c) => sum + 1 / c.resistance, 0)
      : 0;
  const req = c0.resistance + rParallel;
  const totalR = req + r;
  const totalCurrent = U / totalR;
  const internalDrop = totalCurrent * r;
  const terminalV = U - internalDrop;
  const v0 = totalCurrent * c0.resistance;
  const vParallel = Math.max(0, terminalV - v0);

  const readings: ComponentReading[] = comps.map((c, idx) => {
    const rated = c.ratedPowerWatts ?? 12;
    if (idx === 0) {
      const p0 = v0 * totalCurrent;
      const ratio = p0 / rated;
      return {
        id: c.id,
        label: c.label,
        type: c.type,
        resistance: c.resistance,
        current: totalCurrent,
        voltage: v0,
        power: p0,
        brightnessRatio: Math.min(2.5, ratio),
        isOverloaded: c.type === 'bulb' && ratio > 1.5,
        isConducting: totalCurrent > 1e-6,
      };
    }
    const closed = c.branchSwitchClosed !== false;
    const iBranch = closed ? vParallel / c.resistance : 0;
    const vBranch = closed ? vParallel : 0;
    const pBranch = vBranch * iBranch;
    const ratio = pBranch / rated;
    return {
      id: c.id,
      label: c.label,
      type: c.type,
      resistance: c.resistance,
      current: iBranch,
      voltage: vBranch,
      power: pBranch,
      brightnessRatio: Math.min(2.5, ratio),
      isOverloaded: c.type === 'bulb' && ratio > 1.5,
      isConducting: closed && iBranch > 1e-6,
    };
  });

  const parallelCurrents = readings
    .slice(1)
    .map(rd => rd.current.toFixed(2))
    .join(' + ');

  return {
    isCircuitClosed: true,
    equivalentResistance: req,
    totalResistanceWithInternal: totalR,
    totalCurrent,
    internalVoltageDrop: internalDrop,
    terminalVoltage: terminalV,
    totalPower: terminalV * totalCurrent,
    sourceTotalPower: U * totalCurrent,
    ammeterReading: totalCurrent,
    voltmeterReading: terminalV,
    kvlCheckSummary: `KVL (Hỗn hợp): U_AB = U₁ (${v0.toFixed(2)}V) + U_∥ (${vParallel.toFixed(2)}V) = ${terminalV.toFixed(2)} V`,
    kclCheckSummary: `KCL (Tại nút nhánh //): I₁ = ${totalCurrent.toFixed(2)} A = ${parallelCurrents || totalCurrent.toFixed(2)} A`,
    componentReadings: readings,
  };
}

// ============================================================================
// SUBJECT 5: THERMAL PHYSICS (VẬT LÝ NHIỆT)
// ============================================================================

/**
 * Experiment 11: Heat Transfer and Thermal Equilibrium (Cân bằng nhiệt)
 * Q_tỏa = Q_thu => T_cb = (m1*c1*T1 + m2*c2*T2) / (m1*c1 + m2*c2)
 */
export interface ThermalEquilibriumInput {
  m1: number; // kg (> 0)
  c1: number; // J/(kg·K) (> 0)
  T1: number; // °C
  m2: number; // kg (> 0)
  c2: number; // J/(kg·K) (> 0)
  T2: number; // °C
  thermalConductanceK?: number; // W/K (for time evolution curve)
  t?: number; // s
}

export interface ThermalEquilibriumOutput {
  equilibriumTemp: number; // T_cb (°C)
  heatTransferredJ: number; // Q = m1*c1*|T1 - T_cb| (J)
  heatTransferredKJ: number; // kJ
  C1: number; // m1*c1 (J/K)
  C2: number; // m2*c2 (J/K)
  T1AtTime: number; // °C at time t
  T2AtTime: number; // °C at time t
  tauSeconds: number; // characteristic relaxation time constant (s)
}

export function calculateThermalEquilibrium(
  input: ThermalEquilibriumInput
): ThermalEquilibriumOutput {
  const m1 = clampValue(input.m1, 0.01, 1e4);
  const c1 = clampValue(input.c1, 10, 1e5);
  const m2 = clampValue(input.m2, 0.01, 1e4);
  const c2 = clampValue(input.c2, 10, 1e5);
  const T1 = clampValue(input.T1, -273.15, 5000);
  const T2 = clampValue(input.T2, -273.15, 5000);
  const kCond = clampValue(input.thermalConductanceK ?? 120, 1, 1e5);
  const t = clampValue(input.t ?? 0, 0, 1e6);

  const C1 = m1 * c1;
  const C2 = m2 * c2;
  const equilibriumTemp = (C1 * T1 + C2 * T2) / (C1 + C2);
  const heatTransferredJ = C1 * Math.abs(T1 - equilibriumTemp);

  const tauSeconds = (C1 * C2) / (kCond * (C1 + C2));
  const decay = Math.exp(-t / Math.max(0.1, tauSeconds));
  const T1AtTime = equilibriumTemp + (T1 - equilibriumTemp) * decay;
  const T2AtTime = equilibriumTemp + (T2 - equilibriumTemp) * decay;

  return {
    equilibriumTemp,
    heatTransferredJ,
    heatTransferredKJ: heatTransferredJ / 1000,
    C1,
    C2,
    T1AtTime,
    T2AtTime,
    tauSeconds,
  };
}

/**
 * Experiment 12: Linear Thermal Expansion of Solids (Sự nở dài vì nhiệt)
 * ΔL = α * L0 * ΔT
 * L = L0 * (1 + α * ΔT)
 */
export interface ThermalExpansionInput {
  L0: number; // m (> 0)
  T0: number; // °C
  TFinal: number; // °C
  alpha: number; // 1/K (e.g. 23e-6 for Aluminum)
}

export interface ThermalExpansionOutput {
  deltaT: number; // °C or K
  deltaL: number; // m
  deltaLMillimeters: number; // mm
  finalLength: number; // m
  relativeStrainPercent: number; // (ΔL / L0) * 100 (%)
}

export function calculateThermalExpansion(
  input: ThermalExpansionInput
): ThermalExpansionOutput {
  const L0 = clampValue(input.L0, 0.01, 1e4);
  const T0 = clampValue(input.T0, -270, 3000);
  const TFinal = clampValue(input.TFinal, -270, 3000);
  const deltaT = TFinal - T0;
  const alpha = clampValue(input.alpha, 0, 1e-2);
  const deltaL = alpha * L0 * deltaT;
  const finalLength = L0 + deltaL;

  return {
    deltaT,
    deltaL,
    deltaLMillimeters: deltaL * 1000,
    finalLength,
    relativeStrainPercent: (deltaL / L0) * 100,
  };
}

/**
 * Experiment 13: Changes of State of a Substance (Sự chuyển thể của các chất)
 * Supports multiple substances with distinct melting/boiling temperatures and latent heats
 * at standard atmospheric pressure (1 atm), as well as both heating and cooling modes.
 */
export interface SubstanceThermalSpec {
  id: 'water' | 'ethanol' | 'lead' | 'nitrogen';
  nameVi: string;
  formula: string;
  meltingTempC: number; // T_nc (°C at 1 atm)
  boilingTempC: number; // T_s (°C at 1 atm)
  defaultInitialTempC: number; // °C (in solid state)
  maxGasTempC: number; // °C (upper bound for heating graph)
  cSolid: number; // J/(kg·K)
  cLiquid: number; // J/(kg·K)
  cGas: number; // J/(kg·K)
  latentMeltJPerKg: number; // λ (J/kg)
  latentBoilJPerKg: number; // L (J/kg)
}

export const PHASE_CHANGE_SUBSTANCES: Record<SubstanceThermalSpec['id'], SubstanceThermalSpec> = {
  water: {
    id: 'water',
    nameVi: 'Nước (H₂O ở 1 atm)',
    formula: 'H₂O',
    meltingTempC: 0,
    boilingTempC: 100,
    defaultInitialTempC: -20,
    maxGasTempC: 135,
    cSolid: 2100,
    cLiquid: 4180,
    cGas: 2010,
    latentMeltJPerKg: 334000,
    latentBoilJPerKg: 2260000,
  },
  ethanol: {
    id: 'ethanol',
    nameVi: 'Rượu Êtylic (C₂H₅OH ở 1 atm)',
    formula: 'C₂H₅OH',
    meltingTempC: -114,
    boilingTempC: 78,
    defaultInitialTempC: -135,
    maxGasTempC: 110,
    cSolid: 1200,
    cLiquid: 2440,
    cGas: 1600,
    latentMeltJPerKg: 108000,
    latentBoilJPerKg: 846000,
  },
  lead: {
    id: 'lead',
    nameVi: 'Chì (Pb — Kim loại ở 1 atm)',
    formula: 'Pb',
    meltingTempC: 327.5,
    boilingTempC: 1749,
    defaultInitialTempC: 25,
    maxGasTempC: 1900,
    cSolid: 130,
    cLiquid: 138,
    cGas: 120,
    latentMeltJPerKg: 25000,
    latentBoilJPerKg: 858000,
  },
  nitrogen: {
    id: 'nitrogen',
    nameVi: 'Nitơ (N₂ ở 1 atm)',
    formula: 'N₂',
    meltingTempC: -210,
    boilingTempC: -196,
    defaultInitialTempC: -225,
    maxGasTempC: -160,
    cSolid: 1600,
    cLiquid: 2040,
    cGas: 1040,
    latentMeltJPerKg: 25700,
    latentBoilJPerKg: 199000,
  },
};

export interface PhaseChangeInput {
  substanceId?: SubstanceThermalSpec['id'];
  massKg: number; // m (kg, > 0)
  powerWatts: number; // P (W, > 0)
  initialTempC?: number; // °C (defaults to substance's defaultInitialTempC)
  timeSeconds: number; // t (s, >= 0)
  mode?: 'heating' | 'cooling';
}

export interface PhaseChangeOutput {
  substance: SubstanceThermalSpec;
  heatSuppliedJ: number; // Q = P * t (J)
  heatSuppliedKJ: number; // kJ
  currentTempC: number; // °C
  currentTempK: number; // K
  phase: 'solid' | 'melting' | 'liquid' | 'boiling' | 'gas';
  processLabelVi: string;
  phaseProgress: number; // 0..1 within melting/boiling
  qSolidToMeltJ: number;
  qMeltingLatentJ: number;
  qLiquidToBoilJ: number;
  qBoilingLatentJ: number;
  totalDurationSeconds: number;
}

export function calculatePhaseChangeState(input: PhaseChangeInput): PhaseChangeOutput {
  const sub = PHASE_CHANGE_SUBSTANCES[input.substanceId ?? 'water'] ?? PHASE_CHANGE_SUBSTANCES.water;
  const m = clampValue(input.massKg, 0.05, 100);
  const P = clampValue(input.powerWatts, 10, 1e6);
  const T0 =
    input.initialTempC !== undefined
      ? clampValue(input.initialTempC, -272, sub.meltingTempC - 1)
      : sub.defaultInitialTempC;
  const t = clampValue(input.timeSeconds, 0, 1e6);
  const mode = input.mode ?? 'heating';

  const q1 = m * sub.cSolid * (sub.meltingTempC - T0);
  const q2 = m * sub.latentMeltJPerKg;
  const q3 = m * sub.cLiquid * (sub.boilingTempC - sub.meltingTempC);
  const q4 = m * sub.latentBoilJPerKg;
  const q5 = m * sub.cGas * (sub.maxGasTempC - sub.boilingTempC);
  const totalEnthalpySpan = q1 + q2 + q3 + q4 + q5;
  const totalDurationSeconds = totalEnthalpySpan / P;

  // In cooling mode, start at maxGasTempC and remove heat Q = P*t
  const rawQ = P * t;
  const effectiveQ =
    mode === 'cooling'
      ? clampValue(totalEnthalpySpan - rawQ, 0, totalEnthalpySpan)
      : clampValue(rawQ, 0, totalEnthalpySpan);

  let currentTempC = T0;
  let phase: PhaseChangeOutput['phase'] = 'solid';
  let phaseProgress = 0;
  let processLabelVi = '';

  if (effectiveQ <= q1) {
    phase = 'solid';
    currentTempC = T0 + effectiveQ / (m * sub.cSolid);
    phaseProgress = q1 > 0 ? effectiveQ / q1 : 1;
    processLabelVi =
      mode === 'cooling'
        ? `Thể Rắn (Làm lạnh từ ${sub.meltingTempC}°C xuống ${T0}°C)`
        : `Thể Rắn (Tăng nhiệt độ tới điểm nóng chảy ${sub.meltingTempC}°C)`;
  } else if (effectiveQ <= q1 + q2) {
    phase = 'melting';
    currentTempC = sub.meltingTempC;
    phaseProgress = (effectiveQ - q1) / q2;
    processLabelVi =
      mode === 'cooling'
        ? `Đang Đông đặc ở ${sub.meltingTempC}°C (Nhiệt độ không đổi, tỏa nhiệt Q = m·λ)`
        : `Đang Nóng chảy ở ${sub.meltingTempC}°C (Nhiệt độ không đổi, thu nhiệt Q = m·λ)`;
  } else if (effectiveQ <= q1 + q2 + q3) {
    phase = 'liquid';
    currentTempC = sub.meltingTempC + (effectiveQ - q1 - q2) / (m * sub.cLiquid);
    phaseProgress = (effectiveQ - q1 - q2) / q3;
    processLabelVi =
      mode === 'cooling'
        ? `Thể Lỏng (Hạ nhiệt từ ${sub.boilingTempC}°C xuống ${sub.meltingTempC}°C)`
        : `Thể Lỏng (Đun nóng từ ${sub.meltingTempC}°C tới điểm sôi ${sub.boilingTempC}°C)`;
  } else if (effectiveQ <= q1 + q2 + q3 + q4) {
    phase = 'boiling';
    currentTempC = sub.boilingTempC;
    phaseProgress = (effectiveQ - q1 - q2 - q3) / q4;
    processLabelVi =
      mode === 'cooling'
        ? `Đang Ngưng tụ ở ${sub.boilingTempC}°C (Nhiệt độ không đổi, tỏa nhiệt Q = m·L)`
        : `Đang Sôi & Hóa hơi ở ${sub.boilingTempC}°C (Nhiệt độ không đổi, thu nhiệt Q = m·L)`;
  } else {
    phase = 'gas';
    currentTempC = sub.boilingTempC + (effectiveQ - q1 - q2 - q3 - q4) / (m * sub.cGas);
    phaseProgress = 1;
    processLabelVi =
      mode === 'cooling'
        ? `Thể Khí / Hơi (Làm lạnh hơi về điểm ngưng tụ ${sub.boilingTempC}°C)`
        : `Thể Khí / Hơi quá nhiệt (> ${sub.boilingTempC}°C)`;
  }

  return {
    substance: sub,
    heatSuppliedJ: rawQ,
    heatSuppliedKJ: rawQ / 1000,
    currentTempC,
    currentTempK: currentTempC + 273.15,
    phase,
    processLabelVi,
    phaseProgress: clampValue(phaseProgress, 0, 1),
    qSolidToMeltJ: q1,
    qMeltingLatentJ: q2,
    qLiquidToBoilJ: q3,
    qBoilingLatentJ: q4,
    totalDurationSeconds,
  };
}

// ============================================================================
// SUBJECT 6: IDEAL GASES (KHÍ LÝ TƯỞNG)
// ============================================================================

/**
 * Experiment 14, 15, 16, 17: Ideal Gas Law & Kinetic Theory
 * P * V = n * R * T
 * Strictly uses Kelvin temperature T_K > 0.
 */
export interface IdealGasStateInput {
  solveFor: 'P' | 'V' | 'T' | 'n';
  P_kPa?: number; // kPa
  V_L?: number; // Liters (dm^3)
  T_K?: number; // Kelvin (> 0)
  n_mol?: number; // moles (> 0)
  molarMassKgPerMol?: number; // M (kg/mol), default 0.028 for N2 / Air
}

export interface IdealGasStateOutput {
  P_kPa: number; // kPa
  P_Pa: number; // Pa
  P_atm: number; // atm (1 atm = 101.325 kPa)
  V_L: number; // L
  V_m3: number; // m^3
  T_K: number; // K
  T_C: number; // °C
  n_mol: number; // mol
  particleDensityPerM3: number; // N / V (m^-3)
  vRms: number; // sqrt(3RT / M) (m/s)
  avgKineticEnergyJ: number; // (3/2) k_B T (J)
  internalEnergyJ: number; // (3/2) n R T (J for monatomic ideal gas)
  pvProductJ: number; // P * V = n * R * T (J)
  collisionFrequencyRelative: number; // proportional to (n/V) * v_rms
}

export function calculateIdealGasState(input: IdealGasStateInput): IdealGasStateOutput {
  const R = PHYSICS_CONSTANTS.GAS_R;
  const kB = PHYSICS_CONSTANTS.BOLTZMANN_K;
  const NA = PHYSICS_CONSTANTS.AVOGADRO_NA;
  const M = clampValue(input.molarMassKgPerMol ?? 0.028, 0.002, 0.5);

  let P = clampValue(input.P_kPa ?? 101.325, 0.1, 1e5);
  let V = clampValue(input.V_L ?? 22.414, 0.1, 1e5);
  let T = clampValue(input.T_K ?? 273.15, 1, 1e5);
  let n = clampValue(input.n_mol ?? 1.0, 0.001, 1e4);

  // P (kPa) * V (L) = (P * 1000 Pa) * (V * 0.001 m^3) = P*V (J) = n * R * T
  if (input.solveFor === 'P') {
    P = (n * R * T) / V;
  } else if (input.solveFor === 'V') {
    V = (n * R * T) / P;
  } else if (input.solveFor === 'T') {
    T = Math.max(1, (P * V) / (n * R));
  } else if (input.solveFor === 'n') {
    n = (P * V) / (R * T);
  }

  const V_m3 = V * 1e-3;
  const P_Pa = P * 1e3;
  const vRms = Math.sqrt((3 * R * T) / M);
  const avgKineticEnergyJ = 1.5 * kB * T;
  const internalEnergyJ = 1.5 * n * R * T;
  const particleDensityPerM3 = (n * NA) / V_m3;
  const collisionFrequencyRelative = (n / V) * vRms;

  return {
    P_kPa: P,
    P_Pa,
    P_atm: P / 101.325,
    V_L: V,
    V_m3,
    T_K: T,
    T_C: T - 273.15,
    n_mol: n,
    particleDensityPerM3,
    vRms,
    avgKineticEnergyJ,
    internalEnergyJ,
    pvProductJ: P * V,
    collisionFrequencyRelative,
  };
}

// ============================================================================
// SUBJECT 7: MAGNETISM (TỪ TRƯỜNG)
// ============================================================================

/**
 * Experiment 18: Magnetic Field of a Bar Magnet (in mT)
 * Uses a finite-pole dipole model outside the magnet and continuous S->N internal
 * flux inside the magnet body so field lines form physically closed loops
 * (outside: North -> South; inside magnet: South -> North).
 */
export interface BarMagnetFieldInput {
  magnetX: number; // m
  magnetY: number; // m
  magnetAngleRad: number; // rad (0 = North pointing +x)
  dipoleMoment: number; // magnetic moment scale (A·m^2 equivalent)
  halfLength: number; // m (half-length between N and S poles, default 0.1m)
  probeX: number; // m
  probeY: number; // m
}

export interface BarMagnetFieldOutput {
  Bx: number; // mT
  By: number; // mT
  B: number; // mT
  compassAngleDeg: number; // direction needle North points (deg)
  isInsideMagnet: boolean;
}

export function calculateBarMagnetField(input: BarMagnetFieldInput): BarMagnetFieldOutput {
  const cosA = Math.cos(input.magnetAngleRad);
  const sinA = Math.sin(input.magnetAngleRad);
  const L = clampValue(input.halfLength, 0.04, 1.0);
  const halfWidth = L * 0.35;

  // Transform probe position into magnet's local frame (u along S->N axis, v perpendicular)
  const relX = input.probeX - input.magnetX;
  const relY = input.probeY - input.magnetY;
  const u = relX * cosA + relY * sinA;
  const v = -relX * sinA + relY * cosA;

  const isInsideMagnet = Math.abs(u) < L * 0.92 && Math.abs(v) < halfWidth;
  const scale = clampValue(input.dipoleMoment, 0.1, 20) * 0.08; // calibrated to realistic mT at 10-30cm

  if (isInsideMagnet) {
    // Inside a bar magnet / solenoid, magnetic field B points from South (-u) to North (+u)
    const B_internal = (scale / Math.pow(L, 2)) * 2.5;
    const Bx = B_internal * cosA;
    const By = B_internal * sinA;
    return {
      Bx,
      By,
      B: B_internal,
      compassAngleDeg: radToDeg(input.magnetAngleRad),
      isInsideMagnet: true,
    };
  }

  // Outside the magnet: North pole (+qm at +L) and South pole (-qm at -L)
  const nX = input.magnetX + L * cosA;
  const nY = input.magnetY + L * sinA;
  const sX = input.magnetX - L * cosA;
  const sY = input.magnetY - L * sinA;

  const dxN = input.probeX - nX;
  const dyN = input.probeY - nY;
  const rawRN = Math.hypot(dxN, dyN);
  const safeRN = Math.max(0.03, rawRN);

  const dxS = input.probeX - sX;
  const dyS = input.probeY - sY;
  const rawRS = Math.hypot(dxS, dyS);
  const safeRS = Math.max(0.03, rawRS);

  const bN = scale / (safeRN * safeRN);
  const bS = scale / (safeRS * safeRS);

  const Bx =
    (rawRN > 1e-6 ? bN * (dxN / rawRN) : 0) -
    (rawRS > 1e-6 ? bS * (dxS / rawRS) : 0);
  const By =
    (rawRN > 1e-6 ? bN * (dyN / rawRN) : 0) -
    (rawRS > 1e-6 ? bS * (dyS / rawRS) : 0);

  const B = Math.hypot(Bx, By);
  const compassAngleDeg = B > 1e-9 ? radToDeg(Math.atan2(By, Bx)) : 0;

  return { Bx, By, B, compassAngleDeg, isInsideMagnet: false };
}

/**
 * Experiment 19: Magnetic Field of a Straight Current-Carrying Wire
 * B = 2e-7 * I / r (Tesla)
 */
export interface StraightWireFieldInput {
  currentAmps: number; // I (A)
  distanceMeters: number; // r (m, > 0)
  directionOutOfPage?: boolean; // true = ⊙ (CCW), false = ⊗ (CW)
}

export interface StraightWireFieldOutput {
  B_Tesla: number; // T
  B_microTesla: number; // μT
  fieldDirection: 'counter-clockwise' | 'clockwise' | 'none';
}

export function calculateStraightWireField(
  input: StraightWireFieldInput
): StraightWireFieldOutput {
  const I = clampValue(Math.abs(input.currentAmps), 0, 1e4);
  const r = clampValue(input.distanceMeters, 0.005, 100);
  const B_Tesla = (2e-7 * I) / r;
  const B_microTesla = B_Tesla * 1e6;

  let fieldDirection: StraightWireFieldOutput['fieldDirection'] = 'none';
  if (I > 1e-6) {
    fieldDirection = input.directionOutOfPage ?? true ? 'counter-clockwise' : 'clockwise';
  }

  return { B_Tesla, B_microTesla, fieldDirection };
}

/**
 * Experiment 20: Magnetic Field of a Circular Loop and Solenoid
 * Circular Loop center: B = 2π * 10^-7 * N * I / R
 * Circular Loop on-axis at x: B(x) = (μ0 * N * I * R^2) / (2 * (R^2 + x^2)^(3/2))
 * Ideal Solenoid interior: B = 4π * 10^-7 * (N / l) * I
 * Finite Solenoid on-axis at x (from center):
 *   B(x) = 0.5 * μ0 * n * I * ( (x + l/2)/sqrt(R^2 + (x + l/2)^2) - (x - l/2)/sqrt(R^2 + (x - l/2)^2) )
 */
export interface LoopSolenoidFieldInput {
  mode: 'circular_loop' | 'solenoid';
  currentAmps: number; // I (A)
  turnsN: number; // N (>= 1)
  radiusMeters?: number; // R (m, > 0) for loop or finite solenoid
  lengthMeters?: number; // l (m, > 0) for solenoid
  axialX?: number; // x position along axis from center (m)
  reverseDirection?: boolean;
}

export interface LoopSolenoidFieldOutput {
  B_Tesla: number; // T at center (ideal formula)
  B_milliTesla: number; // mT at center
  B_microTesla: number; // μT at center
  B_axialMilliTesla: number; // mT at axial position x
  turnsPerMeter: number; // n = N / l (for solenoid)
  northPoleSide: 'right' | 'left';
}

export function calculateLoopOrSolenoidField(
  input: LoopSolenoidFieldInput
): LoopSolenoidFieldOutput {
  const I = clampValue(Math.abs(input.currentAmps), 0, 1e4);
  const N = Math.max(1, Math.round(clampValue(input.turnsN, 1, 1e5)));
  const R = clampValue(input.radiusMeters ?? 0.06, 0.01, 10);
  const x = clampValue(input.axialX ?? 0, -2, 2);
  const northPoleSide: 'right' | 'left' = input.reverseDirection ? 'left' : 'right';

  if (input.mode === 'circular_loop') {
    const B_Tesla = (2 * Math.PI * 1e-7 * N * I) / R;
    const B_axialTesla =
      (PHYSICS_CONSTANTS.MU_0 * N * I * R * R) /
      (2 * Math.pow(R * R + x * x, 1.5));
    return {
      B_Tesla,
      B_milliTesla: B_Tesla * 1e3,
      B_microTesla: B_Tesla * 1e6,
      B_axialMilliTesla: B_axialTesla * 1e3,
      turnsPerMeter: 0,
      northPoleSide,
    };
  }

  const l = clampValue(input.lengthMeters ?? 0.25, 0.02, 20);
  const turnsPerMeter = N / l;
  const B_Tesla = 4 * Math.PI * 1e-7 * turnsPerMeter * I;

  // Exact axial field of finite solenoid of length l and radius R at axial coordinate x:
  const x1 = x + l / 2;
  const x2 = x - l / 2;
  const cosTheta1 = x1 / Math.hypot(R, x1);
  const cosTheta2 = x2 / Math.hypot(R, x2);
  const B_axialTesla = 0.5 * PHYSICS_CONSTANTS.MU_0 * turnsPerMeter * I * (cosTheta1 - cosTheta2);

  return {
    B_Tesla,
    B_milliTesla: B_Tesla * 1e3,
    B_microTesla: B_Tesla * 1e6,
    B_axialMilliTesla: B_axialTesla * 1e3,
    turnsPerMeter,
    northPoleSide,
  };
}

// ============================================================================
// PHASE 1 — GRADE 10 EXPANSION: 6 CORE CURRICULUM EXPERIMENTS (GDPT 2018)
// ============================================================================

/**
 * Experiment A (exp_planned_g10_measurement_uncertainty):
 * Measurement, Resolution, Mean Value, Absolute & Relative Uncertainty
 * A = Ā ± ΔA, where ΔA = ΔĀ + ΔA_dc and δA = (ΔA / |Ā|) * 100%
 */
export interface MeasurementUncertaintyInput {
  trials?: number[];
  readings?: number[];
  instrumentResolution: number; // Smallest division Δ_dc (> 0)
  instrumentErrorFactor?: number; // ΔA_dc = factor * Δ_dc (default 0.5)
  unit?: string;
  indirectFreeFallHeightMeters?: number; // Optional h (m) for indirect free-fall g = 2h / t^2
  indirectHeightUncertaintyMeters?: number; // Optional Δh (m)
  indirectHeightM?: number;
  indirectDeltaHeightM?: number;
}

export interface MeasurementUncertaintyOutput {
  trials: number[];
  trialCount: number;
  count: number;
  sanitizedReadings: number[];
  meanValue: number; // Ā
  mean: number; // Ā
  absoluteDeviations: number[]; // |Ā - A_i|
  meanAbsoluteError: number; // ΔĀ = (1/n) * sum(|Ā - A_i|)
  instrumentError: number; // ΔA_dc = factor * Δ_dc (half-width resolution bound a)
  rectangularStandardUncertainty: number; // u_B = ΔA_dc / √3 (Type B rectangular distribution standard uncertainty)
  totalUncertainty: number; // ΔA = ΔĀ + ΔA_dc (Linear textbook bound)
  totalAbsoluteUncertainty: number; // ΔA = ΔĀ + ΔA_dc
  relativeUncertaintyPercent: number; // δA = (ΔA / |Ā|) * 100%
  sampleStdDev: number; // s = sqrt(sum(A_i - Ā)^2 / (n - 1))
  standardErrorOfMean: number; // u_A = s_Ā = s / sqrt(n)
  quadratureCombinedUncertainty: number; // u_c = sqrt(u_A^2 + u_B^2) = sqrt(s_Ā^2 + (ΔA_dc/√3)^2)
  quadratureRelativePercent: number; // (u_c / |Ā|) * 100%
  minReading: number;
  maxReading: number;
  formattedResult: string;
  indirectGravity?: {
    gMean: number;
    gAbsoluteError: number; // Linear textbook bound Δg = ḡ * (δh + 2*δt)
    gRelativePercent: number; // δg = (Δh/h + 2*Δt/t) * 100%
    gQuadratureError: number; // Independent quadrature Δg_quad = ḡ * sqrt((Δh/h)^2 + (2*Δt/t)^2)
    gQuadratureRelativePercent: number;
    formattedG: string;
  };
  IndirectGravityG?: {
    gMean: number; // ḡ = 2h̄ / t̄^2
    deltaG: number; // Δg = ḡ * (Δh/h + 2*Δt/t)
    relativeErrorGPercent: number; // δg (%)
  };
}

export function calculateMeasurementUncertainty(
  input: MeasurementUncertaintyInput
): MeasurementUncertaintyOutput {
  const rawList = input.trials ?? input.readings ?? [];
  const validReadings = rawList
    .filter(v => Number.isFinite(v))
    .map(v => clampValue(v, -1e6, 1e6));

  const sanitizedReadings = validReadings.length > 0 ? validReadings : [0];
  const n = sanitizedReadings.length;
  const resolution = clampValue(Math.abs(input.instrumentResolution), 1e-6, 1e4);
  const factor =
    input.instrumentErrorFactor !== undefined && input.instrumentErrorFactor > 0
      ? clampValue(input.instrumentErrorFactor, 0.1, 2)
      : 0.5;
  // Half-width bound ΔA_dc = factor * Δ_dc
  const instrumentError = resolution * factor;
  // Type B standard uncertainty assuming rectangular (uniform) probability distribution on [-ΔA_dc, +ΔA_dc]: u_B = ΔA_dc / √3
  const rectangularStandardUncertainty = instrumentError / Math.sqrt(3);
  const unit = input.unit ?? 'mm';

  const sum = sanitizedReadings.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;

  const absoluteDeviations = sanitizedReadings.map(v => Math.abs(mean - v));
  const arithmeticMeanDeviation =
    n > 1 ? absoluteDeviations.reduce((acc, d) => acc + d, 0) / n : 0;

  // Method 1 (Vietnamese GDPT 2018 Textbook): Linear addition of uncertainty bounds ΔA = ΔĀ + ΔA_dc
  const totalAbsoluteUncertainty = arithmeticMeanDeviation + instrumentError;
  const relativeUncertaintyPercent =
    Math.abs(mean) > 1e-9
      ? (totalAbsoluteUncertainty / Math.abs(mean)) * 100
      : 0;

  // Method 2 (ISO GUM Statistical Metrology): Root-sum-square of Type A (u_A = s / √n) and Type B (u_B = ΔA_dc / √3)
  const varianceSum = sanitizedReadings.reduce(
    (acc, v) => acc + (v - mean) * (v - mean),
    0
  );
  const sampleStdDev = n > 1 ? Math.sqrt(varianceSum / (n - 1)) : 0;
  const standardErrorOfMean = n > 1 ? sampleStdDev / Math.sqrt(n) : 0;
  const quadratureCombinedUncertainty = Math.hypot(
    standardErrorOfMean,
    rectangularStandardUncertainty
  );
  const quadratureRelativePercent =
    Math.abs(mean) > 1e-9
      ? (quadratureCombinedUncertainty / Math.abs(mean)) * 100
      : 0;

  const decimals = resolution < 0.01 ? 4 : resolution < 0.1 ? 3 : 2;
  const formattedResult = `A = ${mean.toFixed(decimals)} ± ${totalAbsoluteUncertainty.toFixed(decimals)} ${unit}`;

  const hInput = input.indirectFreeFallHeightMeters ?? input.indirectHeightM;
  const dhInput = input.indirectHeightUncertaintyMeters ?? input.indirectDeltaHeightM;

  let indirectGravity: MeasurementUncertaintyOutput['indirectGravity'] = undefined;
  let IndirectGravityG: MeasurementUncertaintyOutput['IndirectGravityG'] = undefined;

  if (hInput !== undefined && hInput > 0 && mean > 1e-4) {
    const h = clampValue(hInput, 0.01, 100);
    const dh = clampValue(dhInput ?? 0.001, 0, 1);
    const gMean = (2 * h) / (mean * mean);
    const relH = dh / h;
    const relT = totalAbsoluteUncertainty / mean;
    const relG = relH + 2 * relT;
    const deltaG = gMean * relG;
    const relGQuad = Math.hypot(relH, 2 * relT);
    const gQuadratureError = gMean * relGQuad;
    indirectGravity = {
      gMean,
      gAbsoluteError: deltaG,
      gRelativePercent: relG * 100,
      gQuadratureError,
      gQuadratureRelativePercent: relGQuad * 100,
      formattedG: `g = ${gMean.toFixed(2)} ± ${deltaG.toFixed(2)} m/s²`,
    };
    IndirectGravityG = {
      gMean,
      deltaG,
      relativeErrorGPercent: relG * 100,
    };
  }

  return {
    trials: sanitizedReadings,
    trialCount: n,
    count: n,
    sanitizedReadings,
    meanValue: mean,
    mean,
    absoluteDeviations,
    meanAbsoluteError: arithmeticMeanDeviation,
    instrumentError,
    rectangularStandardUncertainty,
    totalUncertainty: totalAbsoluteUncertainty,
    totalAbsoluteUncertainty,
    relativeUncertaintyPercent,
    sampleStdDev,
    standardErrorOfMean,
    quadratureCombinedUncertainty,
    quadratureRelativePercent,
    minReading: Math.min(...sanitizedReadings),
    maxReading: Math.max(...sanitizedReadings),
    formattedResult,
    indirectGravity,
    IndirectGravityG,
  };
}

/**
 * Experiment B (exp_planned_g10_forces_equilibrium):
 * Force Composition, Translational Equilibrium (∑F⃗ = 0⃗) and Rotational Torque Equilibrium (∑M = 0)
 */
export interface ForcesEquilibriumInput {
  // Part 1: Concurrent forces F1, F2 and optional balancing force F3 (if omitted, auto-balances F1+F2)
  f1Magnitude: number; // N (>= 0)
  f1AngleDeg: number; // deg (-180..180)
  f2Magnitude: number; // N (>= 0)
  f2AngleDeg: number; // deg (-180..180)
  f3Magnitude?: number; // N (>= 0)
  f3AngleDeg?: number; // deg (-180..180)
  // Part 2: Rigid lever beam with pivot at pivotPositionMeters (m from center of beam)
  pivotPositionMeters?: number;
  pivotX?: number; // m (-0.8..0.8, default 0)
  beamMassKg?: number; // kg (>= 0, default 0)
  leftForceMagnitude?: number;
  leftForceN?: number; // Downward/angled force at left side (N, >= 0)
  leftDistanceFromPivot?: number;
  leftDistanceFromPivotM?: number; // Distance from pivot to left application point (m, >= 0)
  leftForceAngleDeg?: number; // Angle between force and lever arm (deg, default 90)
  rightForceMagnitude?: number;
  rightForceN?: number; // Downward/angled force at right side (N, >= 0)
  rightDistanceFromPivot?: number;
  rightDistanceFromPivotM?: number; // Distance from pivot to right application point (m, >= 0)
  rightForceAngleDeg?: number; // Angle between force and lever arm (deg, default 90)
  g?: number; // m/s^2
}

export interface ForcesEquilibriumOutput {
  // Concurrent force composition
  f1x: number;
  f1y: number;
  f2x: number;
  f2y: number;
  angleBetween12Deg: number;
  angleBetweenF1F2Deg: number;
  resultant12x: number;
  resultant12y: number;
  resultant12X: number;
  resultant12Y: number;
  resultant12Magnitude: number; // sqrt(F1^2 + F2^2 + 2*F1*F2*cos(Δα))
  resultant12AngleDeg: number;
  idealEquilibrantMagnitude: number;
  idealEquilibrantAngleDeg: number;
  netForceX: number; // Including F3
  netForceY: number;
  netForceMagnitude: number;
  isTranslationalEquilibrium: boolean;

  // Rotational torque / moment balance
  leftLeverArm: number;
  rightLeverArm: number;
  leftLeverArmM: number; // d1 = r1 * sin(θ1)
  rightLeverArmM: number; // d2 = r2 * sin(θ2)
  counterClockwiseTorqueNm: number; // M_ccw = F_left * d1
  clockwiseTorqueNm: number; // M_cw = F_right * d2
  beamWeightTorqueNm: number; // M_beam due to offset pivot
  netTorqueNm: number; // ∑M = M_ccw - M_cw + M_beam
  supportReactionForceN: number; // Vertical support reaction R_Oy
  pivotNormalForceN: number; // Vertical support reaction R_Oy
  reactionForceX: number; // Horizontal pin reaction R_Ox
  reactionForceY: number; // Vertical pin reaction R_Oy
  totalPinReactionForceN: number; // R_O = sqrt(R_Ox^2 + R_Oy^2)
  isRotationalEquilibrium: boolean;
  isFullEquilibrium: boolean;
  rotationDirection: 'balanced' | 'ccw' | 'cw';
  requiredRightDistanceForBalanceM: number | null;
  leverState: 'balanced' | 'tilting_counterclockwise' | 'tilting_clockwise';
}

export function calculateForcesAndMomentsEquilibrium(
  input: ForcesEquilibriumInput
): ForcesEquilibriumOutput {
  const F1 = clampValue(input.f1Magnitude, 0, 1e4);
  const a1 = degToRad(clampValue(input.f1AngleDeg, -360, 360));
  const F2 = clampValue(input.f2Magnitude, 0, 1e4);
  const a2 = degToRad(clampValue(input.f2AngleDeg, -360, 360));
  const g =
    input.g !== undefined && input.g > 0
      ? clampValue(input.g, 0.1, 100)
      : PHYSICS_CONSTANTS.G_DEFAULT;

  const f1x = F1 * Math.cos(a1);
  const f1y = F1 * Math.sin(a1);
  const f2x = F2 * Math.cos(a2);
  const f2y = F2 * Math.sin(a2);

  const resultant12X = f1x + f2x;
  const resultant12Y = f1y + f2y;
  const resultant12Magnitude = Math.hypot(resultant12X, resultant12Y);
  const resultant12AngleDeg =
    resultant12Magnitude > 1e-9 ? radToDeg(Math.atan2(resultant12Y, resultant12X)) : 0;

  let diffDeg = Math.abs(input.f1AngleDeg - input.f2AngleDeg) % 360;
  if (diffDeg > 180) diffDeg = 360 - diffDeg;

  const idealEquilibrantMagnitude = resultant12Magnitude;
  let idealEquilibrantAngleDeg = resultant12AngleDeg + 180;
  if (idealEquilibrantAngleDeg > 180) idealEquilibrantAngleDeg -= 360;

  // If f3Magnitude is omitted (undefined), auto-apply the ideal equilibrant F3 = -F12
  const F3 =
    input.f3Magnitude !== undefined
      ? clampValue(input.f3Magnitude, 0, 1e4)
      : idealEquilibrantMagnitude;
  const a3 =
    input.f3AngleDeg !== undefined
      ? degToRad(clampValue(input.f3AngleDeg, -360, 360))
      : degToRad(idealEquilibrantAngleDeg);

  const f3x = F3 * Math.cos(a3);
  const f3y = F3 * Math.sin(a3);

  const netForceX = resultant12X + f3x;
  const netForceY = resultant12Y + f3y;
  const netForceMagnitude = Math.hypot(netForceX, netForceY);
  const isTranslationalEquilibrium = netForceMagnitude <= 0.05;

  // Rotational torque on lever
  const pivotX = clampValue(input.pivotPositionMeters ?? input.pivotX ?? 0, -2, 2);
  const beamMass = clampValue(input.beamMassKg ?? 0, 0, 1000);
  const FLeft = clampValue(input.leftForceMagnitude ?? input.leftForceN ?? 0, 0, 1e5);
  const rLeft = clampValue(
    input.leftDistanceFromPivot ?? input.leftDistanceFromPivotM ?? 0,
    0,
    10
  );
  const thetaLeft = degToRad(clampValue(input.leftForceAngleDeg ?? 90, 0, 180));

  const FRight = clampValue(input.rightForceMagnitude ?? input.rightForceN ?? 0, 0, 1e5);
  const rRight = clampValue(
    input.rightDistanceFromPivot ?? input.rightDistanceFromPivotM ?? 0,
    0,
    10
  );
  const thetaRight = degToRad(clampValue(input.rightForceAngleDeg ?? 90, 0, 180));

  const leftLeverArmM = rLeft * Math.sin(thetaLeft);
  const rightLeverArmM = rRight * Math.sin(thetaRight);

  const counterClockwiseTorqueNm = FLeft * leftLeverArmM;
  const clockwiseTorqueNm = FRight * rightLeverArmM;
  const beamWeightTorqueNm = beamMass * g * pivotX;

  const netTorqueNm = counterClockwiseTorqueNm - clockwiseTorqueNm + beamWeightTorqueNm;
  const isRotationalEquilibrium = Math.abs(netTorqueNm) <= 0.02;

  const reactionForceY =
    FLeft * Math.sin(thetaLeft) + FRight * Math.sin(thetaRight) + beamMass * g;
  const reactionForceX =
    -(FLeft * Math.cos(thetaLeft) + FRight * Math.cos(thetaRight));
  const totalPinReactionForceN = Math.hypot(reactionForceX, reactionForceY);

  const denomRight = FRight * Math.sin(thetaRight);
  const requiredRightDistanceForBalanceM =
    denomRight > 1e-6 && counterClockwiseTorqueNm + beamWeightTorqueNm >= 0
      ? (counterClockwiseTorqueNm + beamWeightTorqueNm) / denomRight
      : null;

  let leverState: ForcesEquilibriumOutput['leverState'] = 'balanced';
  let rotationDirection: ForcesEquilibriumOutput['rotationDirection'] = 'balanced';
  if (!isRotationalEquilibrium) {
    leverState = netTorqueNm > 0 ? 'tilting_counterclockwise' : 'tilting_clockwise';
    rotationDirection = netTorqueNm > 0 ? 'ccw' : 'cw';
  }

  return {
    f1x,
    f1y,
    f2x,
    f2y,
    angleBetween12Deg: diffDeg,
    angleBetweenF1F2Deg: diffDeg,
    resultant12x: resultant12X,
    resultant12y: resultant12Y,
    resultant12X,
    resultant12Y,
    resultant12Magnitude,
    resultant12AngleDeg,
    idealEquilibrantMagnitude,
    idealEquilibrantAngleDeg,
    netForceX,
    netForceY,
    netForceMagnitude,
    isTranslationalEquilibrium,
    leftLeverArm: leftLeverArmM,
    rightLeverArm: rightLeverArmM,
    leftLeverArmM,
    rightLeverArmM,
    counterClockwiseTorqueNm,
    clockwiseTorqueNm,
    beamWeightTorqueNm,
    netTorqueNm,
    supportReactionForceN: reactionForceY,
    pivotNormalForceN: reactionForceY,
    reactionForceX,
    reactionForceY,
    totalPinReactionForceN,
    isRotationalEquilibrium,
    isFullEquilibrium: isTranslationalEquilibrium && isRotationalEquilibrium,
    rotationDirection,
    requiredRightDistanceForBalanceM,
    leverState,
  };
}

/**
 * Experiment C (exp_planned_g10_work_energy_conservation):
 * Mechanical Work, Power, Work-Energy Theorem & Conservation of Mechanical Energy
 * A = F * s * cos(α), ΔW_đ = A_net, W = W_đ + W_t, ΔW = A_ms = -Q_thermal
 */
export interface WorkEnergyInput {
  massKg: number; // m (> 0, kg)
  initialHeightMeters?: number;
  initialHeightM?: number; // h0 (>= 0, m)
  initialSpeedMps?: number;
  initialSpeedMs?: number; // v0 (>= 0, m/s)
  appliedForceN: number; // F (>= 0, N)
  forceAngleDeg?: number;
  appliedForceAngleDeg?: number; // α relative to displacement s (deg, -180..180)
  inclineAngleDeg: number; // θ of ramp (deg, 0..60)
  motionDirection?: 'down_incline' | 'up_incline' | 'horizontal';
  displacementMeters?: number;
  displacementM?: number; // s (>= 0, m)
  muK?: number;
  muKinetic?: number; // μ_k (>= 0)
  gravityMps2?: number;
  g?: number; // m/s^2
  durationSeconds?: number;
}

export interface WorkEnergyOutput {
  requestedDisplacementM: number;
  displacementM: number; // Effective physical displacement s_eff = min(s, s_stop)
  displacementMeters: number;
  stoppingDistanceM: number | null; // s_stop if net driving force < friction force
  hasStoppedDueToFriction: boolean;
  initialHeightM: number;
  initialHeightMeters: number;
  finalHeightM: number;
  finalHeightMeters: number;
  initialKineticEnergyJ: number; // W_đ0 = 0.5 * m * v0^2
  initialPotentialEnergyJ: number; // W_t0 = m * g * h0
  initialMechanicalEnergyJ: number; // W_0 = W_đ0 + W_t0
  workAppliedForceJ: number; // A_F = F * s_eff * cos(α)
  workByAppliedForceJ: number;
  workGravityJ: number; // A_P = m * g * (h0 - h)
  workByGravityJ: number;
  normalForceN: number; // N = max(0, m*g*cosθ - F*sinα)
  frictionForceN: number; // F_ms = μ_k * N
  workFrictionJ: number; // A_ms = -F_ms * s_eff (<= 0)
  workByFrictionJ: number;
  netWorkJ: number; // A_net = A_F + A_P + A_ms
  finalKineticEnergyJ: number; // W_đ = W_đ0 + A_net (>= 0)
  finalPotentialEnergyJ: number; // W_t = m * g * h
  finalMechanicalEnergyJ: number; // W = W_đ + W_t
  mechanicalEnergyChangeJ: number; // ΔW = W - W_0 = A_F + A_ms
  finalSpeedMs: number; // v = sqrt(2 * W_đ / m)
  finalSpeedMps: number;
  idealFrictionlessSpeedMs: number; // speed if μ_k = 0
  frictionlessComparisonSpeedMps: number;
  thermalEnergyGeneratedJ: number; // Q = |A_ms|
  thermalEnergyDissipatedJ: number;
  isMechanicalEnergyConserved: boolean;
  averagePowerWatts: number;
  durationSeconds: number;
}

export function calculateWorkAndMechanicalEnergy(
  input: WorkEnergyInput
): WorkEnergyOutput {
  const m = clampValue(input.massKg, 0.05, 1e4);
  const h0 = clampValue(input.initialHeightMeters ?? input.initialHeightM ?? 0, 0, 1e4);
  const v0 = clampValue(input.initialSpeedMps ?? input.initialSpeedMs ?? 0, 0, 1e3);
  const F = clampValue(input.appliedForceN, 0, 1e5);
  const alphaRad = degToRad(
    clampValue(input.forceAngleDeg ?? input.appliedForceAngleDeg ?? 0, -180, 180)
  );
  const mode = input.motionDirection ?? (input.inclineAngleDeg > 0 ? 'down_incline' : 'horizontal');
  const thetaDeg = mode === 'horizontal' ? 0 : clampValue(input.inclineAngleDeg, 0, 75);
  const thetaRad = degToRad(thetaDeg);
  const muK = clampValue(input.muK ?? input.muKinetic ?? 0, 0, 2);
  const rawG = input.gravityMps2 ?? input.g;
  const g =
    rawG !== undefined && rawG > 0
      ? clampValue(rawG, 0.1, 100)
      : PHYSICS_CONSTANTS.G_DEFAULT;

  const rawDisp = input.displacementMeters ?? input.displacementM ?? 0;
  const maxDownhillS =
    mode === 'down_incline' && Math.sin(thetaRad) > 1e-6 && h0 > 0
      ? h0 / Math.sin(thetaRad)
      : clampValue(rawDisp, 0, 1e4);

  const requestedS =
    mode === 'down_incline' && Math.sin(thetaRad) > 1e-6 && h0 > 0
      ? clampValue(rawDisp, 0, maxDownhillS)
      : clampValue(rawDisp, 0, 1e4);

  const initialKineticEnergyJ = 0.5 * m * v0 * v0;
  const initialPotentialEnergyJ = m * g * h0;
  const initialMechanicalEnergyJ = initialKineticEnergyJ + initialPotentialEnergyJ;

  const normalForceN = Math.max(0, m * g * Math.cos(thetaRad) - F * Math.sin(alphaRad));
  const frictionForceN = muK * normalForceN;

  // Net force along displacement direction per meter (F_along = F*cosα ± m*g*sinθ - F_ms)
  const gravityAlongN =
    mode === 'down_incline'
      ? m * g * Math.sin(thetaRad)
      : mode === 'up_incline'
      ? -m * g * Math.sin(thetaRad)
      : 0;
  const netForceAlongN = F * Math.cos(alphaRad) + gravityAlongN - frictionForceN;

  let stoppingDistanceM: number | null = null;
  if (netForceAlongN < -1e-9) {
    // If v0 == 0 and netForceAlongN < 0, block cannot move forward against friction/gravity (s_stop = 0)
    stoppingDistanceM = initialKineticEnergyJ > 0 ? initialKineticEnergyJ / Math.abs(netForceAlongN) : 0;
  }

  const hasStoppedDueToFriction =
    stoppingDistanceM !== null && requestedS > stoppingDistanceM + 1e-7;
  const s =
    stoppingDistanceM !== null ? Math.min(requestedS, stoppingDistanceM) : requestedS;

  let finalHeightM = h0;
  if (mode === 'down_incline') {
    finalHeightM = Math.max(0, h0 - s * Math.sin(thetaRad));
  } else if (mode === 'up_incline') {
    finalHeightM = h0 + s * Math.sin(thetaRad);
  }

  const workAppliedForceJ = F * s * Math.cos(alphaRad);
  const workGravityJ = m * g * (h0 - finalHeightM);
  const workFrictionJ = -frictionForceN * s;

  const netWorkJ = workAppliedForceJ + workGravityJ + workFrictionJ;
  const finalKineticEnergyJ = Math.max(0, initialKineticEnergyJ + netWorkJ);
  const finalPotentialEnergyJ = m * g * finalHeightM;
  const finalMechanicalEnergyJ = finalKineticEnergyJ + finalPotentialEnergyJ;
  const mechanicalEnergyChangeJ = finalMechanicalEnergyJ - initialMechanicalEnergyJ;
  const finalSpeedMs = Math.sqrt((2 * finalKineticEnergyJ) / m);

  // Ideal frictionless comparison at the requested displacement
  const idealHeightAtReq =
    mode === 'down_incline'
      ? Math.max(0, h0 - requestedS * Math.sin(thetaRad))
      : mode === 'up_incline'
      ? h0 + requestedS * Math.sin(thetaRad)
      : h0;
  const idealWorkApplied = F * requestedS * Math.cos(alphaRad);
  const idealWorkGrav = m * g * (h0 - idealHeightAtReq);
  const idealFinalKE = Math.max(0, initialKineticEnergyJ + idealWorkApplied + idealWorkGrav);
  const idealFrictionlessSpeedMs = Math.sqrt((2 * idealFinalKE) / m);

  const thermalEnergyGeneratedJ = Math.abs(workFrictionJ);
  const isMechanicalEnergyConserved =
    Math.abs(workAppliedForceJ) < 1e-5 && thermalEnergyGeneratedJ < 1e-5;

  const avgSpeed = 0.5 * (v0 + finalSpeedMs);
  const durationSeconds =
    input.durationSeconds !== undefined && input.durationSeconds > 0
      ? clampValue(input.durationSeconds, 1e-3, 1e5)
      : avgSpeed > 1e-4
      ? s / avgSpeed
      : 0;
  const totalDrivingWork =
    Math.abs(workAppliedForceJ) > 1e-6 ? Math.abs(workAppliedForceJ) : Math.abs(workGravityJ);
  const averagePowerWatts =
    durationSeconds > 1e-6 ? totalDrivingWork / durationSeconds : 0;

  return {
    requestedDisplacementM: requestedS,
    displacementM: s,
    displacementMeters: s,
    stoppingDistanceM,
    hasStoppedDueToFriction,
    initialHeightM: h0,
    initialHeightMeters: h0,
    finalHeightM,
    finalHeightMeters: finalHeightM,
    initialKineticEnergyJ,
    initialPotentialEnergyJ,
    initialMechanicalEnergyJ,
    workAppliedForceJ,
    workByAppliedForceJ: workAppliedForceJ,
    workGravityJ,
    workByGravityJ: workGravityJ,
    normalForceN,
    frictionForceN,
    workFrictionJ,
    workByFrictionJ: workFrictionJ,
    netWorkJ,
    finalKineticEnergyJ,
    finalPotentialEnergyJ,
    finalMechanicalEnergyJ,
    mechanicalEnergyChangeJ,
    finalSpeedMs,
    finalSpeedMps: finalSpeedMs,
    idealFrictionlessSpeedMs,
    frictionlessComparisonSpeedMps: idealFrictionlessSpeedMs,
    thermalEnergyGeneratedJ,
    thermalEnergyDissipatedJ: thermalEnergyGeneratedJ,
    isMechanicalEnergyConserved,
    averagePowerWatts,
    durationSeconds,
  };
}

/**
 * Experiment D (exp_planned_g10_momentum_collisions):
 * Momentum, Impulse, Conservation of Momentum & 1D Collisions (Elastic / Inelastic / Plastic)
 * p⃗ = m*v⃗, J⃗ = Δp⃗ = F_avg * Δt, m1*v1 + m2*v2 = m1*v1' + m2*v2', e = (v2' - v1') / (v1 - v2)
 */
export interface Collision1DInput {
  m1Kg: number; // > 0 (kg), Object 1 starts at left (x1 < x2)
  v1InitialMps?: number;
  v1InitialMs?: number; // m/s
  m2Kg: number; // > 0 (kg), Object 2 starts at right (x2 > x1)
  v2InitialMps?: number;
  v2InitialMs?: number; // m/s
  restitution?: number;
  restitutionE?: number; // 0 <= e <= 1 (1 = elastic, 0 = perfectly inelastic)
  contactTimeSeconds?: number;
  contactDurationS?: number; // Δt > 0 (s, default 0.05)
}

export interface Collision1DOutput {
  willCollide: boolean;
  restitutionE: number;
  restitution: number;
  p1Initial: number; // kg·m/s
  p2Initial: number; // kg·m/s
  totalMomentumInitial: number; // kg·m/s
  totalMomentumBefore: number;
  v1FinalMs: number; // m/s
  v1FinalMps: number;
  v2FinalMs: number; // m/s
  v2FinalMps: number;
  p1Final: number; // kg·m/s
  p2Final: number; // kg·m/s
  totalMomentumFinal: number; // kg·m/s
  totalMomentumAfter: number;
  impulseOn1Ns: number; // Δp1 = m1*(v1' - v1) (N·s)
  impulseOn2Ns: number; // Δp2 = m2*(v2' - v2) = -Δp1 (N·s)
  averageImpactForceN: number; // |Δp1| / Δt (N)
  keInitialJ: number; // J
  kineticEnergyBeforeJ: number;
  keFinalJ: number; // J
  kineticEnergyAfterJ: number;
  keLostJ: number; // ΔW_đ_lost >= 0 (J)
  kineticEnergyLossJ: number;
  keRetainedPercent: number; // %
  kineticEnergyLossPercent: number; // %
  centerOfMassVelocityMs: number; // v_G = (m1*v1 + m2*v2)/(m1 + m2)
  centerOfMassVelocityMps: number;
  collisionType: 'elastic' | 'inelastic' | 'perfectly_inelastic' | 'no_collision';
}

export function calculateOneDimensionalCollision(
  input: Collision1DInput
): Collision1DOutput {
  const m1 = clampValue(input.m1Kg, 0.05, 1e4);
  const m2 = clampValue(input.m2Kg, 0.05, 1e4);
  const v1 = clampValue(input.v1InitialMps ?? input.v1InitialMs ?? 0, -500, 500);
  const v2 = clampValue(input.v2InitialMps ?? input.v2InitialMs ?? 0, -500, 500);
  const e = clampValue(input.restitution ?? input.restitutionE ?? 1, 0, 1);
  const dt = clampValue(input.contactTimeSeconds ?? input.contactDurationS ?? 0.05, 1e-4, 10);

  const p1Initial = m1 * v1;
  const p2Initial = m2 * v2;
  const totalMomentumInitial = p1Initial + p2Initial;
  const centerOfMassVelocityMs = totalMomentumInitial / (m1 + m2);
  const keInitialJ = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;

  // Since Object 1 is placed to the left of Object 2, a 1D collision occurs iff v1 > v2
  const willCollide = v1 > v2 + 1e-9;

  let v1FinalMs = v1;
  let v2FinalMs = v2;
  if (willCollide) {
    v1FinalMs = (m1 * v1 + m2 * v2 - m2 * e * (v1 - v2)) / (m1 + m2);
    v2FinalMs = (m1 * v1 + m2 * v2 + m1 * e * (v1 - v2)) / (m1 + m2);
  }

  const p1Final = m1 * v1FinalMs;
  const p2Final = m2 * v2FinalMs;
  const totalMomentumFinal = p1Final + p2Final;

  const impulseOn1Ns = p1Final - p1Initial;
  const impulseOn2Ns = p2Final - p2Initial;
  const averageImpactForceN = willCollide ? Math.abs(impulseOn1Ns) / dt : 0;

  const keFinalJ = 0.5 * m1 * v1FinalMs * v1FinalMs + 0.5 * m2 * v2FinalMs * v2FinalMs;
  const keLostJ = Math.max(0, keInitialJ - keFinalJ);
  const keRetainedPercent = keInitialJ > 1e-9 ? (keFinalJ / keInitialJ) * 100 : 100;
  const kineticEnergyLossPercent = keInitialJ > 1e-9 ? (keLostJ / keInitialJ) * 100 : 0;

  let collisionType: Collision1DOutput['collisionType'] = 'no_collision';
  if (willCollide) {
    if (Math.abs(e - 1) < 1e-4) {
      collisionType = 'elastic';
    } else if (e < 1e-4) {
      collisionType = 'perfectly_inelastic';
    } else {
      collisionType = 'inelastic';
    }
  }

  return {
    willCollide,
    restitutionE: e,
    restitution: e,
    p1Initial,
    p2Initial,
    totalMomentumInitial,
    totalMomentumBefore: totalMomentumInitial,
    v1FinalMs,
    v1FinalMps: v1FinalMs,
    v2FinalMs,
    v2FinalMps: v2FinalMs,
    p1Final,
    p2Final,
    totalMomentumFinal,
    totalMomentumAfter: totalMomentumFinal,
    impulseOn1Ns,
    impulseOn2Ns,
    averageImpactForceN,
    keInitialJ,
    kineticEnergyBeforeJ: keInitialJ,
    keFinalJ,
    kineticEnergyAfterJ: keFinalJ,
    keLostJ,
    kineticEnergyLossJ: keLostJ,
    keRetainedPercent,
    kineticEnergyLossPercent,
    centerOfMassVelocityMs,
    centerOfMassVelocityMps: centerOfMassVelocityMs,
    collisionType,
  };
}

/**
 * Experiment E (exp_planned_g10_circular_motion):
 * Uniform Circular Motion & Centripetal Force
 * v = ω*R, T = 2π/ω = 1/f, a_ht = v^2/R = ω^2*R, F_ht = m*a_ht
 */
export interface CircularMotionInput {
  massKg: number; // m (> 0, kg)
  radiusMeters?: number;
  radiusM?: number; // R (> 0, m)
  linearSpeedMps?: number;
  linearSpeedMs?: number; // v (>= 0, m/s)
  angularSpeedRadPerSec?: number;
  angularSpeedRadS?: number; // ω (>= 0, rad/s)
  controlMode?: 'linear_speed' | 'angular_speed';
  maxGripForceN?: number;
  maxAvailableGripForceN?: number; // Optional limit (e.g. max friction or string breaking tension)
  timeSeconds?: number;
  t?: number; // s
}

export interface CircularMotionOutput {
  massKg: number;
  radiusM: number;
  radiusMeters: number;
  linearSpeedMs: number; // v (m/s)
  linearSpeedMps: number;
  angularSpeedRadS: number; // ω (rad/s)
  angularSpeedRadPerSec: number;
  periodS: number; // T (s)
  periodSeconds: number;
  frequencyHz: number; // f (Hz)
  centripetalAccelerationMs2: number; // a_ht = v^2 / R (m/s^2)
  centripetalAccelerationMps2: number;
  centripetalForceN: number; // F_ht = m * v^2 / R (N)
  kineticEnergyJ: number; // W_đ = 0.5 * m * v^2 (J)
  angleRadAtT: number;
  angleRad: number;
  posX: number;
  posY: number;
  x: number;
  y: number;
  velX: number;
  velY: number;
  vx: number;
  vy: number;
  accX: number;
  accY: number;
  ax: number;
  ay: number;
  exceedsMaxGrip: boolean;
}

export function calculateUniformCircularMotion(
  input: CircularMotionInput
): CircularMotionOutput {
  const m = clampValue(input.massKg, 0.01, 1e5);
  const R = clampValue(input.radiusMeters ?? input.radiusM ?? 1, 0.05, 1e4);
  const mode = input.controlMode ?? 'linear_speed';
  const t = clampValue(input.timeSeconds ?? input.t ?? 0, 0, 1e5);

  const rawOmega = input.angularSpeedRadPerSec ?? input.angularSpeedRadS;
  const rawV = input.linearSpeedMps ?? input.linearSpeedMs;

  let v = 0;
  let omega = 0;
  if (mode === 'angular_speed' && rawOmega !== undefined) {
    omega = clampValue(rawOmega, 0, 1e4);
    v = omega * R;
  } else if (rawV !== undefined) {
    v = clampValue(rawV, 0, 1e4);
    omega = v / R;
  } else if (rawOmega !== undefined) {
    omega = clampValue(rawOmega, 0, 1e4);
    v = omega * R;
  }

  const periodS = omega > 1e-9 ? (2 * Math.PI) / omega : Infinity;
  const frequencyHz = omega / (2 * Math.PI);
  const centripetalAccelerationMs2 = (v * v) / R;
  const centripetalForceN = m * centripetalAccelerationMs2;
  const kineticEnergyJ = 0.5 * m * v * v;

  const angleRadAtT = omega * t;
  const cosA = Math.cos(angleRadAtT);
  const sinA = Math.sin(angleRadAtT);

  const posX = R * cosA;
  const posY = R * sinA;
  const velX = -v * sinA;
  const velY = v * cosA;
  const accX = -centripetalAccelerationMs2 * cosA;
  const accY = -centripetalAccelerationMs2 * sinA;

  const maxGrip = input.maxGripForceN ?? input.maxAvailableGripForceN ?? Infinity;
  const exceedsMaxGrip = centripetalForceN > maxGrip + 1e-6;

  return {
    massKg: m,
    radiusM: R,
    radiusMeters: R,
    linearSpeedMs: v,
    linearSpeedMps: v,
    angularSpeedRadS: omega,
    angularSpeedRadPerSec: omega,
    periodS,
    periodSeconds: periodS,
    frequencyHz,
    centripetalAccelerationMs2,
    centripetalAccelerationMps2: centripetalAccelerationMs2,
    centripetalForceN,
    kineticEnergyJ,
    angleRadAtT,
    angleRad: angleRadAtT,
    posX,
    posY,
    x: posX,
    y: posY,
    velX,
    velY,
    vx: velX,
    vy: velY,
    accX,
    accY,
    ax: accX,
    ay: accY,
    exceedsMaxGrip,
  };
}

/**
 * Experiment F (exp_planned_g10_hooke_elasticity):
 * Deformation of Solids, Hooke's Law, Spring Constant & Elastic Potential Energy
 * F_đh = k * |Δl|, W_t = 0.5 * k * (Δl)^2 (within elastic limit Δl <= Δl_gh)
 */
export interface HookeElasticityInput {
  springConstantNPerM?: number;
  springConstantK?: number; // k (> 0, N/m)
  naturalLengthMeters?: number;
  naturalLengthM?: number; // l0 (> 0, m)
  hangingMassKg?: number; // m (>= 0, kg)
  directForceN?: number; // Optional direct pull/push force F (N, overrides m*g if provided)
  elasticLimitExtensionMeters?: number;
  elasticLimitExtensionM?: number; // Δl_gh (> 0, m, default 0.30)
  gravityMps2?: number;
  g?: number; // m/s^2
  comparisonSpringConstantNPerM?: number;
}

export interface HookeElasticityOutput {
  springConstantK: number;
  springConstantNPerM: number;
  naturalLengthM: number;
  naturalLengthMeters: number;
  appliedForceN: number; // F (N)
  idealLinearExtensionM: number; // Δl_ideal = F / k (m)
  actualExtensionM: number; // Δl (m)
  extensionMeters: number;
  actualExtensionCm: number; // Δl (cm)
  totalLengthM: number; // l = l0 + Δl (m)
  stretchedLengthMeters: number;
  restoringForceN: number; // F_đh (N)
  elasticPotentialEnergyJ: number; // W_t = 0.5 * k * Δl^2 (J)
  elasticLimitExtensionM: number;
  elasticLimitForceN: number; // F_gh = k * Δl_gh (N)
  isWithinElasticLimit: boolean;
  regime: 'linear_elastic' | 'beyond_elastic_limit';
  effectiveStiffnessRatio: number; // F / Δl (N/m)
  stiffnessRatioFOverDeltaL: number;
  comparisonExtensionMeters: number | null;
}

export function calculateHookeSpringElasticity(
  input: HookeElasticityInput
): HookeElasticityOutput {
  const k = clampValue(input.springConstantNPerM ?? input.springConstantK ?? 100, 1, 1e5);
  const l0 = clampValue(input.naturalLengthMeters ?? input.naturalLengthM ?? 0.25, 0.05, 10);
  const rawG = input.gravityMps2 ?? input.g;
  const g =
    rawG !== undefined && rawG > 0
      ? clampValue(rawG, 0.1, 100)
      : PHYSICS_CONSTANTS.G_DEFAULT;
  const maxLinearExt = clampValue(
    input.elasticLimitExtensionMeters ?? input.elasticLimitExtensionM ?? 0.3,
    0.02,
    5
  );

  const appliedForceN =
    input.directForceN !== undefined
      ? clampValue(Math.abs(input.directForceN), 0, 1e5)
      : clampValue(input.hangingMassKg ?? 0, 0, 1e4) * g;

  const elasticLimitForceN = k * maxLinearExt;
  const idealLinearExtensionM = appliedForceN / k;
  const isWithinElasticLimit = idealLinearExtensionM <= maxLinearExt + 1e-7;

  let actualExtensionM = idealLinearExtensionM;
  let elasticPotentialEnergyJ = 0.5 * k * actualExtensionM * actualExtensionM;

  if (!isWithinElasticLimit) {
    // Beyond elastic limit: plastic yielding causes disproportionately larger extension
    const excessForce = appliedForceN - elasticLimitForceN;
    actualExtensionM = maxLinearExt + (excessForce / (0.35 * k)) * 1.4;
    elasticPotentialEnergyJ =
      0.5 * k * maxLinearExt * maxLinearExt +
      elasticLimitForceN * (actualExtensionM - maxLinearExt) * 0.5;
  }

  const totalLengthM = l0 + actualExtensionM;
  const restoringForceN = isWithinElasticLimit
    ? appliedForceN
    : elasticLimitForceN + 0.35 * k * (actualExtensionM - maxLinearExt);
  const effectiveStiffnessRatio =
    actualExtensionM > 1e-9 ? appliedForceN / actualExtensionM : k;

  let comparisonExtensionMeters: number | null = null;
  if (
    input.comparisonSpringConstantNPerM !== undefined &&
    input.comparisonSpringConstantNPerM > 0
  ) {
    const k2 = clampValue(input.comparisonSpringConstantNPerM, 1, 1e5);
    comparisonExtensionMeters = appliedForceN / k2;
  }

  return {
    springConstantK: k,
    springConstantNPerM: k,
    naturalLengthM: l0,
    naturalLengthMeters: l0,
    appliedForceN,
    idealLinearExtensionM,
    actualExtensionM,
    extensionMeters: actualExtensionM,
    actualExtensionCm: actualExtensionM * 100,
    totalLengthM,
    stretchedLengthMeters: totalLengthM,
    restoringForceN,
    elasticPotentialEnergyJ,
    elasticLimitExtensionM: maxLinearExt,
    elasticLimitForceN,
    isWithinElasticLimit,
    regime: isWithinElasticLimit ? 'linear_elastic' : 'beyond_elastic_limit',
    effectiveStiffnessRatio,
    stiffnessRatioFOverDeltaL: effectiveStiffnessRatio,
    comparisonExtensionMeters,
  };
}

// ============================================================================
// PHASE 1.2 — SPECIALIZED GRADE 10 SCIENTIFIC MODELS (TOPICS 10.2 & 10.3)
// ============================================================================

/**
 * Specialized Topic 10.2 (spec_10_2_earth_and_sky):
 * General Upper-Meridian Altitude h_max = 90° - |φ - δ|, Diurnal Visibility,
 * Polaris Northern-Hemisphere Approximation, and Lunar Synodic Illumination
 */
export interface EarthAndSkyGeographicPreset {
  id: 'hanoi' | 'hcmc' | 'equator' | 'sydney';
  nameVi: string;
  latitudeDeg: number; // + for Northern Hemisphere, 0 for Equator, - for Southern Hemisphere
  hemisphere: 'northern' | 'equator' | 'southern';
  displayCoord: string; // Unambiguous coordinate string (e.g. "21.0°N (+21.0° Bắc)", "33.9°S (-33.9° Nam)")
  buttonLabel: string; // Unambiguous preset button label
}

export const EARTH_AND_SKY_GEOGRAPHIC_PRESETS: readonly EarthAndSkyGeographicPreset[] = [
  {
    id: 'hanoi',
    nameVi: 'Hà Nội',
    latitudeDeg: 21.0,
    hemisphere: 'northern',
    displayCoord: '21.0°N (+21.0° Bắc)',
    buttonLabel: 'Hà Nội (21.0°N / Bắc)',
  },
  {
    id: 'hcmc',
    nameVi: 'TP.HCM',
    latitudeDeg: 10.8,
    hemisphere: 'northern',
    displayCoord: '10.8°N (+10.8° Bắc)',
    buttonLabel: 'TP.HCM (10.8°N / Bắc)',
  },
  {
    id: 'equator',
    nameVi: 'Xích đạo',
    latitudeDeg: 0.0,
    hemisphere: 'equator',
    displayCoord: '0.0° (Xích đạo)',
    buttonLabel: 'Xích đạo (0°)',
  },
  {
    id: 'sydney',
    nameVi: 'Sydney',
    latitudeDeg: -33.9,
    hemisphere: 'southern',
    displayCoord: '33.9°S (-33.9° Nam)',
    buttonLabel: 'Sydney (33.9°S / Nam)',
  },
] as const;

export function formatGeographicLatitude(latitudeDeg: number): string {
  if (!Number.isFinite(latitudeDeg) || Math.abs(latitudeDeg) < 1e-6) {
    return '0.0° (Xích đạo)';
  }
  if (latitudeDeg > 0) {
    return `${latitudeDeg.toFixed(1)}°N (+${latitudeDeg.toFixed(1)}° Bắc)`;
  }
  return `${Math.abs(latitudeDeg).toFixed(1)}°S (${latitudeDeg.toFixed(1)}° Nam)`;
}

export interface CelestialMeridianInput {
  observerLatitudeDeg: number; // φ in [-90, +90] (+ = North, - = South)
  declinationDeg?: number; // Optional explicit declination δ in [-90, +90]; if omitted, computed from axialTiltDeg & orbitalMonth
  axialTiltDeg?: number; // ε in [0, 45] (default 23.44°)
  orbitalMonth?: number; // 1..12 (3=Vernal Equinox, 6=June Solstice, 9=Autumnal Equinox, 12=December Solstice)
  moonOrbitAngleDeg?: number; // Δλ in [0, 360] (0=New Moon, 180=Full Moon)
}

export interface CelestialMeridianOutput {
  observerLatitudeDeg: number;
  hemisphere: 'northern' | 'equator' | 'southern';
  formattedLatitude: string;
  declinationDeg: number;
  zenithDistanceDeg: number; // z_min = |φ - δ|
  rawUpperMeridianAltitudeDeg: number; // h_raw = 90° - |φ - δ| (can be < 0 if object never rises)
  upperMeridianAltitudeDeg: number; // Clamped visible altitude max(0, min(90, 90° - |φ - δ|))
  noonAltitudeDeg: number; // Alias for upperMeridianAltitudeDeg
  lowerMeridianAltitudeDeg: number; // h_lower = |φ + δ| - 90° (with sign of hemisphere pole)
  isAboveHorizonAtTransit: boolean;
  meridianBearing: 'zenith' | 'south_of_zenith' | 'north_of_zenith';
  diurnalRegime: 'circumpolar' | 'rises_and_sets' | 'never_rises';
  dayLengthHours: number;
  isPolarisVisible: boolean;
  polarisApproxAltitudeDeg: number | null; // Approximation h_Polaris ≈ φ valid for φ >= 0° (assuming δ_Polaris ≈ +90°)
  polarisTrueDeclinationDeg: number; // +89.26° (J2000 / current epoch)
  polarisUpperTransitAltitudeDeg: number | null; // 90° - |φ - 89.26°| when visible
  illuminatedFractionPercent: number; // k = (1 - cos(Δλ)) / 2 * 100%
  moonPhaseVi: string;
  tideRegimeVi: string;
}

export function calculateCelestialMeridianAndSky(
  input: CelestialMeridianInput
): CelestialMeridianOutput {
  const phi = clampValue(
    Number.isFinite(input.observerLatitudeDeg) ? input.observerLatitudeDeg : 21.0,
    -90,
    90
  );
  const hemisphere: CelestialMeridianOutput['hemisphere'] =
    Math.abs(phi) < 1e-6 ? 'equator' : phi > 0 ? 'northern' : 'southern';
  const formattedLatitude = formatGeographicLatitude(phi);

  const tilt = clampValue(
    Number.isFinite(input.axialTiltDeg) ? (input.axialTiltDeg as number) : 23.44,
    0,
    45
  );
  const month = clampValue(
    Number.isFinite(input.orbitalMonth) ? (input.orbitalMonth as number) : 6,
    1,
    12
  );

  const computedSolarDec = tilt * Math.sin(((month - 3) / 12) * 2 * Math.PI);
  const delta =
    input.declinationDeg !== undefined && Number.isFinite(input.declinationDeg)
      ? clampValue(input.declinationDeg, -90, 90)
      : computedSolarDec;

  // General upper-meridian altitude formula: h_max = 90° - |φ - δ|
  const zenithDistanceDeg = Math.abs(phi - delta);
  const rawUpperMeridianAltitudeDeg = 90 - zenithDistanceDeg;
  const upperMeridianAltitudeDeg = clampValue(rawUpperMeridianAltitudeDeg, 0, 90);
  const isAboveHorizonAtTransit = rawUpperMeridianAltitudeDeg >= -1e-6;

  // Lower culmination altitude relative to the visible celestial pole:
  // An object is circumpolar (never sets) if |φ + δ| >= 90° (same hemisphere pole: φ + δ >= 90° in NH or φ + δ <= -90° in SH)
  const lowerMeridianAltitudeDeg = Math.abs(phi + delta) - 90;

  // Meridian bearing at upper transit along the local observer's N-Z-S meridian:
  // Since the zenith is at declination φ, an object with declination δ < φ transits south of zenith,
  // while an object with declination δ > φ transits north of zenith (in both hemispheres).
  let meridianBearing: CelestialMeridianOutput['meridianBearing'] = 'zenith';
  if (Math.abs(phi - delta) > 1e-6) {
    meridianBearing = phi > delta ? 'south_of_zenith' : 'north_of_zenith';
  }

  let diurnalRegime: CelestialMeridianOutput['diurnalRegime'] = 'rises_and_sets';
  if (rawUpperMeridianAltitudeDeg < -1e-6) {
    diurnalRegime = 'never_rises';
  } else if (lowerMeridianAltitudeDeg >= -1e-6) {
    diurnalRegime = 'circumpolar';
  }

  // Daylight duration from spherical astronomy hour angle cos(ω_0) = -tan(φ)*tan(δ)
  // Clamp latitude slightly inside (-89.9999°, +89.9999°) when computing tan(φ) to avoid ±Infinity at the poles
  const safeLatRad = degToRad(clampValue(phi, -89.9999, 89.9999));
  const safeDecRad = degToRad(clampValue(delta, -89.9999, 89.9999));
  const cosH0 = clampValue(-Math.tan(safeLatRad) * Math.tan(safeDecRad), -1, 1);
  const dayLengthHours = (2 * Math.acos(cosH0) * 180) / (Math.PI * 15);

  // Polaris approximation (Northern Hemisphere φ >= 0° only; Polaris true δ ≈ +89.26°)
  const polarisTrueDeclinationDeg = 89.26;
  const isPolarisVisible = phi >= 0;
  const polarisApproxAltitudeDeg = isPolarisVisible ? phi : null;
  const polarisUpperTransitAltitudeDeg = isPolarisVisible
    ? 90 - Math.abs(phi - polarisTrueDeclinationDeg)
    : null;

  // Lunar synodic phase & illuminated fraction k = (1 - cos(Δλ)) / 2 * 100%
  const rawMoonAngle = Number.isFinite(input.moonOrbitAngleDeg)
    ? (input.moonOrbitAngleDeg as number)
    : 180;
  const normMoon = ((rawMoonAngle % 360) + 360) % 360;
  const moonRad = degToRad(normMoon);
  const illuminatedFractionPercent = ((1 - Math.cos(moonRad)) / 2) * 100;

  let moonPhaseVi = 'Trăng khuyết';
  if (normMoon < 15 || normMoon > 345) {
    moonPhaseVi = 'Không trăng (Sóc) — Có thể xảy ra Nhật thực';
  } else if (Math.abs(normMoon - 90) <= 15) {
    moonPhaseVi = 'Trăng bán nguyệt đầu tháng (Thượng huyền)';
  } else if (Math.abs(normMoon - 180) <= 15) {
    moonPhaseVi = 'Trăng tròn (Vọng) — Có thể xảy ra Nguyệt thực';
  } else if (Math.abs(normMoon - 270) <= 15) {
    moonPhaseVi = 'Trăng bán nguyệt cuối tháng (Hạ huyền)';
  }

  const isSyzygy = normMoon <= 20 || normMoon >= 340 || Math.abs(normMoon - 180) <= 20;
  const isQuadrature = Math.abs(normMoon - 90) <= 20 || Math.abs(normMoon - 270) <= 20;
  const tideRegimeVi = isSyzygy
    ? 'Triều cường thiên văn (Mặt Trời - Trái Đất - Mặt Trăng thẳng hàng)'
    : isQuadrature
    ? 'Triều kém thiên văn (Phương Mặt Trăng vuông góc phương Mặt Trời)'
    : 'Thủy triều trung gian';

  return {
    observerLatitudeDeg: phi,
    hemisphere,
    formattedLatitude,
    declinationDeg: delta,
    zenithDistanceDeg,
    rawUpperMeridianAltitudeDeg,
    upperMeridianAltitudeDeg,
    noonAltitudeDeg: upperMeridianAltitudeDeg,
    lowerMeridianAltitudeDeg,
    isAboveHorizonAtTransit,
    meridianBearing,
    diurnalRegime,
    dayLengthHours,
    isPolarisVisible,
    polarisApproxAltitudeDeg,
    polarisTrueDeclinationDeg,
    polarisUpperTransitAltitudeDeg,
    illuminatedFractionPercent,
    moonPhaseVi,
    tideRegimeVi,
  };
}

/**
 * Specialized Topic 10.3 (spec_10_3_physics_environment):
 * IPCC / Myhre et al. (1998) Logarithmic CO₂ Radiative Forcing Relation
 * ΔF = 5.35 * ln(C / C₀) (W/m²)
 */
export interface GreenhouseForcingInput {
  co2ConcentrationPpm: number; // C (ppmv)
  baselineCo2Ppm?: number; // C_0 (ppmv, default 280 ppm pre-industrial reference)
  climateSensitivityLambda?: number; // Illustrative λ_climate (K / (W/m²), default 0.8)
}

export interface GreenhouseForcingOutput {
  isValidInput: boolean;
  co2ConcentrationPpm: number; // Effective sanitized C (ppmv)
  baselineCo2Ppm: number; // Effective sanitized C_0 (ppmv)
  concentrationRatio: number; // C / C_0
  radiativeForcingWm2: number; // ΔF = 5.35 * ln(C / C_0) (W/m²)
  climateSensitivityLambda: number; // K / (W/m²)
  illustrativeEquilibriumTempDeltaC: number; // ΔT_eq ≈ λ * ΔF (°C or K, illustrative only)
  isIllustrativeEquilibriumEstimate: true;
}

export function calculateGreenhouseRadiativeForcing(
  input: GreenhouseForcingInput
): GreenhouseForcingOutput {
  const rawC0 = input.baselineCo2Ppm ?? 280;
  const c0Valid = Number.isFinite(rawC0) && rawC0 > 0;
  const baselineCo2Ppm = c0Valid ? clampValue(rawC0, 1, 1e6) : 280;

  const rawC = input.co2ConcentrationPpm;
  const cValid = Number.isFinite(rawC) && rawC > 0;
  const isValidInput = cValid && c0Valid;

  // If C <= 0 or NaN/non-finite, safely fall back to baselineCo2Ppm so ln(C/C0) = 0 without NaN or -Infinity
  const co2ConcentrationPpm = cValid ? clampValue(rawC, 1, 1e6) : baselineCo2Ppm;
  const concentrationRatio = co2ConcentrationPpm / baselineCo2Ppm;

  // Exact Myhre et al. (1998) / IPCC TAR logarithmic CO2 radiative forcing formula
  const radiativeForcingWm2 = 5.35 * Math.log(concentrationRatio);

  const rawLambda = input.climateSensitivityLambda ?? 0.8;
  const climateSensitivityLambda =
    Number.isFinite(rawLambda) && rawLambda >= 0 ? clampValue(rawLambda, 0, 5) : 0.8;
  const illustrativeEquilibriumTempDeltaC = climateSensitivityLambda * radiativeForcingWm2;

  return {
    isValidInput,
    co2ConcentrationPpm,
    baselineCo2Ppm,
    concentrationRatio,
    radiativeForcingWm2,
    climateSensitivityLambda,
    illustrativeEquilibriumTempDeltaC,
    isIllustrativeEquilibriumEstimate: true,
  };
}

// ============================================================================
// PHASE 2 — GRADE 11 CORE CURRICULUM & SPECIALIZED TOPICS ENGINE
// ============================================================================

export const GRADE11_CONSTANTS = {
  SPEED_OF_LIGHT_C: 299792458, // Exact SI speed of light in vacuum (m/s)
  SPEED_OF_LIGHT_TEXTBOOK: 3e8, // Standard textbook approximation (m/s)
  PLANCK_H: 6.62607015e-34, // Exact SI Planck constant (J·s)
  ELEMENTARY_CHARGE_E: 1.602176634e-19, // Exact SI elementary charge (C)
  GRAVITATIONAL_G: 6.67430e-11, // CODATA Newtonian gravitational constant (N·m²/kg²)
  EPSILON_0: 8.8541878128e-12, // Vacuum permittivity (F/m)
  SOUND_REFERENCE_INTENSITY_I0: 1e-12, // Reference sound intensity threshold I_0 (W/m²)
};

/**
 * Experiment #27 (exp_planned_g11_harmonic_oscillations):
 * Simple Harmonic Motion (SHM) of a Mass-Spring System and Simple Pendulum
 *
 * Models:
 * 1) Mass-spring oscillator: ω_0 = sqrt(k / m), T_0 = 2π*sqrt(m / k)
 * 2) Simple pendulum (small-angle approximation): ω_0 = sqrt(g / L), T_0 = 2π*sqrt(L / g)
 * 3) Undamped kinematics (γ = 0):
 *    x(t) = A * cos(ω_0*t + φ)
 *    v(t) = -A * ω_0 * sin(ω_0*t + φ)
 *    a(t) = -A * ω_0² * cos(ω_0*t + φ) = -ω_0² * x(t)
 * 4) Underdamped oscillation (γ = b / (2m), ω_d = sqrt(ω_0² - γ²)):
 *    x(t) = A * exp(-γ*t) * cos(ω_d*t + φ)
 *    v(t) = dx/dt = -A * exp(-γ*t) * [γ * cos(ω_d*t + φ) + ω_d * sin(ω_d*t + φ)]
 *    a(t) = dv/dt = (-k_eff * x(t) - b * v(t)) / m
 * 5) Mechanical energy transformation:
 *    E_p(t) = 0.5 * k_eff * x(t)²
 *    E_k(t) = 0.5 * m * v(t)²
 *    E_total(t) = E_p(t) + E_k(t) (conserved = 0.5 * k_eff * A² when undamped; monotonically decreasing when damped)
 */
export interface HarmonicOscillationInput {
  oscillatorType: 'spring' | 'pendulum';
  massKg: number; // m (kg, > 0)
  springConstantNPerM?: number; // k (N/m, > 0, used when oscillatorType === 'spring')
  pendulumLengthMeters?: number; // L (m, > 0, used when oscillatorType === 'pendulum')
  gravityMps2?: number; // g (m/s², > 0, default 9.8)
  amplitudeMeters: number; // A (m, >= 0)
  initialPhaseRad: number; // φ (rad)
  timeSeconds: number; // t (s, >= 0)
  enableDamping?: boolean; // Optional lightly damped comparison mode
  dampingCoeffNsPerM?: number; // b (N·s/m, >= 0)
}

export interface HarmonicOscillationOutput {
  oscillatorType: 'spring' | 'pendulum';
  massKg: number;
  effectiveStiffnessNPerM: number; // k for spring, m*g/L for pendulum
  pendulumLengthMeters: number;
  gravityMps2: number;
  amplitudeMeters: number;
  amplitudeCm: number;
  initialPhaseRad: number;
  timeSeconds: number;
  angularFrequencyRadPerSec: number; // Natural undamped angular frequency ω_0 (rad/s)
  dampedAngularFrequencyRadPerSec: number; // Damped angular frequency ω_d = sqrt(ω_0² - γ²) (rad/s)
  dampingRateGammaPerSec: number; // Damping coefficient γ = b / (2m) (1/s)
  periodSeconds: number; // Natural period T_0 = 2π/ω_0 (s)
  dampedPeriodSeconds: number; // Quasi-period T_d = 2π/ω_d (s)
  frequencyHz: number; // f_0 = 1/T_0 (Hz)
  energyFrequencyHz: number; // f_energy = 2*f_0 (Hz)
  phaseAtTimeRad: number; // Φ(t) = ω_active*t + φ (rad)
  displacementMeters: number; // x(t) (m)
  displacementCm: number; // x(t) (cm)
  velocityMps: number; // v(t) = dx/dt (m/s)
  accelerationMps2: number; // a(t) = dv/dt (m/s²)
  restoringForceN: number; // F_kv = -k_eff * x(t) (N)
  maxSpeedMps: number; // v_max = ω_0 * A (m/s)
  maxAccelerationMps2: number; // a_max = ω_0² * A (m/s²)
  maxRestoringForceN: number; // F_max = k_eff * A (N)
  potentialEnergyJ: number; // E_p(t) (J)
  kineticEnergyJ: number; // E_k(t) (J)
  totalMechanicalEnergyJ: number; // E_total(t) (J)
  initialMechanicalEnergyJ: number; // E_total(0) (J)
  dissipatedEnergyJ: number; // E_total(0) - E_total(t) >= 0 (J)
  pendulumAngularAmplitudeDeg: number | null; // α_0 (deg) for pendulum
  isSmallAngleApproximationValid: boolean; // true if spring or α_0 <= 10°
  enableDamping: boolean;
  dampedAmplitudeMeters: number; // A(t) = A * exp(-γ*t)
}

export function calculateHarmonicOscillation(
  input: HarmonicOscillationInput
): HarmonicOscillationOutput {
  const oscillatorType = input.oscillatorType === 'pendulum' ? 'pendulum' : 'spring';
  const m = clampValue(input.massKg, 0.01, 1000);
  const kSpring = clampValue(input.springConstantNPerM ?? 50, 0.5, 1e5);
  const L = clampValue(input.pendulumLengthMeters ?? 1.0, 0.05, 50);
  const g = clampValue(input.gravityMps2 ?? PHYSICS_CONSTANTS.G_DEFAULT, 0.1, 100);
  const A = clampValue(input.amplitudeMeters, 0, 10);
  const phi = Number.isFinite(input.initialPhaseRad) ? input.initialPhaseRad : 0;
  const t = clampValue(input.timeSeconds, 0, 1e5);
  const enableDamping = Boolean(input.enableDamping);
  const b = enableDamping ? clampValue(input.dampingCoeffNsPerM ?? 0.15, 0, 100) : 0;

  const omega0 =
    oscillatorType === 'spring' ? Math.sqrt(kSpring / m) : Math.sqrt(g / L);
  const effectiveStiffnessNPerM =
    oscillatorType === 'spring' ? kSpring : (m * g) / L;

  const periodSeconds = (2 * Math.PI) / omega0;
  const frequencyHz = 1 / periodSeconds;
  const energyFrequencyHz = 2 * frequencyHz;

  const gamma = enableDamping ? b / (2 * m) : 0;
  const dampedFactor = enableDamping ? Math.exp(-gamma * t) : 1;
  const dampedAmplitudeMeters = A * dampedFactor;
  const omegaD = enableDamping
    ? Math.sqrt(Math.max(1e-6, omega0 * omega0 - gamma * gamma))
    : omega0;
  const dampedPeriodSeconds = (2 * Math.PI) / omegaD;

  const activeOmega = enableDamping ? omegaD : omega0;
  const phaseAtTimeRad = activeOmega * t + phi;

  const displacementMeters = dampedAmplitudeMeters * Math.cos(phaseAtTimeRad);
  const velocityMps = enableDamping
    ? -dampedAmplitudeMeters *
      (gamma * Math.cos(phaseAtTimeRad) + activeOmega * Math.sin(phaseAtTimeRad))
    : -A * omega0 * Math.sin(phaseAtTimeRad);

  const accelerationMps2 = enableDamping
    ? (-effectiveStiffnessNPerM * displacementMeters - b * velocityMps) / m
    : -omega0 * omega0 * displacementMeters;

  const restoringForceN = -effectiveStiffnessNPerM * displacementMeters;
  const maxSpeedMps = omega0 * A;
  const maxAccelerationMps2 = omega0 * omega0 * A;
  const maxRestoringForceN = effectiveStiffnessNPerM * A;

  const potentialEnergyJ = 0.5 * effectiveStiffnessNPerM * displacementMeters * displacementMeters;
  const kineticEnergyJ = 0.5 * m * velocityMps * velocityMps;

  // At t = 0: x(0) = A*cos(φ); v(0) = -A*(γ*cos(φ) + ω_d*sin(φ)) when damped, or -A*ω_0*sin(φ) when undamped.
  // Since dE/dt = -b * v(t)^2 <= 0 along any solution of m*x'' + b*x' + k_eff*x = 0, E(t) <= E(0) for all t >= 0.
  const x0 = A * Math.cos(phi);
  const v0 = enableDamping
    ? -A * (gamma * Math.cos(phi) + activeOmega * Math.sin(phi))
    : -A * omega0 * Math.sin(phi);
  const initialMechanicalEnergyJ = enableDamping
    ? 0.5 * effectiveStiffnessNPerM * x0 * x0 + 0.5 * m * v0 * v0
    : 0.5 * effectiveStiffnessNPerM * A * A;

  // In undamped SHM, E_p + E_k = 0.5 * k_eff * A² identically; preserve exact analytical identity
  const totalMechanicalEnergyJ = enableDamping
    ? potentialEnergyJ + kineticEnergyJ
    : initialMechanicalEnergyJ;
  const dissipatedEnergyJ = Math.max(0, initialMechanicalEnergyJ - totalMechanicalEnergyJ);

  let pendulumAngularAmplitudeDeg: number | null = null;
  let isSmallAngleApproximationValid = true;
  if (oscillatorType === 'pendulum') {
    const alphaRad = A / L;
    pendulumAngularAmplitudeDeg = radToDeg(alphaRad);
    isSmallAngleApproximationValid = pendulumAngularAmplitudeDeg <= 10.0 + 1e-6;
  }

  return {
    oscillatorType,
    massKg: m,
    effectiveStiffnessNPerM,
    pendulumLengthMeters: L,
    gravityMps2: g,
    amplitudeMeters: A,
    amplitudeCm: A * 100,
    initialPhaseRad: phi,
    timeSeconds: t,
    angularFrequencyRadPerSec: omega0,
    dampedAngularFrequencyRadPerSec: omegaD,
    dampingRateGammaPerSec: gamma,
    periodSeconds,
    dampedPeriodSeconds,
    frequencyHz,
    energyFrequencyHz,
    phaseAtTimeRad,
    displacementMeters,
    displacementCm: displacementMeters * 100,
    velocityMps,
    accelerationMps2,
    restoringForceN,
    maxSpeedMps,
    maxAccelerationMps2,
    maxRestoringForceN,
    potentialEnergyJ,
    kineticEnergyJ,
    totalMechanicalEnergyJ,
    initialMechanicalEnergyJ,
    dissipatedEnergyJ,
    pendulumAngularAmplitudeDeg,
    isSmallAngleApproximationValid,
    enableDamping,
    dampedAmplitudeMeters,
  };
}

/**
 * Experiment #28 (exp_planned_g11_sound_waves):
 * Sound Waves, Speed of Sound, Sound Intensity Level (dB), and Standing-Wave Acoustic Resonance
 *
 * Models:
 * 1) Longitudinal sound wave in medium:
 *    - Air at temperature T_C (°C): v = 331 + 0.6 * T_C (m/s)
 *    - Water (25°C): v = 1480 m/s
 *    - Steel: v = 5960 m/s
 *    - Vacuum: v = 0 m/s (cannot propagate mechanical waves)
 * 2) Wave kinematics: λ = v / f, T = 1 / f, ω = 2πf, k = 2π/λ, y(x,t) = A*cos(k*x - ω*t + φ)
 * 3) Sound intensity level in decibels:
 *    L_dB = 10 * log10(I / I_0), where I_0 = 10⁻¹² W/m²
 * 4) Standing-wave resonance in length L:
 *    - 'string_both_fixed' or 'pipe_open_open':
 *        f_n = n * v / (2L), λ_n = 2L / n  (n = 1, 2, 3, ...)
 *    - 'pipe_open_closed' (closed at x = 0, open at x = L):
 *        f_n = (2n - 1) * v / (4L), λ_n = 4L / (2n - 1)  (n = 1, 2, 3, ..., harmonic number m = 2n - 1)
 */
export type AcousticMediumId = 'air' | 'water' | 'steel' | 'vacuum';
export type AcousticBoundaryCondition =
  | 'string_both_fixed'
  | 'pipe_open_open'
  | 'pipe_open_closed';

export interface SoundWaveResonanceInput {
  medium: AcousticMediumId;
  airTemperatureC?: number; // T_C (°C, default 20°C -> v = 343 m/s)
  customWaveSpeedMps?: number; // Optional override for wave speed (m/s)
  frequencyHz: number; // f (Hz, > 0)
  amplitudeMm?: number; // A (mm, >= 0)
  soundIntensityWm2?: number; // I (W/m², > 0). If provided, computes L_dB = 10*log10(I / I_0)
  soundIntensityLevelDb?: number; // L_dB (dB, >= 0). Used if soundIntensityWm2 is omitted
  initialPhaseRad?: number; // φ (rad)
  positionMeters?: number; // x (m)
  timeSeconds?: number; // t (s)
  resonatorLengthMeters?: number; // L (m, > 0, default 0.85 m)
  boundaryCondition?: AcousticBoundaryCondition;
  modeIndexN?: number; // n = 1, 2, 3, ... (1 = fundamental mode)
}

export interface SoundWaveResonanceOutput {
  medium: AcousticMediumId;
  mediumNameVi: string;
  canPropagate: boolean;
  airTemperatureC: number;
  waveSpeedMps: number; // v (m/s)
  frequencyHz: number; // f (Hz)
  periodSeconds: number; // T = 1/f (s)
  periodMs: number; // T (ms)
  wavelengthMeters: number; // λ = v/f (m)
  angularFrequencyRadPerSec: number; // ω = 2πf (rad/s)
  waveNumberRadPerMeter: number; // k = 2π/λ (rad/m)
  amplitudeMm: number;
  displacementAtPointMm: number; // y(x,t) = A*cos(kx - ωt + φ) (mm)
  referenceIntensityWm2: number; // I_0 = 10⁻¹² W/m²
  soundIntensityWm2: number; // I (W/m²)
  soundIntensityLevelDb: number; // L = 10 * log10(I / I_0) (dB)
  resonatorLengthMeters: number; // L (m)
  boundaryCondition: AcousticBoundaryCondition;
  modeIndexN: number; // n = 1, 2, 3, ...
  harmonicMultipleM: number; // n for both-fixed/open-open; (2n - 1) for open-closed
  fundamentalFrequencyHz: number; // f_1 (Hz)
  resonantFrequencyHz: number; // f_n (Hz)
  resonantWavelengthMeters: number; // λ_n (m)
  nodeCount: number;
  antinodeCount: number;
  nodePositionsMeters: number[];
  antinodePositionsMeters: number[];
  isSourceAtResonance: boolean; // |f - f_n| / f_n <= 0.03
  firstFiveResonantFrequenciesHz: { modeN: number; harmonicM: number; freqHz: number; wavelengthM: number }[];
}

export function calculateSoundWaveAndResonance(
  input: SoundWaveResonanceInput
): SoundWaveResonanceOutput {
  const medium: AcousticMediumId = input.medium ?? 'air';
  const airTemperatureC = clampValue(input.airTemperatureC ?? 20, -50, 100);
  const f = clampValue(input.frequencyHz, 1, 1e5);
  const A = clampValue(input.amplitudeMm ?? 5, 0, 50);
  const phi = Number.isFinite(input.initialPhaseRad) ? (input.initialPhaseRad as number) : 0;
  const x = clampValue(input.positionMeters ?? 0, 0, 100);
  const t = clampValue(input.timeSeconds ?? 0, 0, 1e4);
  const L = clampValue(input.resonatorLengthMeters ?? 0.85, 0.1, 20);
  const boundaryCondition: AcousticBoundaryCondition =
    input.boundaryCondition ?? 'pipe_open_closed';
  const modeIndexN = Math.round(clampValue(input.modeIndexN ?? 1, 1, 12));

  let waveSpeedMps = 331 + 0.6 * airTemperatureC;
  let mediumNameVi = `Không khí (${airTemperatureC.toFixed(0)}°C)`;
  let canPropagate = true;

  if (medium === 'water') {
    waveSpeedMps = 1480;
    mediumNameVi = 'Nước nguyên chất (25°C)';
  } else if (medium === 'steel') {
    waveSpeedMps = 5960;
    mediumNameVi = 'Thép (Chất rắn đàn hồi)';
  } else if (medium === 'vacuum') {
    waveSpeedMps = 0;
    mediumNameVi = 'Chân không (Không truyền âm)';
    canPropagate = false;
  }

  if (
    canPropagate &&
    input.customWaveSpeedMps !== undefined &&
    Number.isFinite(input.customWaveSpeedMps) &&
    input.customWaveSpeedMps > 0
  ) {
    waveSpeedMps = clampValue(input.customWaveSpeedMps, 10, 20000);
  }

  const periodSeconds = 1 / f;
  const periodMs = periodSeconds * 1000;
  const angularFrequencyRadPerSec = 2 * Math.PI * f;
  const wavelengthMeters = canPropagate ? waveSpeedMps / f : 0;
  const waveNumberRadPerMeter =
    canPropagate && wavelengthMeters > 0 ? (2 * Math.PI) / wavelengthMeters : 0;

  const displacementAtPointMm = canPropagate
    ? A * Math.cos(waveNumberRadPerMeter * x - angularFrequencyRadPerSec * t + phi)
    : 0;

  // Sound Intensity I (W/m²) and Sound Intensity Level L_dB = 10 * log10(I / I_0)
  const I0 = GRADE11_CONSTANTS.SOUND_REFERENCE_INTENSITY_I0;
  let soundIntensityWm2 = 0;
  let soundIntensityLevelDb = 0;
  if (canPropagate) {
    if (
      input.soundIntensityWm2 !== undefined &&
      Number.isFinite(input.soundIntensityWm2) &&
      input.soundIntensityWm2 > 0
    ) {
      soundIntensityWm2 = clampValue(input.soundIntensityWm2, I0, 1e4);
      soundIntensityLevelDb = 10 * Math.log10(soundIntensityWm2 / I0);
    } else if (
      input.soundIntensityLevelDb !== undefined &&
      Number.isFinite(input.soundIntensityLevelDb)
    ) {
      soundIntensityLevelDb = clampValue(input.soundIntensityLevelDb, 0, 160);
      soundIntensityWm2 = I0 * Math.pow(10, soundIntensityLevelDb / 10);
    } else if (A > 0) {
      // Scale intensity quadratically with displacement amplitude (reference: A = 6 mm -> 60 dB = 10⁻⁶ W/m²)
      soundIntensityWm2 = clampValue(1e-6 * Math.pow(A / 6, 2), I0, 1e4);
      soundIntensityLevelDb = 10 * Math.log10(soundIntensityWm2 / I0);
    }
  }

  // Standing-wave resonance calculations
  const isOpenClosed = boundaryCondition === 'pipe_open_closed';
  const harmonicMultipleM = isOpenClosed ? 2 * modeIndexN - 1 : modeIndexN;
  const fundamentalFrequencyHz = canPropagate
    ? isOpenClosed
      ? waveSpeedMps / (4 * L)
      : waveSpeedMps / (2 * L)
    : 0;
  const resonantFrequencyHz = harmonicMultipleM * fundamentalFrequencyHz;
  const resonantWavelengthMeters = isOpenClosed
    ? (4 * L) / harmonicMultipleM
    : (2 * L) / harmonicMultipleM;

  const nodePositionsMeters: number[] = [];
  const antinodePositionsMeters: number[] = [];

  if (canPropagate) {
    if (boundaryCondition === 'string_both_fixed') {
      // Nodes at x = k * (L / n) for k = 0..n (n + 1 nodes); Antinodes at (k + 0.5) * (L / n) for k = 0..n-1 (n antinodes)
      for (let k = 0; k <= modeIndexN; k++) {
        nodePositionsMeters.push((k * L) / modeIndexN);
      }
      for (let k = 0; k < modeIndexN; k++) {
        antinodePositionsMeters.push(((k + 0.5) * L) / modeIndexN);
      }
    } else if (boundaryCondition === 'pipe_open_open') {
      // Displacement antinodes at open ends x = k * (L / n) for k = 0..n (n + 1 antinodes); Nodes at (k + 0.5) * (L / n) (n nodes)
      for (let k = 0; k <= modeIndexN; k++) {
        antinodePositionsMeters.push((k * L) / modeIndexN);
      }
      for (let k = 0; k < modeIndexN; k++) {
        nodePositionsMeters.push(((k + 0.5) * L) / modeIndexN);
      }
    } else {
      // pipe_open_closed: Closed at x = 0 (Node), Open at x = L (Antinode)
      // Quarter-wavelength step Δx = λ_n / 4 = L / (2n - 1)
      // Nodes at even multiples of Δx: 0, 2Δx, 4Δx, ... (modeIndexN nodes)
      // Antinodes at odd multiples of Δx: Δx, 3Δx, ..., (2n-1)Δx = L (modeIndexN antinodes)
      const quarterLambda = L / harmonicMultipleM;
      for (let k = 0; k < modeIndexN; k++) {
        nodePositionsMeters.push(2 * k * quarterLambda);
        antinodePositionsMeters.push((2 * k + 1) * quarterLambda);
      }
    }
  }

  const isSourceAtResonance =
    canPropagate &&
    resonantFrequencyHz > 0 &&
    Math.abs(f - resonantFrequencyHz) / resonantFrequencyHz <= 0.03;

  const firstFiveResonantFrequenciesHz = [1, 2, 3, 4, 5].map(n => {
    const mHarm = isOpenClosed ? 2 * n - 1 : n;
    const freqHz = mHarm * fundamentalFrequencyHz;
    const wavelengthM = isOpenClosed ? (4 * L) / mHarm : (2 * L) / mHarm;
    return { modeN: n, harmonicM: mHarm, freqHz, wavelengthM };
  });

  return {
    medium,
    mediumNameVi,
    canPropagate,
    airTemperatureC,
    waveSpeedMps,
    frequencyHz: f,
    periodSeconds,
    periodMs,
    wavelengthMeters,
    angularFrequencyRadPerSec,
    waveNumberRadPerMeter,
    amplitudeMm: A,
    displacementAtPointMm,
    referenceIntensityWm2: I0,
    soundIntensityWm2,
    soundIntensityLevelDb,
    resonatorLengthMeters: L,
    boundaryCondition,
    modeIndexN,
    harmonicMultipleM,
    fundamentalFrequencyHz,
    resonantFrequencyHz,
    resonantWavelengthMeters,
    nodeCount: nodePositionsMeters.length,
    antinodeCount: antinodePositionsMeters.length,
    nodePositionsMeters,
    antinodePositionsMeters,
    isSourceAtResonance,
    firstFiveResonantFrequenciesHz,
  };
}

/**
 * Experiment #29 (exp_planned_g11_em_waves_spectrum):
 * Electromagnetic Waves, EM Spectrum Classification, Photon Energy, and Young Double-Slit Fringe Spacing
 *
 * Models:
 * 1) Transverse EM plane wave in vacuum: E ⊥ B ⊥ k, in phase: E_0 = c * B_0
 * 2) Dispersion relation in vacuum: c = f * λ_0 (c = 2.99792458×10⁸ m/s);
 *    In a dielectric medium of refractive index n >= 1: v = c / n, λ_n = λ_0 / n, while f and E = hf are invariant.
 * 3) Photon energy: E = h * f = h * c / λ_0 (h = 6.62607015×10⁻³⁴ J·s), in J and eV
 * 4) 7 Ordered EM spectrum regions (classified by vacuum wavelength λ_0 under the application's documented convention):
 *    radio (λ_0 > 0.1 m) -> microwave (1 mm < λ_0 <= 0.1 m) -> infrared (760 nm < λ_0 <= 1 mm)
 *    -> visible (380–760 nm) -> ultraviolet (10 nm <= λ_0 < 380 nm)
 *    -> xray (0.01 nm <= λ_0 < 10 nm) -> gamma (λ_0 < 0.01 nm)
 * 5) Additional Wave-Optics Extension: Young double-slit fringe spacing i = λ_0 * D / a
 */
export type EMSpectrumBandId =
  | 'radio'
  | 'microwave'
  | 'infrared'
  | 'visible'
  | 'ultraviolet'
  | 'xray'
  | 'gamma';

export interface EMWaveAndPhotonInput {
  frequencyHz?: number; // f (Hz, > 0). If omitted, computed from wavelengthMeters
  wavelengthMeters?: number; // λ_0 in vacuum (m, > 0). Takes precedence if frequencyHz is omitted
  refractiveIndexN?: number; // n (>= 1.0, default 1.0 for vacuum)
  polarizationPlane?: 'linear_y' | 'linear_z'; // Linear polarization orientation of E field (default 'linear_y')
  electricFieldAmplitudeVPerM?: number; // E_0 (V/m, >= 0, default 300 V/m)
  useExactSpeedOfLight?: boolean; // default true (299,792,458 m/s); if false uses 3.0e8 m/s
  slitSeparationMm?: number; // a (mm, > 0, default 1.0 mm for Young double-slit extension)
  screenDistanceMeters?: number; // D (m, > 0, default 2.0 m for Young double-slit extension)
  positionMeters?: number; // x (m)
  timeSeconds?: number; // t (s)
}

export interface EMWaveAndPhotonOutput {
  isInputValid: boolean; // false if caller supplied non-positive/NaN frequency or wavelength (safely falls back to 550 nm)
  speedOfLightMps: number; // c in vacuum (m/s)
  speedOfLightVacuumMps: number; // c in vacuum (m/s)
  refractiveIndexN: number; // n (>= 1.0)
  phaseVelocityInMediumMps: number; // v = c / n (m/s)
  frequencyHz: number; // f (Hz)
  wavelengthMeters: number; // Vacuum wavelength λ_0 = c / f (m)
  vacuumWavelengthMeters: number; // λ_0 = c / f (m)
  wavelengthNm: number; // Vacuum wavelength λ_0 (nm)
  mediumWavelengthMeters: number; // λ_n = λ_0 / n = v / f (m)
  mediumWavelengthNm: number; // λ_n (nm)
  periodSeconds: number; // T = 1/f (s)
  angularFrequencyRadPerSec: number; // ω = 2πf (rad/s)
  waveNumberRadPerMeter: number; // Vacuum wavenumber k_0 = 2π/λ_0 (rad/m)
  mediumWaveNumberRadPerMeter: number; // Medium wavenumber k_n = 2π/λ_n = n * k_0 (rad/m)
  electricFieldAmplitudeVPerM: number; // E_0 (V/m)
  magneticFieldAmplitudeTesla: number; // Vacuum magnetic amplitude B_0 = E_0 / c (T)
  mediumMagneticFieldAmplitudeTesla: number; // Non-magnetic dielectric medium amplitude B_n = E_0 / v = n * E_0 / c (T)
  vacuumFieldRatioEOverB: number; // E_0 / B_0 = c (m/s)
  instantaneousElectricFieldVPerM: number; // E_y(x,t)
  instantaneousMagneticFieldTesla: number; // B_z(x,t) in vacuum
  isTransverseOrthogonalInPhase: true;
  polarizationState: 'linear_Ey_vertical_Bz_horizontal' | 'linear_Ez_horizontal_By_vertical';
  photonEnergyJoules: number; // E = h * f (J)
  photonEnergyEv: number; // E / e (eV)
  bandId: EMSpectrumBandId;
  bandOrderIndex: number; // 1 (Radio) .. 7 (Gamma)
  bandNameVi: string;
  bandNameEn: string;
  bandApplicationsVi: string;
  isVisibleLight: boolean;
  visibleColorHex: string;
  visibleColorNameVi: string;
  youngFringeSpacingMm: number; // Additional optics extension: i = λ_0 * D / a (mm)
  brightFringePositionsMm: number[]; // k * i for k = -3..+3 (mm)
  darkFringePositionsMm: number[]; // (k + 0.5) * i for k = -3..+2 (mm)
}

export function classifyEMSpectrumBand(wavelengthMeters: number): {
  bandId: EMSpectrumBandId;
  bandOrderIndex: number;
  bandNameVi: string;
  bandNameEn: string;
  bandApplicationsVi: string;
} {
  // Application's documented vacuum-wavelength boundary conventions (aligned with GDPT 2018 Grade 11 curriculum;
  // note that adjacent region boundaries in physics/engineering literature are conventional and can overlap):
  // Radio: λ > 0.1 m (f < 3 GHz)
  // Microwave: 1 mm < λ <= 0.1 m (3 GHz <= f < 300 GHz)
  // Infrared: 760 nm < λ <= 1 mm
  // Visible light: 380 nm <= λ <= 760 nm
  // Ultraviolet: 10 nm <= λ < 380 nm
  // X-rays: 0.01 nm (1e-11 m) <= λ < 10 nm (1e-8 m)
  // Gamma rays: λ < 0.01 nm (1e-11 m)
  if (wavelengthMeters > 0.1) {
    return {
      bandId: 'radio',
      bandOrderIndex: 1,
      bandNameVi: 'Sóng vô tuyến (Radio)',
      bandNameEn: 'Radio Waves',
      bandApplicationsVi: 'Phát thanh AM/FM, truyền hình mặt đất, liên lạc hàng hải & thiên văn vô tuyến.',
    };
  }
  if (wavelengthMeters > 1e-3) {
    return {
      bandId: 'microwave',
      bandOrderIndex: 2,
      bandNameVi: 'Sóng vi ba (Microwave)',
      bandNameEn: 'Microwaves',
      bandApplicationsVi: 'Radar hàng không, thông tin vệ tinh, mạng di động 4G/5G, Wi-Fi và lò vi sóng.',
    };
  }
  if (wavelengthMeters > 760e-9) {
    return {
      bandId: 'infrared',
      bandOrderIndex: 3,
      bandNameVi: 'Tia hồng ngoại (Infrared)',
      bandNameEn: 'Infrared (IR)',
      bandApplicationsVi: 'Điều khiển từ xa, camera ảnh nhiệt ban đêm, cáp quang viễn thông và sưởi ấm.',
    };
  }
  if (wavelengthMeters >= 380e-9) {
    return {
      bandId: 'visible',
      bandOrderIndex: 4,
      bandNameVi: 'Ánh sáng nhìn thấy (Khả kiến)',
      bandNameEn: 'Visible Light',
      bandApplicationsVi: 'Thị giác con người, quang hợp, chiếu sáng, quang học, máy ảnh và giao thoa khe Young.',
    };
  }
  if (wavelengthMeters >= 10e-9) {
    return {
      bandId: 'ultraviolet',
      bandOrderIndex: 5,
      bandNameVi: 'Tia tử ngoại (Ultraviolet)',
      bandNameEn: 'Ultraviolet (UV)',
      bandApplicationsVi: 'Khử trùng nước/dụng cụ y tế, tổng hợp vitamin D, phát hiện vết nứt kim loại và quang khắc bán dẫn.',
    };
  }
  if (wavelengthMeters >= 1e-11) {
    return {
      bandId: 'xray',
      bandOrderIndex: 6,
      bandNameVi: 'Tia X (Tia Rơn-ghen)',
      bandNameEn: 'X-Rays',
      bandApplicationsVi: 'Chụp X-quang và CT chẩn đoán y học, kiểm tra hành lý sân bay, nghiên cứu cấu trúc tinh thể.',
    };
  }
  return {
    bandId: 'gamma',
    bandOrderIndex: 7,
    bandNameVi: 'Tia Gamma (γ)',
    bandNameEn: 'Gamma Rays',
    bandApplicationsVi: 'Xạ trị tiêu diệt tế bào ung thư (Dao Gamma), vật lý hạt nhân và thiên văn năng lượng cao.',
  };
}

export function calculateElectromagneticWaveAndPhoton(
  input: EMWaveAndPhotonInput
): EMWaveAndPhotonOutput {
  const c =
    input.useExactSpeedOfLight === false
      ? GRADE11_CONSTANTS.SPEED_OF_LIGHT_TEXTBOOK
      : GRADE11_CONSTANTS.SPEED_OF_LIGHT_C;

  const refractiveIndexN =
    input.refractiveIndexN !== undefined &&
    Number.isFinite(input.refractiveIndexN) &&
    input.refractiveIndexN >= 1.0
      ? clampValue(input.refractiveIndexN, 1.0, 10.0)
      : 1.0;

  const hasValidFreq =
    input.frequencyHz !== undefined &&
    Number.isFinite(input.frequencyHz) &&
    input.frequencyHz > 0;
  const hasValidWavelength =
    input.wavelengthMeters !== undefined &&
    Number.isFinite(input.wavelengthMeters) &&
    input.wavelengthMeters > 0;
  const hasExplicitInvalidInput =
    (input.frequencyHz !== undefined && !hasValidFreq) ||
    (input.wavelengthMeters !== undefined && !hasValidWavelength);
  const isInputValid = !hasExplicitInvalidInput;

  let frequencyHz: number;
  let wavelengthMeters: number;

  if (hasValidFreq) {
    frequencyHz = clampValue(input.frequencyHz as number, 1, 1e24);
    wavelengthMeters = c / frequencyHz;
  } else if (hasValidWavelength) {
    wavelengthMeters = clampValue(input.wavelengthMeters as number, 1e-16, 1e8);
    frequencyHz = c / wavelengthMeters;
  } else {
    // Safe fallback: green laser 550 nm in vacuum
    wavelengthMeters = 550e-9;
    frequencyHz = c / wavelengthMeters;
  }

  const phaseVelocityInMediumMps = c / refractiveIndexN;
  const wavelengthNm = wavelengthMeters * 1e9;
  const mediumWavelengthMeters = wavelengthMeters / refractiveIndexN;
  const mediumWavelengthNm = mediumWavelengthMeters * 1e9;
  const periodSeconds = 1 / frequencyHz;
  const angularFrequencyRadPerSec = 2 * Math.PI * frequencyHz;
  const waveNumberRadPerMeter = (2 * Math.PI) / wavelengthMeters;
  const mediumWaveNumberRadPerMeter = waveNumberRadPerMeter * refractiveIndexN;

  const E0 = clampValue(input.electricFieldAmplitudeVPerM ?? 300, 0, 1e9);
  const B0 = E0 / c;
  const mediumB0 = E0 / phaseVelocityInMediumMps;

  const x = Number.isFinite(input.positionMeters) ? (input.positionMeters as number) : 0;
  const t = Number.isFinite(input.timeSeconds) ? (input.timeSeconds as number) : 0;
  const phase = waveNumberRadPerMeter * x - angularFrequencyRadPerSec * t;
  const instantaneousElectricFieldVPerM = E0 * Math.cos(phase);
  const instantaneousMagneticFieldTesla = B0 * Math.cos(phase);

  const photonEnergyJoules = GRADE11_CONSTANTS.PLANCK_H * frequencyHz;
  const photonEnergyEv = photonEnergyJoules / GRADE11_CONSTANTS.ELEMENTARY_CHARGE_E;

  const bandInfo = classifyEMSpectrumBand(wavelengthMeters);
  const isVisibleLight = bandInfo.bandId === 'visible';

  let visibleColorHex = '#38bdf8';
  let visibleColorNameVi = 'Ngoài vùng khả kiến';
  if (isVisibleLight) {
    if (wavelengthNm < 430) {
      visibleColorHex = '#8b5cf6';
      visibleColorNameVi = 'Tím (380–430 nm)';
    } else if (wavelengthNm < 490) {
      visibleColorHex = '#3b82f6';
      visibleColorNameVi = 'Lam (430–490 nm)';
    } else if (wavelengthNm < 565) {
      visibleColorHex = '#22c55e';
      visibleColorNameVi = 'Lục (490–565 nm)';
    } else if (wavelengthNm < 590) {
      visibleColorHex = '#eab308';
      visibleColorNameVi = 'Vàng (565–590 nm)';
    } else if (wavelengthNm < 625) {
      visibleColorHex = '#f97316';
      visibleColorNameVi = 'Cam (590–625 nm)';
    } else {
      visibleColorHex = '#ef4444';
      visibleColorNameVi = 'Đỏ (625–760 nm)';
    }
  }

  // Additional Wave-Optics Extension: Young double-slit fringe spacing i = λ_0 * D / a
  const aMm = clampValue(input.slitSeparationMm ?? 1.0, 0.05, 20);
  const DMeters = clampValue(input.screenDistanceMeters ?? 2.0, 0.1, 20);
  const youngFringeSpacingMm = (wavelengthMeters * DMeters * 1e6) / aMm;
  const brightFringePositionsMm = [-3, -2, -1, 0, 1, 2, 3].map(k => k * youngFringeSpacingMm);
  const darkFringePositionsMm = [-3, -2, -1, 0, 1, 2].map(k => (k + 0.5) * youngFringeSpacingMm);

  const polarizationState =
    input.polarizationPlane === 'linear_z'
      ? 'linear_Ez_horizontal_By_vertical'
      : 'linear_Ey_vertical_Bz_horizontal';

  return {
    isInputValid,
    speedOfLightMps: c,
    speedOfLightVacuumMps: c,
    refractiveIndexN,
    phaseVelocityInMediumMps,
    frequencyHz,
    wavelengthMeters,
    vacuumWavelengthMeters: wavelengthMeters,
    wavelengthNm,
    mediumWavelengthMeters,
    mediumWavelengthNm,
    periodSeconds,
    angularFrequencyRadPerSec,
    waveNumberRadPerMeter,
    mediumWaveNumberRadPerMeter,
    electricFieldAmplitudeVPerM: E0,
    magneticFieldAmplitudeTesla: B0,
    mediumMagneticFieldAmplitudeTesla: mediumB0,
    vacuumFieldRatioEOverB: c,
    instantaneousElectricFieldVPerM,
    instantaneousMagneticFieldTesla,
    isTransverseOrthogonalInPhase: true,
    polarizationState,
    photonEnergyJoules,
    photonEnergyEv,
    bandId: bandInfo.bandId,
    bandOrderIndex: bandInfo.bandOrderIndex,
    bandNameVi: bandInfo.bandNameVi,
    bandNameEn: bandInfo.bandNameEn,
    bandApplicationsVi: bandInfo.bandApplicationsVi,
    isVisibleLight,
    visibleColorHex,
    visibleColorNameVi,
    youngFringeSpacingMm,
    brightFringePositionsMm,
    darkFringePositionsMm,
  };
}

/**
 * Experiment #30 (exp_planned_g11_capacitor_charge_discharge):
 * Parallel-Plate Capacitor, Capacitor Networks, and RC Circuit Charging/Discharging
 *
 * Models:
 * 1) Time constant: τ = R * C (s)
 * 2) Charging through resistor R from source V_s (with initial capacitor voltage V_0, default 0):
 *    V_C(t) = V_0 + (V_s - V_0) * (1 - exp(-t / (R*C)))
 *    Q(t) = C * V_C(t)
 *    I(t) = ((V_s - V_0) / R) * exp(-t / (R*C))
 * 3) Discharging from initial voltage V_0 through resistor R:
 *    V_C(t) = V_0 * exp(-t / (R*C))
 *    Q(t) = C * V_0 * exp(-t / (R*C))
 *    I(t) = -(V_0 / R) * exp(-t / (R*C))
 * 4) Electrostatic energy stored in capacitor:
 *    E_C(t) = 0.5 * C * V_C(t)² = 0.5 * Q(t)² / C
 */
export interface RCCircuitTransientInput {
  mode: 'charging' | 'discharging';
  sourceVoltageV: number; // V_s (V, >= 0)
  initialCapacitorVoltageV?: number; // V_0 (V, >= 0; defaults to 0 for charging, sourceVoltageV for discharging)
  resistanceOhms: number; // R (Ω, > 0)
  capacitanceMicroFarads: number; // C (μF, > 0)
  secondCapacitanceMicroFarads?: number; // C_2 (μF, optional for series/parallel network exploration)
  networkMode?: 'single' | 'parallel' | 'series';
  timeSeconds: number; // t (s, >= 0)
  dielectricConstantEpsR?: number; // ε_r (>= 1, optional parallel-plate geometry)
  plateAreaCm2?: number; // S (cm², optional parallel-plate geometry)
  plateSeparationMm?: number; // d (mm, optional parallel-plate geometry)
}

export interface RCCircuitTauMilestone {
  multiple: number; // 1..5
  timeSeconds: number; // k * τ
  capacitorVoltageV: number;
  chargeMicroCoulombs: number;
  currentMilliAmps: number;
  storedEnergyMilliJoules: number;
  percentOfAsymptote: number;
}

export interface RCCircuitTransientOutput {
  mode: 'charging' | 'discharging';
  networkMode: 'single' | 'parallel' | 'series';
  sourceVoltageV: number;
  initialCapacitorVoltageV: number;
  resistanceOhms: number;
  capacitanceMicroFarads: number;
  secondCapacitanceMicroFarads: number;
  equivalentCapacitanceMicroFarads: number; // C_eq (μF)
  equivalentCapacitanceFarads: number; // C_eq (F)
  timeConstantTauSeconds: number; // τ = R * C_eq (s)
  timeSeconds: number;
  timeInTauUnits: number; // t / τ
  capacitorVoltageV: number; // V_C(t) (V)
  resistorVoltageV: number; // V_R(t) (V)
  chargeCoulombs: number; // Q(t) (C)
  chargeMicroCoulombs: number; // Q(t) (μC)
  currentAmps: number; // I(t) (A, positive for charging, negative for discharging)
  currentMilliAmps: number; // I(t) (mA)
  initialCurrentAmps: number; // I(0) (A)
  storedEnergyJoules: number; // E_C(t) = 0.5 * C_eq * V_C(t)² (J)
  storedEnergyMilliJoules: number; // E_C(t) (mJ)
  maxStoredEnergyJoules: number; // E_max = 0.5 * C_eq * V_ref² (J)
  parallelPlateGeometricCapPicoFarads: number; // C_geom = ε_r * ε_0 * S / d (pF)
  tauMilestones: RCCircuitTauMilestone[];
}

export function calculateRCCircuitTransient(
  input: RCCircuitTransientInput
): RCCircuitTransientOutput {
  const mode = input.mode === 'discharging' ? 'discharging' : 'charging';
  const networkMode = input.networkMode ?? 'single';
  const Vs = clampValue(input.sourceVoltageV, 0, 1000);
  const V0Default = mode === 'charging' ? 0 : Vs;
  const V0 =
    input.initialCapacitorVoltageV !== undefined && Number.isFinite(input.initialCapacitorVoltageV)
      ? clampValue(input.initialCapacitorVoltageV, 0, 1000)
      : V0Default;

  const R = clampValue(input.resistanceOhms, 1, 1e7);
  const C1uF = clampValue(input.capacitanceMicroFarads, 0.1, 1e6);
  const C2uF = clampValue(input.secondCapacitanceMicroFarads ?? C1uF, 0.1, 1e6);

  let equivalentCapacitanceMicroFarads = C1uF;
  if (networkMode === 'parallel') {
    equivalentCapacitanceMicroFarads = C1uF + C2uF;
  } else if (networkMode === 'series') {
    equivalentCapacitanceMicroFarads = (C1uF * C2uF) / (C1uF + C2uF);
  }

  const CeqFarads = equivalentCapacitanceMicroFarads * 1e-6;
  const tau = R * CeqFarads;
  const t = clampValue(input.timeSeconds, 0, 1e6);
  const timeInTauUnits = tau > 0 ? t / tau : 0;

  const expFactor = tau > 0 ? Math.exp(-t / tau) : 0;

  let capacitorVoltageV: number;
  let resistorVoltageV: number;
  let currentAmps: number;
  let initialCurrentAmps: number;

  if (mode === 'charging') {
    capacitorVoltageV = V0 + (Vs - V0) * (1 - expFactor);
    resistorVoltageV = (Vs - V0) * expFactor;
    initialCurrentAmps = (Vs - V0) / R;
    currentAmps = initialCurrentAmps * expFactor;
  } else {
    capacitorVoltageV = V0 * expFactor;
    resistorVoltageV = -capacitorVoltageV;
    initialCurrentAmps = -V0 / R;
    currentAmps = initialCurrentAmps * expFactor;
  }

  const chargeCoulombs = CeqFarads * capacitorVoltageV;
  const chargeMicroCoulombs = equivalentCapacitanceMicroFarads * capacitorVoltageV;
  const currentMilliAmps = currentAmps * 1000;
  const storedEnergyJoules = 0.5 * CeqFarads * capacitorVoltageV * capacitorVoltageV;
  const storedEnergyMilliJoules = storedEnergyJoules * 1000;
  const vRef = mode === 'charging' ? Math.max(Vs, V0) : V0;
  const maxStoredEnergyJoules = 0.5 * CeqFarads * vRef * vRef;

  // Parallel-plate geometry calculation: C = ε_r * ε_0 * S / d
  const epsR = clampValue(input.dielectricConstantEpsR ?? 1.0, 1.0, 1000);
  const areaM2 = clampValue(input.plateAreaCm2 ?? 200, 1, 1e5) * 1e-4;
  const distM = clampValue(input.plateSeparationMm ?? 2.0, 0.1, 100) * 1e-3;
  const parallelPlateGeometricCapPicoFarads =
    ((epsR * GRADE11_CONSTANTS.EPSILON_0 * areaM2) / distM) * 1e12;

  const tauMilestones: RCCircuitTauMilestone[] = [1, 2, 3, 4, 5].map(k => {
    const tk = k * tau;
    const ek = Math.exp(-k);
    const vc = mode === 'charging' ? V0 + (Vs - V0) * (1 - ek) : V0 * ek;
    const ic = mode === 'charging' ? ((Vs - V0) / R) * ek : -(V0 / R) * ek;
    const qc = equivalentCapacitanceMicroFarads * vc;
    const ecMj = 0.5 * CeqFarads * vc * vc * 1000;
    const pct = mode === 'charging' ? (1 - ek) * 100 : ek * 100;
    return {
      multiple: k,
      timeSeconds: tk,
      capacitorVoltageV: vc,
      chargeMicroCoulombs: qc,
      currentMilliAmps: ic * 1000,
      storedEnergyMilliJoules: ecMj,
      percentOfAsymptote: pct,
    };
  });

  return {
    mode,
    networkMode,
    sourceVoltageV: Vs,
    initialCapacitorVoltageV: V0,
    resistanceOhms: R,
    capacitanceMicroFarads: C1uF,
    secondCapacitanceMicroFarads: C2uF,
    equivalentCapacitanceMicroFarads,
    equivalentCapacitanceFarads: CeqFarads,
    timeConstantTauSeconds: tau,
    timeSeconds: t,
    timeInTauUnits,
    capacitorVoltageV,
    resistorVoltageV,
    chargeCoulombs,
    chargeMicroCoulombs,
    currentAmps,
    currentMilliAmps,
    initialCurrentAmps,
    storedEnergyJoules,
    storedEnergyMilliJoules,
    maxStoredEnergyJoules,
    parallelPlateGeometricCapPicoFarads,
    tauMilestones,
  };
}

/**
 * Specialized Topic 11.1 (spec_11_1_gravitational_fields):
 * Newton's Law of Universal Gravitation, Gravitational Field Strength, and Satellite Orbits
 *
 * Models:
 * 1) Gravitational field strength outside a spherically symmetric body (r >= R):
 *    g(r) = G * M / r²
 * 2) Gravitational force on a test mass m at distance r:
 *    F(r) = G * M * m / r² = m * g(r)
 * 3) Gravitational potential & potential energy:
 *    V(r) = -G * M / r ,  W_t(r) = -G * M * m / r
 * 4) Surface cosmic velocities (conventional first & second cosmic velocities near surface r = R):
 *    v_1,surface = sqrt(G * M / R) ,  v_2,surface = sqrt(2 * G * M / R)
 * 5) Circular orbital speed & escape speed at arbitrary exterior orbital radius r >= R:
 *    v_orb(r) = sqrt(G * M / r) ,  v_esc(r) = sqrt(2 * G * M / r)
 */
export type CelestialBodyPresetId = 'earth' | 'moon' | 'mars' | 'jupiter' | 'custom';

export interface CelestialBodyGravitySpec {
  id: CelestialBodyPresetId;
  nameVi: string;
  massKg: number; // M (kg)
  radiusKm: number; // R (km)
}

export const CELESTIAL_GRAVITY_PRESETS: Record<
  Exclude<CelestialBodyPresetId, 'custom'>,
  CelestialBodyGravitySpec
> = {
  earth: {
    id: 'earth',
    nameVi: 'Trái Đất (Earth)',
    massKg: 5.972e24,
    radiusKm: 6371,
  },
  moon: {
    id: 'moon',
    nameVi: 'Mặt Trăng (Moon)',
    massKg: 7.342e22,
    radiusKm: 1737.4,
  },
  mars: {
    id: 'mars',
    nameVi: 'Sao Hỏa (Mars)',
    massKg: 6.417e23,
    radiusKm: 3389.5,
  },
  jupiter: {
    id: 'jupiter',
    nameVi: 'Sao Mộc (Jupiter)',
    massKg: 1.898e27,
    radiusKm: 69911,
  },
};

export interface GravitationalFieldInput {
  presetId?: CelestialBodyPresetId;
  sourceMassKg?: number; // M (kg, > 0; overrides preset if provided)
  bodyRadiusKm?: number; // R (km, > 0; overrides preset if provided)
  testMassKg: number; // m (kg, > 0)
  radialDistanceKm?: number; // r (km from center; if omitted, computed as R + altitudeKm)
  altitudeKm?: number; // h = r - R (km above surface)
}

export interface GravitationalFieldOutput {
  presetId: CelestialBodyPresetId;
  bodyNameVi: string;
  sourceMassKg: number; // M (kg)
  bodyRadiusKm: number; // R (km)
  bodyRadiusMeters: number; // R (m)
  testMassKg: number; // m (kg)
  requestedRadialDistanceKm: number; // raw requested r (km)
  isOutsideOrOnSurface: boolean; // r >= R (point-mass formula validity safeguard)
  effectiveRadialDistanceKm: number; // clamped r >= R (km)
  effectiveRadialDistanceMeters: number; // r (m)
  altitudeKm: number; // h = r - R (km)
  surfaceGravityMps2: number; // g_0 = G * M / R² (m/s²)
  fieldStrengthMps2: number; // g(r) = G * M / r² (m/s²)
  fieldRatioToSurface: number; // g(r) / g_0 = (R / r)²
  gravitationalForceN: number; // F(r) = G * M * m / r² = m * g(r) (N)
  gravitationalPotentialJPerKg: number; // V(r) = -G * M / r (J/kg)
  gravitationalPotentialEnergyJ: number; // W_t(r) = -G * M * m / r (J)
  surfaceFirstCosmicVelocityKms: number; // Conventional 1st cosmic velocity at surface r = R: sqrt(G*M/R) (km/s)
  surfaceSecondCosmicVelocityKms: number; // Conventional 2nd cosmic velocity at surface r = R: sqrt(2*G*M/R) (km/s)
  circularOrbitalSpeedKms: number; // Circular orbital speed at radius r: v_orb(r) = sqrt(G * M / r) (km/s)
  escapeSpeedKms: number; // Local escape speed from radius r: v_esc(r) = sqrt(2 * G * M / r) (km/s)
  orbitalPeriodMinutes: number; // T = 2π * r / v_orb(r) (minutes)
}

export function calculateGravitationalFieldAndForce(
  input: GravitationalFieldInput
): GravitationalFieldOutput {
  const presetId: CelestialBodyPresetId = input.presetId ?? 'earth';
  const basePreset =
    presetId !== 'custom' && CELESTIAL_GRAVITY_PRESETS[presetId]
      ? CELESTIAL_GRAVITY_PRESETS[presetId]
      : CELESTIAL_GRAVITY_PRESETS.earth;

  const M =
    input.sourceMassKg !== undefined && Number.isFinite(input.sourceMassKg) && input.sourceMassKg > 0
      ? clampValue(input.sourceMassKg, 1e10, 1e32)
      : basePreset.massKg;

  const Rkm =
    input.bodyRadiusKm !== undefined && Number.isFinite(input.bodyRadiusKm) && input.bodyRadiusKm > 0
      ? clampValue(input.bodyRadiusKm, 1, 1e7)
      : basePreset.radiusKm;

  const Rmeters = Rkm * 1000;
  const m = clampValue(input.testMassKg, 0.1, 1e12);

  let requestedRadialDistanceKm: number;
  if (input.radialDistanceKm !== undefined && Number.isFinite(input.radialDistanceKm)) {
    requestedRadialDistanceKm = input.radialDistanceKm;
  } else {
    const hKm = Number.isFinite(input.altitudeKm) ? (input.altitudeKm as number) : 400;
    requestedRadialDistanceKm = Rkm + hKm;
  }

  // Safeguard: point-mass exterior formula g(r) = GM/r² is only valid for r >= R
  const isOutsideOrOnSurface = requestedRadialDistanceKm >= Rkm - 1e-6;
  const effectiveRadialDistanceKm = clampValue(requestedRadialDistanceKm, Rkm, 1e9);
  const rMeters = effectiveRadialDistanceKm * 1000;
  const altitudeKm = effectiveRadialDistanceKm - Rkm;

  const G = GRADE11_CONSTANTS.GRAVITATIONAL_G;
  const surfaceGravityMps2 = (G * M) / (Rmeters * Rmeters);
  const fieldStrengthMps2 = (G * M) / (rMeters * rMeters);
  const fieldRatioToSurface = (Rkm / effectiveRadialDistanceKm) ** 2;
  const gravitationalForceN = m * fieldStrengthMps2;

  const gravitationalPotentialJPerKg = -(G * M) / rMeters;
  const gravitationalPotentialEnergyJ = gravitationalPotentialJPerKg * m;

  const v1SurfaceMps = Math.sqrt((G * M) / Rmeters);
  const v2SurfaceMps = Math.sqrt(2) * v1SurfaceMps;
  const surfaceFirstCosmicVelocityKms = v1SurfaceMps / 1000;
  const surfaceSecondCosmicVelocityKms = v2SurfaceMps / 1000;

  const v1Mps = Math.sqrt((G * M) / rMeters);
  const v2Mps = Math.sqrt(2) * v1Mps;
  const circularOrbitalSpeedKms = v1Mps / 1000;
  const escapeSpeedKms = v2Mps / 1000;
  const orbitalPeriodMinutes = (2 * Math.PI * rMeters) / v1Mps / 60;

  return {
    presetId,
    bodyNameVi: presetId === 'custom' ? 'Thiên thể tùy chỉnh' : basePreset.nameVi,
    sourceMassKg: M,
    bodyRadiusKm: Rkm,
    bodyRadiusMeters: Rmeters,
    testMassKg: m,
    requestedRadialDistanceKm,
    isOutsideOrOnSurface,
    effectiveRadialDistanceKm,
    effectiveRadialDistanceMeters: rMeters,
    altitudeKm,
    surfaceGravityMps2,
    fieldStrengthMps2,
    fieldRatioToSurface,
    gravitationalForceN,
    gravitationalPotentialJPerKg,
    gravitationalPotentialEnergyJ,
    surfaceFirstCosmicVelocityKms,
    surfaceSecondCosmicVelocityKms,
    circularOrbitalSpeedKms,
    escapeSpeedKms,
    orbitalPeriodMinutes,
  };
}

/**
 * Specialized Topic 11.2 (spec_11_2_radio_wave_transmission):
 * Educational Simulation of Radio-Wave Information Transmission: AM / FM Modulation, Channel Noise & Attenuation
 *
 * Models:
 * 1) Baseband message signal: m(t) = A_m * cos(2π * f_m * t)
 * 2) Carrier wave: c(t) = A_c * cos(2π * f_c * t)
 * 3) AM modulation:
 *    s_AM(t) = A_c * [1 + k_a * cos(2π * f_m * t)] * cos(2π * f_c * t)
 *    where k_a = A_m / A_c (overmodulation distortion occurs if k_a > 1)
 *    Bandwidth: B_AM = 2 * f_m
 * 4) FM modulation:
 *    s_FM(t) = A_c * cos(2π * f_c * t + β * sin(2π * f_m * t))
 *    where β = Δf / f_m is the FM modulation index, instantaneous freq f_i(t) = f_c + Δf * cos(2π * f_m * t)
 *    Carson bandwidth: B_FM = 2 * (Δf + f_m)
 * 5) Signal attenuation & SNR in decibels (dB):
 *    L_dB = α * d = 10 * log10(P_tx / P_rx) ,  SNR_dB = 10 * log10(P_rx,signal / P_noise)
 */
export interface RadioWaveModulationInput {
  modulationType: 'AM' | 'FM';
  carrierFreqKHz: number; // f_c (kHz, > 0)
  carrierAmplitudeV: number; // A_c (V, > 0)
  messageFreqKHz: number; // f_m (kHz, > 0)
  amModulationIndexKa?: number; // k_a (>= 0, standard 0..1)
  fmFreqDeviationKHz?: number; // Δf (kHz, >= 0)
  channelNoiseAmplitudeV?: number; // η_0 (V, >= 0)
  attenuationDbPerKm?: number; // α (dB/km, >= 0)
  transmissionDistanceKm?: number; // d (km, >= 0)
  transmitPowerWatts?: number; // P_tx (W, > 0)
  timeMilliseconds?: number; // t (ms)
}

export interface RadioWaveModulationOutput {
  isEducationalSimulationModel: true;
  modulationType: 'AM' | 'FM';
  carrierFreqKHz: number;
  carrierAmplitudeV: number;
  messageFreqKHz: number;
  carrierToMessageFreqRatio: number; // f_c / f_m
  amModulationIndexKa: number; // k_a
  amModulationDepthPercent: number; // k_a * 100 (%)
  isAmOvermodulated: boolean; // k_a > 1.0
  fmFreqDeviationKHz: number; // Δf (kHz)
  fmModulationIndexBeta: number; // β = Δf / f_m
  bandwidthKHz: number; // B_AM = 2*f_m or B_FM = 2*(Δf + f_m) (kHz)
  upperSidebandFreqKHz: number; // f_c + f_m (kHz)
  lowerSidebandFreqKHz: number; // f_c - f_m (kHz)
  messageValueAtTimeV: number; // m(t)
  carrierValueAtTimeV: number; // c(t)
  modulatedValueAtTimeV: number; // s_AM(t) or s_FM(t)
  reconstructedMessageAtTimeV: number; // Demodulated envelope / frequency-discriminated signal m̂(t)
  instantaneousFreqKHz: number; // f_c for AM; f_c + Δf*cos(2πf_m*t) for FM
  totalAttenuationDb: number; // α * d (dB)
  voltageAttenuationFactor: number; // 10^(-L_dB / 20)
  transmitPowerWatts: number;
  receivedPowerMilliWatts: number; // P_rx = P_tx * 10^(-L_dB / 10) (mW)
  snrDb: number; // Signal-to-noise ratio (dB)
  demodulationQualityPercent: number; // 0..100%
}

export function calculateRadioWaveModulation(
  input: RadioWaveModulationInput
): RadioWaveModulationOutput {
  const modulationType = input.modulationType === 'FM' ? 'FM' : 'AM';
  const fc = clampValue(input.carrierFreqKHz, 10, 1e6);
  const Ac = clampValue(input.carrierAmplitudeV, 0.1, 100);
  const fm = clampValue(input.messageFreqKHz, 0.1, fc * 0.45);
  const ka = clampValue(input.amModulationIndexKa ?? 0.6, 0, 2.0);
  const deltaF = clampValue(input.fmFreqDeviationKHz ?? 25, 0, fc * 0.45);
  const noiseAmp = clampValue(input.channelNoiseAmplitudeV ?? 0.1, 0, 10);
  const alphaDbPerKm = clampValue(input.attenuationDbPerKm ?? 0.5, 0, 20);
  const distKm = clampValue(input.transmissionDistanceKm ?? 10, 0, 1000);
  const pTxWatts = clampValue(input.transmitPowerWatts ?? 10, 0.01, 1e6);
  const tSec = clampValue(input.timeMilliseconds ?? 0, 0, 1e5) * 1e-3;

  const omegaM = 2 * Math.PI * (fm * 1000);
  const omegaC = 2 * Math.PI * (fc * 1000);

  const cosM = Math.cos(omegaM * tSec);
  const sinM = Math.sin(omegaM * tSec);
  const cosC = Math.cos(omegaC * tSec);

  const messageValueAtTimeV = ka * Ac * cosM;
  const carrierValueAtTimeV = Ac * cosC;

  const fmModulationIndexBeta = deltaF / fm;
  const isAmOvermodulated = modulationType === 'AM' && ka > 1.0 + 1e-6;

  let modulatedValueAtTimeV: number;
  let instantaneousFreqKHz: number;
  let bandwidthKHz: number;
  let reconstructedMessageAtTimeV: number;

  if (modulationType === 'AM') {
    modulatedValueAtTimeV = Ac * (1 + ka * cosM) * cosC;
    instantaneousFreqKHz = fc;
    bandwidthKHz = 2 * fm;
    // Diode envelope detector recovers |A_c * (1 + k_a * cos(ω_m t))| - A_c;
    // when k_a <= 1 this equals m(t) = k_a * A_c * cos(ω_m t), whereas for k_a > 1 envelope inversion distorts negative troughs
    reconstructedMessageAtTimeV = isAmOvermodulated
      ? Ac * Math.abs(1 + ka * cosM) - Ac
      : messageValueAtTimeV;
  } else {
    modulatedValueAtTimeV = Ac * Math.cos(omegaC * tSec + fmModulationIndexBeta * sinM);
    instantaneousFreqKHz = fc + deltaF * cosM;
    // Carson's rule for FM bandwidth: B_FM = 2 * (Δf + f_m)
    bandwidthKHz = 2 * (deltaF + fm);
    // Ideal FM frequency discriminator recovers signal proportional to instantaneous frequency deviation (f_i(t) - f_c)
    reconstructedMessageAtTimeV = messageValueAtTimeV;
  }

  const totalAttenuationDb = alphaDbPerKm * distKm;
  const voltageAttenuationFactor = Math.pow(10, -totalAttenuationDb / 20);
  const receivedPowerWatts = pTxWatts * Math.pow(10, -totalAttenuationDb / 10);
  const receivedPowerMilliWatts = receivedPowerWatts * 1000;

  const signalPowerProxy = 0.5 * Ac * Ac;
  const noisePowerProxy = Math.max(1e-6, 0.5 * noiseAmp * noiseAmp);
  const rawSnrDb = 10 * Math.log10(signalPowerProxy / noisePowerProxy) - totalAttenuationDb * 0.35;
  const snrDb = clampValue(rawSnrDb, -10, 60);

  // FM has superior immunity to amplitude noise compared to AM
  const baseQuality =
    modulationType === 'FM'
      ? clampValue(55 + snrDb * 1.4, 10, 99.5)
      : clampValue(40 + snrDb * 1.3 - (isAmOvermodulated ? (ka - 1) * 45 : 0), 5, 98);

  return {
    isEducationalSimulationModel: true,
    modulationType,
    carrierFreqKHz: fc,
    carrierAmplitudeV: Ac,
    messageFreqKHz: fm,
    carrierToMessageFreqRatio: fc / fm,
    amModulationIndexKa: ka,
    amModulationDepthPercent: ka * 100,
    isAmOvermodulated,
    fmFreqDeviationKHz: deltaF,
    fmModulationIndexBeta,
    bandwidthKHz,
    upperSidebandFreqKHz: fc + fm,
    lowerSidebandFreqKHz: Math.max(0, fc - fm),
    messageValueAtTimeV,
    carrierValueAtTimeV,
    modulatedValueAtTimeV,
    reconstructedMessageAtTimeV,
    instantaneousFreqKHz,
    totalAttenuationDb,
    voltageAttenuationFactor,
    transmitPowerWatts: pTxWatts,
    receivedPowerMilliWatts,
    snrDb,
    demodulationQualityPercent: baseQuality,
  };
}

/**
 * Specialized Topic 11.3 (spec_11_3_intro_electronics):
 * Introduction to Electronics: Semiconductor Diode / LED Bias, Half-Wave & Full-Wave Rectification,
 * Loaded Capacitor-Filter Ripple, and LDR / NTC Sensor Voltage Divider
 *
 * Models:
 * 1) Constant-threshold piecewise-linear Diode / LED circuit with DC input V_in and series resistor R:
 *    - Forward conducting (V_in > V_F): V_D = V_F, V_R = V_in - V_F, I = (V_in - V_F) / R
 *    - Forward sub-threshold (0 <= V_in <= V_F): I = 0, V_R = 0, V_D = V_in
 *    - Reverse biased (V_in < 0): I = 0, V_R = 0, V_D = V_in
 * 2) AC Rectifier (input v_in(t) = V_peak * sin(2πf*t)) with Silicon rectifier diodes (V_F,Si = 0.7 V per diode):
 *    - Half-wave (1 diode): V_out,peak = max(0, V_peak - 0.7), V_DC,unfiltered = V_out,peak / π, f_ripple = f
 *    - Full-wave bridge (4 diodes, 2 conducting per half-cycle): V_out,peak = max(0, V_peak - 1.4), V_DC,unfiltered = 2 * V_out,peak / π, f_ripple = 2f
 * 3) Loaded Capacitor Filter (C_filter across load resistance R_load):
 *    - Capacitor discharges through R_load between peaks with time constant τ_load = R_load * C_filter:
 *      ΔV_ripple = V_out,peak * (1 - exp(-1 / (f_ripple * R_load * C_filter)))
 *      (monotonically decreases as C_filter, R_load, or f_ripple increases; for large R_load*f_ripple*C_filter, ΔV_ripple ≈ V_out,peak / (f_ripple * R_load * C_filter))
 *      V_DC,filtered = V_out,peak - 0.5 * ΔV_ripple
 * 4) Sensor voltage divider (LDR / NTC thermistor in series with R_fixed across V_cc = 5.0 V):
 *    - V_out = V_cc * R_sensor / (R_fixed + R_sensor)
 */
export type DiodeComponentType = 'si_diode' | 'ge_diode' | 'led_red' | 'led_green' | 'led_blue';

export const DIODE_THRESHOLD_SPECS: Record<
  DiodeComponentType,
  { nameVi: string; forwardVoltageV: number; maxSafeCurrentMa: number; colorHex: string }
> = {
  si_diode: {
    nameVi: 'Diode chỉnh lưu Silic (1N4007)',
    forwardVoltageV: 0.7,
    maxSafeCurrentMa: 1000,
    colorHex: '#64748b',
  },
  ge_diode: {
    nameVi: 'Diode tách sóng Germani',
    forwardVoltageV: 0.3,
    maxSafeCurrentMa: 100,
    colorHex: '#94a3b8',
  },
  led_red: {
    nameVi: 'LED Đỏ (GaAsP)',
    forwardVoltageV: 1.8,
    maxSafeCurrentMa: 25,
    colorHex: '#ef4444',
  },
  led_green: {
    nameVi: 'LED Lục (GaP)',
    forwardVoltageV: 2.2,
    maxSafeCurrentMa: 25,
    colorHex: '#22c55e',
  },
  led_blue: {
    nameVi: 'LED Lam / Trắng (InGaN)',
    forwardVoltageV: 3.0,
    maxSafeCurrentMa: 25,
    colorHex: '#3b82f6',
  },
};

export interface IntroElectronicsInput {
  diodeType: DiodeComponentType;
  dcSupplyVoltageV: number; // V_in (V, can be negative for reverse bias or positive for forward bias)
  seriesResistanceOhms: number; // R (Ω, > 0)
  rectifierMode?: 'half_wave' | 'full_wave_bridge';
  acPeakVoltageV?: number; // V_peak (V, > 0, default 12 V)
  acFrequencyHz?: number; // f (Hz, default 50 Hz)
  filterCapacitanceMicroFarads?: number; // C_filter (μF, >= 0)
  rectifierLoadResistanceOhms?: number; // R_load (Ω, > 0; defaults to seriesResistanceOhms)
  sensorResistanceKiloOhms?: number; // R_sensor (kΩ, > 0)
  fixedDividerResistanceKiloOhms?: number; // R_fixed (kΩ, > 0)
  comparatorThresholdV?: number; // V_ref (V)
}

export interface IntroElectronicsOutput {
  isValidCircuitInput: boolean; // false if caller provided non-positive resistance, negative capacitance, or NaN
  diodeType: DiodeComponentType;
  diodeNameVi: string;
  forwardThresholdVoltageV: number; // V_F (V)
  dcSupplyVoltageV: number; // V_in (V)
  seriesResistanceOhms: number; // R (Ω)
  biasState: 'forward_conducting' | 'forward_subthreshold' | 'reverse_blocked';
  biasStateLabelVi: string;
  diodeVoltageDropV: number; // V_D (V)
  resistorVoltageDropV: number; // V_R (V)
  forwardCurrentAmps: number; // I (A)
  forwardCurrentMilliAmps: number; // I (mA)
  diodePowerMilliWatts: number; // P_D = V_D * I (mW)
  resistorPowerMilliWatts: number; // P_R = V_R * I (mW)
  maxSafeCurrentMa: number;
  isCurrentExceededWarning: boolean; // I > I_max_safe
  recommendedMinResistorOhmsFor20mA: number; // R_min = max(0, (V_in - V_F) / 0.020)
  rectifierMode: 'half_wave' | 'full_wave_bridge';
  acPeakVoltageV: number;
  acRmsVoltageV: number; // V_peak / sqrt(2)
  rectifiedPeakVoltageV: number; // V_out,peak
  rectifiedAverageDcVoltageV: number; // V_DC (unfiltered)
  rippleFrequencyHz: number; // f for half-wave, 2f for full-wave
  rectifierLoadResistanceOhms: number; // R_load (Ω)
  filterCapacitanceMicroFarads: number; // C_filter (μF)
  peakToPeakRippleVoltageV: number; // ΔV_ripple (V) across loaded filter capacitor
  filteredDcVoltageApproxV: number; // Average DC output voltage with smoothing capacitor C_filter
  sensorDividerOutputV: number; // V_out of sensor divider (assuming V_cc = 5 V)
  isComparatorOutputHigh: boolean; // V_out >= V_ref
}

export function calculateIntroElectronicsCircuit(
  input: IntroElectronicsInput
): IntroElectronicsOutput {
  const isResistanceValid =
    Number.isFinite(input.seriesResistanceOhms) && input.seriesResistanceOhms > 0;
  const isSupplyValid = Number.isFinite(input.dcSupplyVoltageV);
  const isFilterCapValid =
    input.filterCapacitanceMicroFarads === undefined ||
    (Number.isFinite(input.filterCapacitanceMicroFarads) &&
      input.filterCapacitanceMicroFarads >= 0);
  const isAcPeakValid =
    input.acPeakVoltageV === undefined ||
    (Number.isFinite(input.acPeakVoltageV) && input.acPeakVoltageV > 0);
  const isValidCircuitInput =
    isResistanceValid && isSupplyValid && isFilterCapValid && isAcPeakValid;

  const diodeType: DiodeComponentType = input.diodeType ?? 'led_red';
  const spec = DIODE_THRESHOLD_SPECS[diodeType] ?? DIODE_THRESHOLD_SPECS.led_red;
  const VF = spec.forwardVoltageV;
  const Vin = Number.isFinite(input.dcSupplyVoltageV)
    ? clampValue(input.dcSupplyVoltageV, -30, 30)
    : 0;
  const R = isResistanceValid ? clampValue(input.seriesResistanceOhms, 10, 1e6) : 220;

  let biasState: IntroElectronicsOutput['biasState'] = 'reverse_blocked';
  let biasStateLabelVi = 'Phân cực ngược (Diode khóa, I ≈ 0 mA)';
  let diodeVoltageDropV = Vin;
  let resistorVoltageDropV = 0;
  let forwardCurrentAmps = 0;

  if (Vin > VF) {
    biasState = 'forward_conducting';
    biasStateLabelVi = `Phân cực thuận dẫn điện (V_in > V_F = ${VF.toFixed(1)} V)`;
    diodeVoltageDropV = VF;
    resistorVoltageDropV = Vin - VF;
    forwardCurrentAmps = resistorVoltageDropV / R;
  } else if (Vin >= 0) {
    biasState = 'forward_subthreshold';
    biasStateLabelVi = `Phân cực thuận chưa mở (0 ≤ V_in ≤ V_F = ${VF.toFixed(1)} V ⇒ I ≈ 0 mA)`;
    diodeVoltageDropV = Vin;
    resistorVoltageDropV = 0;
    forwardCurrentAmps = 0;
  }

  const forwardCurrentMilliAmps = forwardCurrentAmps * 1000;
  const diodePowerMilliWatts = diodeVoltageDropV * forwardCurrentMilliAmps;
  const resistorPowerMilliWatts = resistorVoltageDropV * forwardCurrentMilliAmps;
  const isCurrentExceededWarning = forwardCurrentMilliAmps > spec.maxSafeCurrentMa;
  const recommendedMinResistorOhmsFor20mA =
    Vin > VF ? Math.ceil((Vin - VF) / 0.02) : 0;

  // Rectifier calculations (using constant-threshold Si rectifier diode drop 0.7 V per conducting diode)
  const rectifierMode =
    input.rectifierMode === 'full_wave_bridge' ? 'full_wave_bridge' : 'half_wave';
  const acPeakVoltageV =
    input.acPeakVoltageV !== undefined && isAcPeakValid
      ? clampValue(input.acPeakVoltageV, 1, 240)
      : 12;
  const acFrequencyHz =
    input.acFrequencyHz !== undefined &&
    Number.isFinite(input.acFrequencyHz) &&
    input.acFrequencyHz > 0
      ? clampValue(input.acFrequencyHz, 10, 1000)
      : 50;
  const acRmsVoltageV = acPeakVoltageV / Math.SQRT2;
  const siDrop = 0.7;

  const rectifiedPeakVoltageV =
    rectifierMode === 'half_wave'
      ? Math.max(0, acPeakVoltageV - siDrop)
      : Math.max(0, acPeakVoltageV - 2 * siDrop);

  const rectifiedAverageDcVoltageV =
    rectifierMode === 'half_wave'
      ? rectifiedPeakVoltageV / Math.PI
      : (2 * rectifiedPeakVoltageV) / Math.PI;

  const rippleFrequencyHz =
    rectifierMode === 'half_wave' ? acFrequencyHz : 2 * acFrequencyHz;

  const rLoad =
    input.rectifierLoadResistanceOhms !== undefined &&
    Number.isFinite(input.rectifierLoadResistanceOhms) &&
    input.rectifierLoadResistanceOhms > 0
      ? clampValue(input.rectifierLoadResistanceOhms, 10, 1e6)
      : R;

  const filterCapUF =
    input.filterCapacitanceMicroFarads !== undefined && isFilterCapValid
      ? clampValue(input.filterCapacitanceMicroFarads, 0, 100000)
      : 0;

  let peakToPeakRippleVoltageV = rectifiedPeakVoltageV;
  let filteredDcVoltageApproxV = rectifiedAverageDcVoltageV;
  if (filterCapUF > 0 && rectifiedPeakVoltageV > 0) {
    // Exponential discharge across load R_load over ripple period T_r = 1 / f_ripple:
    // ΔV_ripple = V_out,peak * (1 - exp(-1 / (f_ripple * R_load * C_filter)))
    const tauLoad = rLoad * (filterCapUF * 1e-6);
    const dischargeFraction = 1 - Math.exp(-1 / (rippleFrequencyHz * tauLoad));
    peakToPeakRippleVoltageV = rectifiedPeakVoltageV * dischargeFraction;
    filteredDcVoltageApproxV = Math.max(
      rectifiedAverageDcVoltageV,
      rectifiedPeakVoltageV - 0.5 * peakToPeakRippleVoltageV
    );
  }

  // Sensor voltage divider across V_cc = 5.0 V
  const vcc = 5.0;
  const rSensorK = clampValue(input.sensorResistanceKiloOhms ?? 10, 0.1, 500);
  const rFixedK = clampValue(input.fixedDividerResistanceKiloOhms ?? 10, 0.1, 500);
  const vRef = clampValue(input.comparatorThresholdV ?? 2.5, 0.5, 4.5);
  const sensorDividerOutputV = (vcc * rSensorK) / (rFixedK + rSensorK);
  const isComparatorOutputHigh = sensorDividerOutputV >= vRef;

  return {
    isValidCircuitInput,
    diodeType,
    diodeNameVi: spec.nameVi,
    forwardThresholdVoltageV: VF,
    dcSupplyVoltageV: Vin,
    seriesResistanceOhms: R,
    biasState,
    biasStateLabelVi,
    diodeVoltageDropV,
    resistorVoltageDropV,
    forwardCurrentAmps,
    forwardCurrentMilliAmps,
    diodePowerMilliWatts,
    resistorPowerMilliWatts,
    maxSafeCurrentMa: spec.maxSafeCurrentMa,
    isCurrentExceededWarning,
    recommendedMinResistorOhmsFor20mA,
    rectifierMode,
    acPeakVoltageV,
    acRmsVoltageV,
    rectifiedPeakVoltageV,
    rectifiedAverageDcVoltageV,
    rippleFrequencyHz,
    rectifierLoadResistanceOhms: rLoad,
    filterCapacitanceMicroFarads: filterCapUF,
    peakToPeakRippleVoltageV,
    filteredDcVoltageApproxV,
    sensorDividerOutputV,
    isComparatorOutputHigh,
  };
}

// ============================================================================
// PHASE 3: GRADE 12 CORE EXPERIMENTS (#31–#34) & SPECIALIZED TOPICS (12.1–12.3)
// ============================================================================

export const GRADE12_CONSTANTS = {
  SPEED_OF_LIGHT_C: 299792458, // m/s
  PLANCK_H: 6.62607015e-34, // J·s
  ELEMENTARY_CHARGE_E: 1.602176634e-19, // C (1 eV = 1.602176634e-19 J)
  ELECTRON_MASS_KG: 9.1093837015e-31, // kg
  PROTON_MASS_KG: 1.67262192369e-27, // kg
  NEUTRON_MASS_KG: 1.67492749804e-27, // kg
  PROTON_MASS_AMU: 1.007276466621, // amu (u)
  NEUTRON_MASS_AMU: 1.00866491588, // amu (u)
  AMU_TO_KG: 1.6605390666e-27, // kg/u
  AMU_TO_MEV: 931.5, // Standard GDPT 2018 conversion: 1 u·c² = 931.5 MeV
  MEV_TO_JOULES: 1.602176634e-13, // J/MeV
  AVOGADRO_NA: 6.02214076e23, // mol^-1
  BOHR_RADIUS_NM: 0.0529177, // r_0 ≈ 0.529 Å = 0.0529 nm
  HYDROGEN_GROUND_ENERGY_EV: -13.6, // E_1 = -13.6 eV
  PROTON_GYROMAGNETIC_MHZ_PER_T: 42.577478, // γ/(2π) for 1H in MHz/T
} as const;

/**
 * Experiment #31 (exp_planned_g12_faraday_induction):
 * Electromagnetic Induction, Faraday's Law, Lenz's Law & AC Generator
 *
 * Formulas:
 * - Magnetic flux through a single turn: Φ = B * A * cos(θ) (Wb)
 * - Total flux linkage through N turns: Ψ = N * Φ = N * B * A * cos(θ) (Wb)
 * - Faraday's law of electromagnetic induction (average EMF over Δt):
 *   e_c = -N * (ΔΦ / Δt) (V), magnitude |e_c| = N * |ΔΦ / Δt|
 * - Induced current in closed coil of resistance R: i_c = e_c / R (A)
 * - Lenz's law physical rule:
 *   The induced current produces an induced magnetic field B_ind that opposes the CHANGE in magnetic flux ΔΦ
 *   (NOT necessarily opposing the external magnetic field B_ext itself):
 *   + When |Φ| increases (d|Φ|/dt > 0): B_ind is antiparallel to B_ext (opposes external field).
 *   + When |Φ| decreases (d|Φ|/dt < 0): B_ind is parallel to B_ext (reinforces external field to oppose decrease).
 *   + When ΔΦ = 0: e_c = 0, i_c = 0 (no induction in a static, unchanging flux).
 * - Rotating-coil AC Generator in uniform magnetic field B:
 *   Φ(t) = B * A * cos(ω*t + φ_0)
 *   e(t) = -N * dΦ/dt = N * B * A * ω * sin(ω*t + φ_0) = E_0 * sin(ω*t + φ_0)
 *   Peak EMF: E_0 = N * B * A * ω (V), RMS EMF: E_rms = E_0 / sqrt(2) (V)
 */
export type LenzOppositionMode =
  | 'opposes_external_field' // |Φ| is increasing -> B_ind opposes B_ext
  | 'reinforces_external_field' // |Φ| is decreasing -> B_ind reinforces B_ext
  | 'zero_change_no_induction'; // ΔΦ = 0 -> e_c = 0

export interface FaradayInductionInput {
  mode?: 'flux_step' | 'moving_magnet' | 'ac_generator';
  turnsN: number; // N (turns, >= 1)
  coilAreaM2: number; // A (m², > 0)
  initialFieldTesla?: number; // B_1 (T)
  finalFieldTesla?: number; // B_2 (T)
  initialAngleDeg?: number; // θ_1 (deg, angle between n̂ and B⃗)
  finalAngleDeg?: number; // θ_2 (deg)
  deltaTimeSeconds?: number; // Δt (s, > 0)
  coilResistanceOhms?: number; // R (Ω, > 0)
  // Moving magnet parameters (optional mode='moving_magnet')
  magnetPoleFacingCoil?: 'N' | 'S';
  magnetVelocityMps?: number; // v > 0 approaching coil, v < 0 receding from coil, v = 0 stationary
  magnetDistanceMeters?: number; // z (m, distance from magnet center to coil plane)
  magnetSurfaceFieldTesla?: number; // B_0 (T)
  // AC generator parameters (optional mode='ac_generator')
  angularFrequencyRadPerSec?: number; // ω (rad/s, >= 0)
  generatorFrequencyHz?: number; // f (Hz, overrides ω if provided)
  initialPhaseRad?: number; // φ_0 (rad)
  timeSeconds?: number; // t (s)
}

export interface FaradayInductionOutput {
  isInputValid: boolean;
  mode: 'flux_step' | 'moving_magnet' | 'ac_generator';
  turnsN: number;
  coilAreaM2: number;
  coilResistanceOhms: number;
  initialFluxWb: number; // Φ_1 = B_1 * A * cos(θ_1) (Wb)
  finalFluxWb: number; // Φ_2 = B_2 * A * cos(θ_2) (Wb)
  deltaFluxWb: number; // ΔΦ = Φ_2 - Φ_1 (Wb)
  deltaTimeSeconds: number; // Δt (s)
  fluxRateOfChangeWbPerSec: number; // dΦ/dt = ΔΦ / Δt (Wb/s)
  inducedEmfVolts: number; // e_c = -N * ΔΦ / Δt (V, signed per Faraday-Lenz law)
  inducedEmfMagnitudeVolts: number; // |e_c| = N * |ΔΦ / Δt| (V)
  inducedCurrentAmps: number; // i_c = e_c / R (A)
  inducedCurrentMagnitudeAmps: number; // |i_c| = |e_c| / R (A)
  inducedChargeCoulombs: number; // Δq = |i_c| * Δt = N * |ΔΦ| / R (C)
  thermalPowerWatts: number; // P = e_c² / R (W)
  lenzOppositionMode: LenzOppositionMode;
  lenzInducedFieldRelativeToExternal: 'antiparallel' | 'parallel' | 'none';
  lenzCurrentSenseViewer: 'counter_clockwise' | 'clockwise' | 'none';
  lenzExplanationVi: string;
  // AC Generator outputs
  generatorOmegaRadPerSec: number; // ω (rad/s)
  generatorFrequencyHz: number; // f = ω / (2π) (Hz)
  generatorPeriodSeconds: number; // T = 1 / f (s, or 0 if ω = 0)
  generatorPeakFluxWb: number; // Φ_0 = B * A (Wb)
  generatorPeakEmfVolts: number; // E_0 = N * B * A * ω (V)
  generatorRmsEmfVolts: number; // E_rms = E_0 / sqrt(2) (V)
  generatorInstantaneousFluxWb: number; // Φ(t) = B * A * cos(ωt + φ_0) (Wb)
  generatorInstantaneousEmfVolts: number; // e(t) = E_0 * sin(ωt + φ_0) (V)
  generatorInstantaneousCurrentAmps: number; // i(t) = e(t) / R (A)
}

export function calculateFaradayInduction(input: FaradayInductionInput): FaradayInductionOutput {
  const mode = input.mode ?? 'flux_step';
  const isNValid = Number.isFinite(input.turnsN) && input.turnsN >= 1;
  const isAreaValid = Number.isFinite(input.coilAreaM2) && input.coilAreaM2 > 0;
  const isDtValid =
    input.deltaTimeSeconds === undefined ||
    (Number.isFinite(input.deltaTimeSeconds) && input.deltaTimeSeconds > 0);
  const isRValid =
    input.coilResistanceOhms === undefined ||
    (Number.isFinite(input.coilResistanceOhms) && input.coilResistanceOhms > 0);
  const isInputValid = isNValid && isAreaValid && isDtValid && isRValid;

  const N = isNValid ? Math.round(clampValue(input.turnsN, 1, 100000)) : 100;
  const A = isAreaValid ? clampValue(input.coilAreaM2, 1e-6, 100) : 0.01;
  const R = isRValid ? clampValue(input.coilResistanceOhms ?? 10, 0.01, 1e6) : 10;
  const dt = isDtValid ? clampValue(input.deltaTimeSeconds ?? 0.1, 1e-5, 3600) : 0.1;

  let initialFluxWb = 0;
  let finalFluxWb = 0;
  let deltaFluxWb = 0;
  let fluxRateOfChangeWbPerSec = 0;

  const degToRad = Math.PI / 180;
  const B1 = Number.isFinite(input.initialFieldTesla)
    ? clampValue(input.initialFieldTesla as number, -50, 50)
    : 0.5;
  const B2 = Number.isFinite(input.finalFieldTesla)
    ? clampValue(input.finalFieldTesla as number, -50, 50)
    : B1;
  const theta1Rad =
    (Number.isFinite(input.initialAngleDeg) ? (input.initialAngleDeg as number) : 0) * degToRad;
  const theta2Rad =
    (Number.isFinite(input.finalAngleDeg)
      ? (input.finalAngleDeg as number)
      : input.initialAngleDeg ?? 0) * degToRad;

  if (mode === 'moving_magnet') {
    const pole = input.magnetPoleFacingCoil ?? 'N';
    const poleSign = pole === 'N' ? 1 : -1;
    const vMag = Number.isFinite(input.magnetVelocityMps)
      ? clampValue(input.magnetVelocityMps as number, -20, 20)
      : 0;
    const z1 = Number.isFinite(input.magnetDistanceMeters)
      ? clampValue(input.magnetDistanceMeters as number, 0.02, 2.0)
      : 0.12;
    const B0 = Number.isFinite(input.magnetSurfaceFieldTesla)
      ? clampValue(input.magnetSurfaceFieldTesla as number, 0.01, 5.0)
      : 0.8;
    // Axial dipole field model B(z) = poleSign * B0 * (d0 / z)³ with characteristic length d0 = 0.06 m
    const d0 = 0.06;
    const z2 = clampValue(z1 - vMag * dt, 0.02, 2.5);
    const B_at_z1 = poleSign * B0 * Math.pow(d0 / z1, 3);
    const B_at_z2 = poleSign * B0 * Math.pow(d0 / z2, 3);
    initialFluxWb = B_at_z1 * A;
    finalFluxWb = B_at_z2 * A;
    deltaFluxWb = finalFluxWb - initialFluxWb;
    fluxRateOfChangeWbPerSec = Math.abs(vMag) < 1e-9 ? 0 : deltaFluxWb / dt;
  } else {
    initialFluxWb = B1 * A * Math.cos(theta1Rad);
    finalFluxWb = B2 * A * Math.cos(theta2Rad);
    deltaFluxWb = finalFluxWb - initialFluxWb;
    fluxRateOfChangeWbPerSec = deltaFluxWb / dt;
  }

  // AC Generator calculations
  let omega = 0;
  if (input.generatorFrequencyHz !== undefined && Number.isFinite(input.generatorFrequencyHz)) {
    omega = 2 * Math.PI * Math.max(0, input.generatorFrequencyHz);
  } else if (
    input.angularFrequencyRadPerSec !== undefined &&
    Number.isFinite(input.angularFrequencyRadPerSec)
  ) {
    omega = Math.max(0, input.angularFrequencyRadPerSec);
  } else {
    omega = 2 * Math.PI * 50; // default 50 Hz
  }

  const genFreqHz = omega / (2 * Math.PI);
  const genPeriodSec = genFreqHz > 1e-9 ? 1 / genFreqHz : 0;
  const phi0 = Number.isFinite(input.initialPhaseRad) ? (input.initialPhaseRad as number) : 0;
  const tSec = Number.isFinite(input.timeSeconds) ? Math.max(0, input.timeSeconds as number) : 0;
  const B_gen = Math.abs(B1);
  const generatorPeakFluxWb = B_gen * A;
  const generatorPeakEmfVolts = N * B_gen * A * omega;
  const generatorRmsEmfVolts = generatorPeakEmfVolts / Math.SQRT2;
  const phaseAtT = omega * tSec + phi0;
  const generatorInstantaneousFluxWb = generatorPeakFluxWb * Math.cos(phaseAtT);
  const generatorInstantaneousEmfVolts = generatorPeakEmfVolts * Math.sin(phaseAtT);
  const generatorInstantaneousCurrentAmps = generatorInstantaneousEmfVolts / R;

  if (mode === 'ac_generator') {
    // In AC generator mode, instantaneous rate of change at t is dΦ/dt = -B*A*ω*sin(ωt + φ_0)
    fluxRateOfChangeWbPerSec = -B_gen * A * omega * Math.sin(phaseAtT);
    initialFluxWb = generatorPeakFluxWb * Math.cos(phi0);
    finalFluxWb = generatorInstantaneousFluxWb;
    deltaFluxWb = finalFluxWb - initialFluxWb;
  }

  const inducedEmfVolts = -N * fluxRateOfChangeWbPerSec;
  const inducedEmfMagnitudeVolts = Math.abs(inducedEmfVolts);
  const inducedCurrentAmps = inducedEmfVolts / R;
  const inducedCurrentMagnitudeAmps = Math.abs(inducedCurrentAmps);
  const inducedChargeCoulombs = (N * Math.abs(deltaFluxWb)) / R;
  const thermalPowerWatts = (inducedEmfVolts * inducedEmfVolts) / R;

  // Lenz's law physical classification:
  // Compare magnitude of flux |Φ_2| vs |Φ_1| (or sign of Φ * dΦ/dt)
  let lenzOppositionMode: LenzOppositionMode = 'zero_change_no_induction';
  let lenzInducedFieldRelativeToExternal: 'antiparallel' | 'parallel' | 'none' = 'none';
  let lenzCurrentSenseViewer: 'counter_clockwise' | 'clockwise' | 'none' = 'none';
  let lenzExplanationVi =
    'Từ thông Φ không biến thiên (dΦ/dt = 0) ⇒ Suất điện động cảm ứng e_c = 0 V, không có dòng điện cảm ứng.';

  if (Math.abs(fluxRateOfChangeWbPerSec) > 1e-9) {
    const absPhi1 = Math.abs(initialFluxWb);
    const absPhi2 = Math.abs(finalFluxWb);
    const isFieldSignReversed =
      mode !== 'ac_generator' && initialFluxWb * finalFluxWb < -1e-12;
    const isFluxMagnitudeIncreasing =
      mode === 'ac_generator'
        ? generatorInstantaneousFluxWb * fluxRateOfChangeWbPerSec > 0
        : absPhi2 > absPhi1 + 1e-12 || (absPhi1 < 1e-12 && absPhi2 > 1e-12);

    if (isFieldSignReversed) {
      lenzOppositionMode =
        absPhi2 >= absPhi1 ? 'opposes_external_field' : 'reinforces_external_field';
      lenzInducedFieldRelativeToExternal =
        absPhi2 >= absPhi1 ? 'antiparallel' : 'parallel';
      lenzExplanationVi =
        'Định luật Lenz (Đảo chiều từ trường): Từ thông Φ đổi dấu qua 0 (từ Φ₁ sang Φ₂ ngược chiều) ⇒ Từ trường cảm ứng B⃗_c luôn ngược chiều với độ biến thiên từ thông ΔΦ⃗ (cùng chiều Φ₁ ban đầu và ngược chiều Φ₂ lúc sau).';
    } else if (isFluxMagnitudeIncreasing) {
      lenzOppositionMode = 'opposes_external_field';
      lenzInducedFieldRelativeToExternal = 'antiparallel';
      lenzExplanationVi =
        'Định luật Lenz: Độ lớn từ thông |Φ| qua mạch ĐANG TĂNG ⇒ Từ trường cảm ứng B⃗_c ngược chiều với từ trường ngoài B⃗ để chống lại sự tăng từ thông.';
    } else {
      lenzOppositionMode = 'reinforces_external_field';
      lenzInducedFieldRelativeToExternal = 'parallel';
      lenzExplanationVi =
        'Định luật Lenz: Độ lớn từ thông |Φ| qua mạch ĐANG GIẢM ⇒ Từ trường cảm ứng B⃗_c cùng chiều với từ trường ngoài B⃗ để chống lại sự giảm từ thông.';
    }

    // Conventional viewer sense (looking along +n̂): if e_c > 0 -> counter-clockwise, if e_c < 0 -> clockwise
    lenzCurrentSenseViewer = inducedEmfVolts > 0 ? 'counter_clockwise' : 'clockwise';
  }

  return {
    isInputValid,
    mode,
    turnsN: N,
    coilAreaM2: A,
    coilResistanceOhms: R,
    initialFluxWb,
    finalFluxWb,
    deltaFluxWb,
    deltaTimeSeconds: dt,
    fluxRateOfChangeWbPerSec,
    inducedEmfVolts,
    inducedEmfMagnitudeVolts,
    inducedCurrentAmps,
    inducedCurrentMagnitudeAmps,
    inducedChargeCoulombs,
    thermalPowerWatts,
    lenzOppositionMode,
    lenzInducedFieldRelativeToExternal,
    lenzCurrentSenseViewer,
    lenzExplanationVi,
    generatorOmegaRadPerSec: omega,
    generatorFrequencyHz: genFreqHz,
    generatorPeriodSeconds: genPeriodSec,
    generatorPeakFluxWb,
    generatorPeakEmfVolts,
    generatorRmsEmfVolts,
    generatorInstantaneousFluxWb,
    generatorInstantaneousEmfVolts,
    generatorInstantaneousCurrentAmps,
  };
}

/**
 * Experiment #32 (exp_planned_g12_ac_rlc_circuit):
 * Alternating Current & Series RLC Circuit Lab
 *
 * Formulas:
 * - Instantaneous voltage & current:
 *   u(t) = U_0 * cos(ωt + φ_u),   i(t) = I_0 * cos(ωt + φ_i)
 * - RMS values: U = U_0 / sqrt(2),  I = I_0 / sqrt(2)
 * - Reactances & Impedance:
 *   Z_L = ω * L = 2πf * L
 *   Z_C = 1 / (ω * C) = 1 / (2πf * C)
 *   Z = sqrt(R² + (Z_L - Z_C)²)
 * - Phase difference φ = φ_u - φ_i:
 *   tan(φ) = (Z_L - Z_C) / R,   cos(φ) = R / Z,   sin(φ) = (Z_L - Z_C) / Z
 * - Electrical Resonance:
 *   Z_L = Z_C  <=>  ω_0 = 1 / sqrt(L * C),   f_0 = 1 / (2π * sqrt(L * C))
 *   At resonance: Z = Z_min = R,  φ = 0,  cos(φ) = 1,  I_max = U / R,  P_max = U² / R
 * - Power:
 *   Active power P = U * I * cos(φ) = I² * R (W)
 *   Reactive power Q = U * I * sin(φ) = I² * (Z_L - Z_C) (var)
 *   Apparent power S = U * I = I² * Z (VA)
 */
export interface SeriesRLCInput {
  rmsVoltageV?: number; // U (V, > 0; takes precedence if provided)
  peakVoltageV?: number; // U_0 (V, > 0; used if rmsVoltageV is omitted)
  frequencyHz?: number; // f (Hz, > 0)
  angularFrequencyRadPerSec?: number; // ω (rad/s, > 0; used if frequencyHz is omitted)
  resistanceOhms: number; // R (Ω, > 0)
  inductanceHenries: number; // L (H, > 0)
  capacitanceFarads: number; // C (F, > 0)
  voltagePhaseRad?: number; // φ_u (rad, default 0)
  timeSeconds?: number; // t (s, default 0)
}

export interface SeriesRLCOutput {
  isInputValid: boolean;
  frequencyHz: number; // f (Hz)
  periodSeconds: number; // T = 1/f (s)
  angularFrequencyRadPerSec: number; // ω = 2πf (rad/s)
  rmsVoltageV: number; // U = U_0 / sqrt(2) (V)
  peakVoltageV: number; // U_0 = U * sqrt(2) (V)
  resistanceOhms: number; // R (Ω)
  inductanceHenries: number; // L (H)
  capacitanceFarads: number; // C (F)
  inductiveReactanceOhms: number; // Z_L = ωL (Ω)
  capacitiveReactanceOhms: number; // Z_C = 1/(ωC) (Ω)
  netReactanceOhms: number; // X = Z_L - Z_C (Ω)
  impedanceOhms: number; // Z = sqrt(R² + (Z_L - Z_C)²) (Ω)
  rmsCurrentAmps: number; // I = U / Z (A)
  peakCurrentAmps: number; // I_0 = U_0 / Z = I * sqrt(2) (A)
  tanPhi: number; // (Z_L - Z_C) / R
  phaseDifferenceRad: number; // φ = φ_u - φ_i = atan2(Z_L - Z_C, R) (rad)
  phaseDifferenceDeg: number; // φ in degrees (-90°..+90°)
  voltagePhaseRad: number; // φ_u (rad)
  currentPhaseRad: number; // φ_i = φ_u - φ (rad)
  circuitRegime: 'inductive' | 'capacitive' | 'resonant';
  isResonance: boolean; // |Z_L - Z_C| / R < 1e-3
  resonantAngularFrequencyRadPerSec: number; // ω_0 = 1 / sqrt(LC) (rad/s)
  resonantFrequencyHz: number; // f_0 = 1 / (2π * sqrt(LC)) (Hz)
  maxResonantRmsCurrentAmps: number; // I_max = U / R (A)
  maxResonantActivePowerWatts: number; // P_max = U² / R (W)
  qualityFactorQ: number; // Q = (1/R) * sqrt(L/C)
  rmsVoltageResistorV: number; // U_R = I * R (V)
  rmsVoltageInductorV: number; // U_L = I * Z_L (V)
  rmsVoltageCapacitorV: number; // U_C = I * Z_C (V)
  powerFactorCosPhi: number; // cos(φ) = R / Z (0..1)
  activePowerWatts: number; // P = U * I * cos(φ) = I² * R (W)
  reactivePowerVar: number; // Q = U * I * sin(φ) (var)
  apparentPowerVA: number; // S = U * I (VA)
  instantaneousVoltageV: number; // u(t) = U_0 * cos(ωt + φ_u) (V)
  instantaneousCurrentAmps: number; // i(t) = I_0 * cos(ωt + φ_i) (A)
  instantaneousPowerWatts: number; // p(t) = u(t) * i(t) (W)
}

export function calculateSeriesRLC(input: SeriesRLCInput): SeriesRLCOutput {
  const isRValid = Number.isFinite(input.resistanceOhms) && input.resistanceOhms > 0;
  const isLValid = Number.isFinite(input.inductanceHenries) && input.inductanceHenries > 0;
  const isCValid = Number.isFinite(input.capacitanceFarads) && input.capacitanceFarads > 0;
  const hasValidFreq =
    (input.frequencyHz !== undefined &&
      Number.isFinite(input.frequencyHz) &&
      input.frequencyHz > 0) ||
    (input.angularFrequencyRadPerSec !== undefined &&
      Number.isFinite(input.angularFrequencyRadPerSec) &&
      input.angularFrequencyRadPerSec > 0);
  const hasValidVoltage =
    (input.rmsVoltageV !== undefined &&
      Number.isFinite(input.rmsVoltageV) &&
      input.rmsVoltageV > 0) ||
    (input.peakVoltageV !== undefined &&
      Number.isFinite(input.peakVoltageV) &&
      input.peakVoltageV > 0);

  const isInputValid = isRValid && isLValid && isCValid && hasValidFreq && hasValidVoltage;

  const R = isRValid ? clampValue(input.resistanceOhms, 0.1, 1e6) : 100;
  const L = isLValid ? clampValue(input.inductanceHenries, 1e-6, 100) : 0.318309886;
  const C = isCValid ? clampValue(input.capacitanceFarads, 1e-12, 1) : 31.8309886e-6;

  let frequencyHz = 50;
  let omega = 2 * Math.PI * 50;
  if (
    input.frequencyHz !== undefined &&
    Number.isFinite(input.frequencyHz) &&
    input.frequencyHz > 0
  ) {
    frequencyHz = clampValue(input.frequencyHz, 0.1, 1e7);
    omega = 2 * Math.PI * frequencyHz;
  } else if (
    input.angularFrequencyRadPerSec !== undefined &&
    Number.isFinite(input.angularFrequencyRadPerSec) &&
    input.angularFrequencyRadPerSec > 0
  ) {
    omega = clampValue(input.angularFrequencyRadPerSec, 0.1, 2 * Math.PI * 1e7);
    frequencyHz = omega / (2 * Math.PI);
  }

  let rmsVoltageV = 220;
  let peakVoltageV = 220 * Math.SQRT2;
  if (
    input.rmsVoltageV !== undefined &&
    Number.isFinite(input.rmsVoltageV) &&
    input.rmsVoltageV > 0
  ) {
    rmsVoltageV = clampValue(input.rmsVoltageV, 0.1, 1e6);
    peakVoltageV = rmsVoltageV * Math.SQRT2;
  } else if (
    input.peakVoltageV !== undefined &&
    Number.isFinite(input.peakVoltageV) &&
    input.peakVoltageV > 0
  ) {
    peakVoltageV = clampValue(input.peakVoltageV, 0.1, 1e6 * Math.SQRT2);
    rmsVoltageV = peakVoltageV / Math.SQRT2;
  }

  const periodSeconds = 1 / frequencyHz;
  const ZL = omega * L;
  const ZC = 1 / (omega * C);
  const netReactanceOhms = ZL - ZC;
  const Z = Math.hypot(R, netReactanceOhms);

  const rmsCurrentAmps = rmsVoltageV / Z;
  const peakCurrentAmps = peakVoltageV / Z;

  const tanPhi = netReactanceOhms / R;
  const phaseDifferenceRad = Math.atan2(netReactanceOhms, R);
  const phaseDifferenceDeg = (phaseDifferenceRad * 180) / Math.PI;

  const phiU = Number.isFinite(input.voltagePhaseRad) ? (input.voltagePhaseRad as number) : 0;
  const phiI = phiU - phaseDifferenceRad;

  const isResonance = Math.abs(netReactanceOhms) / R < 1e-3;
  let circuitRegime: SeriesRLCOutput['circuitRegime'] = 'resonant';
  if (!isResonance) {
    circuitRegime = ZL > ZC ? 'inductive' : 'capacitive';
  }

  const resonantAngularFrequencyRadPerSec = 1 / Math.sqrt(L * C);
  const resonantFrequencyHz = resonantAngularFrequencyRadPerSec / (2 * Math.PI);
  const maxResonantRmsCurrentAmps = rmsVoltageV / R;
  const maxResonantActivePowerWatts = (rmsVoltageV * rmsVoltageV) / R;
  const qualityFactorQ = (1 / R) * Math.sqrt(L / C);

  const rmsVoltageResistorV = rmsCurrentAmps * R;
  const rmsVoltageInductorV = rmsCurrentAmps * ZL;
  const rmsVoltageCapacitorV = rmsCurrentAmps * ZC;

  const powerFactorCosPhi = R / Z;
  const sinPhi = netReactanceOhms / Z;
  const activePowerWatts = rmsVoltageV * rmsCurrentAmps * powerFactorCosPhi;
  const reactivePowerVar = rmsVoltageV * rmsCurrentAmps * sinPhi;
  const apparentPowerVA = rmsVoltageV * rmsCurrentAmps;

  const tSec = Number.isFinite(input.timeSeconds) ? (input.timeSeconds as number) : 0;
  const instantaneousVoltageV = peakVoltageV * Math.cos(omega * tSec + phiU);
  const instantaneousCurrentAmps = peakCurrentAmps * Math.cos(omega * tSec + phiI);
  const instantaneousPowerWatts = instantaneousVoltageV * instantaneousCurrentAmps;

  return {
    isInputValid,
    frequencyHz,
    periodSeconds,
    angularFrequencyRadPerSec: omega,
    rmsVoltageV,
    peakVoltageV,
    resistanceOhms: R,
    inductanceHenries: L,
    capacitanceFarads: C,
    inductiveReactanceOhms: ZL,
    capacitiveReactanceOhms: ZC,
    netReactanceOhms,
    impedanceOhms: Z,
    rmsCurrentAmps,
    peakCurrentAmps,
    tanPhi,
    phaseDifferenceRad,
    phaseDifferenceDeg,
    voltagePhaseRad: phiU,
    currentPhaseRad: phiI,
    circuitRegime,
    isResonance,
    resonantAngularFrequencyRadPerSec,
    resonantFrequencyHz,
    maxResonantRmsCurrentAmps,
    maxResonantActivePowerWatts,
    qualityFactorQ,
    rmsVoltageResistorV,
    rmsVoltageInductorV,
    rmsVoltageCapacitorV,
    powerFactorCosPhi,
    activePowerWatts,
    reactivePowerVar,
    apparentPowerVA,
    instantaneousVoltageV,
    instantaneousCurrentAmps,
    instantaneousPowerWatts,
  };
}

/**
 * Experiment #33 (exp_planned_g12_nuclear_decay):
 * Nuclear Structure, Mass Defect, Binding Energy & Radioactive Decay Law
 *
 * Formulas:
 * - Nucleon composition: Mass number A = Z + N => Neutron number N = A - Z
 * - Mass defect: Δm = Z * m_p + (A - Z) * m_n - m_X (amu)
 * - Binding energy: W_lk = Δm * c² = Δm * 931.5 (MeV)
 * - Specific binding energy (per nucleon): ε = W_lk / A (MeV/nucleon)
 * - Radioactive decay law:
 *   λ = ln(2) / T_1/2 ,   τ = 1 / λ = T_1/2 / ln(2)
 *   N(t) = N_0 * 2^(-t / T_1/2) = N_0 * e^(-λ * t)
 *   ΔN(t) = N_0 - N(t) = N_0 * (1 - 2^(-t / T_1/2))
 *   Activity: H(t) = λ * N(t) = H_0 * 2^(-t / T_1/2) (Bq)
 * - Decay modes & Conservation of A and Z:
 *   + Alpha (α = ⁴₂He):  ᴬ_Z X -> ᴬ⁻⁴_{Z-2} Y + ⁴₂He
 *   + Beta minus (β⁻ = ⁰_{-1}e):  ᴬ_Z X -> ᴬ_{Z+1} Y + ⁰_{-1}e + ν̄_e
 *   + Beta plus (β⁺ = ⁰_{+1}e):  ᴬ_Z X -> ᴬ_{Z-1} Y + ⁰_{+1}e + ν_e
 *   + Electron capture (EC):  ᴬ_Z X + ⁰_{-1}e -> ᴬ_{Z-1} Y + ν_e
 *   + Gamma (γ = ⁰₀γ):  ᴬ_Z X* -> ᴬ_Z X + γ
 */
export type NuclearDecayMode =
  | 'alpha'
  | 'beta_minus'
  | 'beta_plus'
  | 'electron_capture'
  | 'gamma'
  | 'stable';
export type NuclidePresetId =
  | 'C-14'
  | 'I-131'
  | 'Po-210'
  | 'Co-60'
  | 'Na-22'
  | 'Tc-99m'
  | 'U-238'
  | 'He-4'
  | 'Fe-56'
  | 'custom';

export interface NuclidePresetSpec {
  id: Exclude<NuclidePresetId, 'custom'>;
  symbol: string;
  nameVi: string;
  atomicNumberZ: number;
  massNumberA: number;
  nuclearMassAmu: number; // bare nuclear mass m_X (amu)
  halfLifeValue: number; // T_1/2 in halfLifeUnit (Infinity if stable)
  halfLifeUnit: 'seconds' | 'hours' | 'days' | 'years';
  halfLifeSeconds: number;
  decayMode: NuclearDecayMode;
  daughterSymbol: string;
  applicationVi: string;
}

export const NUCLIDE_PRESETS: Record<Exclude<NuclidePresetId, 'custom'>, NuclidePresetSpec> = {
  'C-14': {
    id: 'C-14',
    symbol: '¹⁴₆C',
    nameVi: 'Carbon-14 (Định tuổi khảo cổ)',
    atomicNumberZ: 6,
    massNumberA: 14,
    nuclearMassAmu: 13.99995,
    halfLifeValue: 5730,
    halfLifeUnit: 'years',
    halfLifeSeconds: 5730 * 365.25 * 86400,
    decayMode: 'beta_minus',
    daughterSymbol: '¹⁴₇N',
    applicationVi: 'Định tuổi cổ vật, hóa thạch hữu cơ (đến ~50.000 năm).',
  },
  'I-131': {
    id: 'I-131',
    symbol: '¹³¹₅₃I',
    nameVi: 'Iodine-131 (Chẩn đoán & điều trị tuyến giáp)',
    atomicNumberZ: 53,
    massNumberA: 131,
    nuclearMassAmu: 130.87705,
    halfLifeValue: 8.02,
    halfLifeUnit: 'days',
    halfLifeSeconds: 8.02 * 86400,
    decayMode: 'beta_minus',
    daughterSymbol: '¹³¹₅₄Xe',
    applicationVi: 'Đồng vị đánh dấu phóng xạ trong y học hạt nhân (tuyến giáp).',
  },
  'Po-210': {
    id: 'Po-210',
    symbol: '²¹⁰₈₄Po',
    nameVi: 'Polonium-210 (Phân rã hạt α chuẩn SGK)',
    atomicNumberZ: 84,
    massNumberA: 210,
    nuclearMassAmu: 209.93678,
    halfLifeValue: 138.376,
    halfLifeUnit: 'days',
    halfLifeSeconds: 138.376 * 86400,
    decayMode: 'alpha',
    daughterSymbol: '²⁰⁶₈₂Pb',
    applicationVi: 'Bài toán chuẩn SGK Vật lí 12 về phân rã α tạo hạt nhân chì bền ²⁰⁶₈₂Pb.',
  },
  'Co-60': {
    id: 'Co-60',
    symbol: '⁶⁰₂₇Co',
    nameVi: 'Cobalt-60 (Xạ trị & kiểm tra khuyết tật công nghiệp)',
    atomicNumberZ: 27,
    massNumberA: 60,
    nuclearMassAmu: 59.91901,
    halfLifeValue: 5.2714,
    halfLifeUnit: 'years',
    halfLifeSeconds: 5.2714 * 365.25 * 86400,
    decayMode: 'beta_minus',
    daughterSymbol: '⁶⁰₂₈Ni',
    applicationVi: 'Nguồn phát tia γ sau phân rã β⁻ dùng trong xạ trị và chiếu xạ thực phẩm.',
  },
  'Na-22': {
    id: 'Na-22',
    symbol: '²²₁₁Na',
    nameVi: 'Sodium-22 (Phân rã Positron β⁺ trong chụp PET)',
    atomicNumberZ: 11,
    massNumberA: 22,
    nuclearMassAmu: 21.994437,
    halfLifeValue: 2.602,
    halfLifeUnit: 'years',
    halfLifeSeconds: 2.602 * 365.25 * 86400,
    decayMode: 'beta_plus',
    daughterSymbol: '²²₁₀Ne',
    applicationVi: 'Nguồn phát positron β⁺ tiêu biểu minh họa bảo toàn điện tích và số khối.',
  },
  'Tc-99m': {
    id: 'Tc-99m',
    symbol: '⁹⁹ᵐ₄₃Tc',
    nameVi: 'Technetium-99m (Đồng vị phát tia γ chẩn đoán SPECT)',
    atomicNumberZ: 43,
    massNumberA: 99,
    nuclearMassAmu: 98.88235,
    halfLifeValue: 6.01,
    halfLifeUnit: 'hours',
    halfLifeSeconds: 6.01 * 3600,
    decayMode: 'gamma',
    daughterSymbol: '⁹⁹₄₃Tc',
    applicationVi: 'Chuyển mức đồng phân phát photon γ thuần túy (không đổi Z, A), chu kỳ bán rã ngắn.',
  },
  'U-238': {
    id: 'U-238',
    symbol: '²³⁸₉₂U',
    nameVi: 'Uranium-238 (Định tuổi địa chất Trái Đất)',
    atomicNumberZ: 92,
    massNumberA: 238,
    nuclearMassAmu: 238.0003,
    halfLifeValue: 4.468e9,
    halfLifeUnit: 'years',
    halfLifeSeconds: 4.468e9 * 365.25 * 86400,
    decayMode: 'alpha',
    daughterSymbol: '²³⁴₉₀Th',
    applicationVi: 'Chuỗi phân rã phóng xạ tự nhiên và định tuổi đá địa chất hàng tỉ năm.',
  },
  'He-4': {
    id: 'He-4',
    symbol: '⁴₂He',
    nameVi: 'Helium-4 (Hạt α bền vững)',
    atomicNumberZ: 2,
    massNumberA: 4,
    nuclearMassAmu: 4.001506,
    halfLifeValue: Number.POSITIVE_INFINITY,
    halfLifeUnit: 'years',
    halfLifeSeconds: Number.POSITIVE_INFINITY,
    decayMode: 'stable',
    daughterSymbol: '⁴₂He (Bền)',
    applicationVi: 'Hạt nhân nhẹ rất bền với năng lượng liên kết riêng ≈ 7.07 MeV/nucleon.',
  },
  'Fe-56': {
    id: 'Fe-56',
    symbol: '⁵⁶₂₆Fe',
    nameVi: 'Iron-56 (Đỉnh bền vững hạt nhân)',
    atomicNumberZ: 26,
    massNumberA: 56,
    nuclearMassAmu: 55.92067,
    halfLifeValue: Number.POSITIVE_INFINITY,
    halfLifeUnit: 'years',
    halfLifeSeconds: Number.POSITIVE_INFINITY,
    decayMode: 'stable',
    daughterSymbol: '⁵⁶₂₆Fe (Bền)',
    applicationVi: 'Hạt nhân có năng lượng liên kết riêng lớn nhất (≈ 8.79 MeV/nucleon).',
  },
};

export interface NuclearDecayInput {
  presetId?: NuclidePresetId;
  atomicNumberZ?: number; // Z (>= 1)
  massNumberA?: number; // A (>= Z)
  nuclearMassAmu?: number; // m_X (amu)
  decayMode?: NuclearDecayMode;
  halfLifeValue?: number; // T_1/2 (> 0, in same unit as elapsedTime)
  halfLifeSeconds?: number; // optional explicit T_1/2 in seconds for activity H(t) in Bq
  initialNucleiCount?: number; // N_0 (> 0)
  initialMassGrams?: number; // m_0 (g, > 0; if provided, N_0 can also be derived or tracked alongside)
  elapsedTime?: number; // t (>= 0, in same unit as halfLifeValue)
  statisticalEnsembleSize?: number; // M (e.g. 200..2000 nuclei for Monte Carlo realization)
  randomSeed?: number; // deterministic seed for reproducible statistical realization
}

export interface NuclearDecayOutput {
  isEducationalSafetyModel: true;
  isInputValid: boolean;
  presetId: NuclidePresetId;
  parentSymbol: string;
  atomicNumberZ: number; // Z
  massNumberA: number; // A
  neutronNumberN: number; // N = A - Z
  nuclearMassAmu: number; // m_X (u)
  constituentNucleonsMassAmu: number; // Z*m_p + N*m_n (u)
  massDefectAmu: number; // Δm (u)
  massDefectKg: number; // Δm (kg)
  bindingEnergyMeV: number; // W_lk = Δm * 931.5 (MeV)
  bindingEnergyJoules: number; // W_lk (J)
  bindingEnergyPerNucleonMeV: number; // ε = W_lk / A (MeV/nucleon)
  decayMode: NuclearDecayMode;
  daughterAtomicNumberZ: number;
  daughterMassNumberA: number;
  daughterNeutronNumberN: number;
  emittedParticleSymbol: string;
  emittedParticleZ: number;
  emittedParticleA: number;
  decayEquationText: string;
  isNucleonNumberConserved: boolean; // A_parent === A_daughter + A_emitted
  isChargeConserved: boolean; // Z_parent === Z_daughter + Z_emitted
  halfLifeValue: number; // T_1/2
  elapsedTime: number; // t
  elapsedHalfLives: number; // t / T_1/2
  decayConstantLambdaPerUnit: number; // λ = ln(2) / T_1/2
  decayConstantLambdaPerSec: number; // λ_s = ln(2) / T_1/2(s) (s⁻¹)
  meanLifetimeTau: number; // τ = 1 / λ = T_1/2 / ln(2)
  initialNucleiCount: number; // N_0
  remainingFraction: number; // N(t) / N_0 = 2^(-t / T_1/2)
  decayedFraction: number; // ΔN(t) / N_0 = 1 - 2^(-t / T_1/2)
  remainingNucleiDeterministic: number; // N(t) = N_0 * 2^(-t / T_1/2)
  decayedNucleiDeterministic: number; // ΔN(t) = N_0 - N(t)
  initialMassGrams: number; // m_0 (g)
  remainingMassGrams: number; // m(t) = m_0 * 2^(-t / T_1/2) (g)
  decayedMassGrams: number; // Δm_sample(t) = m_0 - m(t) (g)
  initialActivityBq: number; // H_0 = λ_s * N_0 (Bq)
  currentActivityBq: number; // H(t) = λ_s * N(t) (Bq)
  statisticalEnsembleSize: number;
  statisticalExpectedRemaining: number; // M * 2^(-t / T_1/2)
  statisticalRealizedRemaining: number; // integer count from binomial realization with survival prob p = 2^(-t / T_1/2)
  statisticalRelativeDeviationPercent: number;
  massConventionNoteVi: string;
}

export function calculateNuclearDecay(input: NuclearDecayInput): NuclearDecayOutput {
  const presetId: NuclidePresetId = input.presetId ?? 'Po-210';
  const basePreset =
    presetId !== 'custom' && NUCLIDE_PRESETS[presetId]
      ? NUCLIDE_PRESETS[presetId]
      : NUCLIDE_PRESETS['Po-210'];

  const rawZ = input.atomicNumberZ ?? basePreset.atomicNumberZ;
  const rawA = input.massNumberA ?? basePreset.massNumberA;
  const rawT12 = input.halfLifeValue ?? basePreset.halfLifeValue;
  const rawT = input.elapsedTime ?? 0;
  const rawN0 = input.initialNucleiCount ?? 1e12;

  const isZValid = Number.isFinite(rawZ) && rawZ >= 1;
  const isAValid = Number.isFinite(rawA) && rawA >= rawZ;
  const isT12Valid = (Number.isFinite(rawT12) && rawT12 > 0) || rawT12 === Number.POSITIVE_INFINITY;
  const isTimeValid = Number.isFinite(rawT) && rawT >= 0;
  const isN0Valid = Number.isFinite(rawN0) && rawN0 > 0;
  const isInputValid = isZValid && isAValid && isT12Valid && isTimeValid && isN0Valid;

  const Z = isZValid ? Math.round(clampValue(rawZ, 1, 118)) : basePreset.atomicNumberZ;
  const A = isAValid ? Math.round(clampValue(rawA, Z, 300)) : Math.max(Z, basePreset.massNumberA);
  const N = A - Z;

  const constituentNucleonsMassAmu =
    Z * GRADE12_CONSTANTS.PROTON_MASS_AMU + N * GRADE12_CONSTANTS.NEUTRON_MASS_AMU;

  let nuclearMassAmu: number;
  if (
    input.nuclearMassAmu !== undefined &&
    Number.isFinite(input.nuclearMassAmu) &&
    input.nuclearMassAmu > 0
  ) {
    nuclearMassAmu = input.nuclearMassAmu;
  } else if (presetId !== 'custom' && Z === basePreset.atomicNumberZ && A === basePreset.massNumberA) {
    nuclearMassAmu = basePreset.nuclearMassAmu;
  } else {
    // Semi-empirical typical ~8.0 MeV/nucleon mass defect fallback for custom (Z, A)
    const approxDefectAmu = (A * 8.0) / GRADE12_CONSTANTS.AMU_TO_MEV;
    nuclearMassAmu = Math.max(0.5, constituentNucleonsMassAmu - approxDefectAmu);
  }

  const massDefectAmu = Math.max(0, constituentNucleonsMassAmu - nuclearMassAmu);
  const massDefectKg = massDefectAmu * GRADE12_CONSTANTS.AMU_TO_KG;
  const bindingEnergyMeV = massDefectAmu * GRADE12_CONSTANTS.AMU_TO_MEV;
  const bindingEnergyJoules = bindingEnergyMeV * GRADE12_CONSTANTS.MEV_TO_JOULES;
  const bindingEnergyPerNucleonMeV = A > 0 ? bindingEnergyMeV / A : 0;

  let decayMode: NuclearDecayMode = input.decayMode ?? basePreset.decayMode;
  // Physical guard: alpha decay requires Z >= 3 and A >= 5; beta_plus and electron_capture require Z >= 2
  if (decayMode === 'alpha' && (Z < 3 || A < 5)) {
    decayMode = 'stable';
  } else if ((decayMode === 'beta_plus' || decayMode === 'electron_capture') && Z < 2) {
    decayMode = 'stable';
  }

  let daughterZ = Z;
  let daughterA = A;
  let emittedParticleSymbol = '—';
  let emittedZ = 0;
  let emittedA = 0;
  const parentSym = presetId !== 'custom' ? basePreset.symbol : `^${A}_${Z}X`;
  const daughterSym =
    presetId !== 'custom' && decayMode === basePreset.decayMode ? basePreset.daughterSymbol : '';

  if (decayMode === 'alpha') {
    daughterZ = Z - 2;
    daughterA = A - 4;
    emittedZ = 2;
    emittedA = 4;
    emittedParticleSymbol = '⁴₂He (α)';
  } else if (decayMode === 'beta_minus') {
    daughterZ = Z + 1;
    daughterA = A;
    emittedZ = -1;
    emittedA = 0;
    emittedParticleSymbol = '⁰₋₁e (β⁻) + ν̄ₑ';
  } else if (decayMode === 'beta_plus') {
    daughterZ = Z - 1;
    daughterA = A;
    emittedZ = 1;
    emittedA = 0;
    emittedParticleSymbol = '⁰₊₁e (β⁺) + νₑ';
  } else if (decayMode === 'electron_capture') {
    // Orbital electron capture: ^A_Z X + ^0_-1 e -> ^A_{Z-1} Y + ν_e
    // Net nuclear charge decreases by 1 (absorbed electron Z_e = -1 <=> ΔZ_parent_to_daughter = +1)
    daughterZ = Z - 1;
    daughterA = A;
    emittedZ = 1; // Z_parent (Z) = Z_daughter (Z - 1) - Z_absorbed (-1) = (Z - 1) + 1
    emittedA = 0;
    emittedParticleSymbol = 'νₑ (Bắt electron quỹ đạo ⁰₋₁e)';
  } else if (decayMode === 'gamma') {
    daughterZ = Z;
    daughterA = A;
    emittedZ = 0;
    emittedA = 0;
    emittedParticleSymbol = '⁰₀γ (Photon tia gamma)';
  }

  const daughterN = daughterA - daughterZ;
  const isNucleonNumberConserved = A === daughterA + emittedA;
  const isChargeConserved = Z === daughterZ + emittedZ;

  const formattedDaughter = daughterSym || `^${daughterA}_${daughterZ}Y`;
  const decayEquationText =
    decayMode === 'stable'
      ? `${parentSym} (Hạt nhân bền, không tự phân rã)`
      : decayMode === 'electron_capture'
        ? `${parentSym} + ⁰₋₁e → ${formattedDaughter} + νₑ`
        : `${parentSym} → ${formattedDaughter} + ${emittedParticleSymbol}`;

  const halfLifeValue = isT12Valid
    ? rawT12 === Number.POSITIVE_INFINITY
      ? Number.POSITIVE_INFINITY
      : clampValue(rawT12, 1e-6, 1e15)
    : basePreset.halfLifeValue;
  const elapsedTime = isTimeValid ? clampValue(rawT, 0, 1e15) : 0;

  let elapsedHalfLives = 0;
  let decayConstantLambdaPerUnit = 0;
  let decayConstantLambdaPerSec = 0;
  let meanLifetimeTau = Number.POSITIVE_INFINITY;
  let remainingFraction = 1.0;

  if (decayMode !== 'stable' && Number.isFinite(halfLifeValue) && halfLifeValue > 0) {
    elapsedHalfLives = elapsedTime / halfLifeValue;
    decayConstantLambdaPerUnit = Math.LN2 / halfLifeValue;
    meanLifetimeTau = halfLifeValue / Math.LN2;
    remainingFraction = Math.pow(2, -elapsedHalfLives);

    const halfLifeSec =
      input.halfLifeSeconds !== undefined &&
      Number.isFinite(input.halfLifeSeconds) &&
      input.halfLifeSeconds > 0
        ? input.halfLifeSeconds
        : presetId !== 'custom' && Number.isFinite(basePreset.halfLifeSeconds)
          ? (halfLifeValue / basePreset.halfLifeValue) * basePreset.halfLifeSeconds
          : halfLifeValue;
    decayConstantLambdaPerSec = Math.LN2 / halfLifeSec;
  }

  const decayedFraction = 1 - remainingFraction;
  const N0 = isN0Valid ? clampValue(rawN0, 1, 1e30) : 1e12;
  const remainingNucleiDeterministic = N0 * remainingFraction;
  const decayedNucleiDeterministic = N0 * decayedFraction;

  const initialMassGrams =
    input.initialMassGrams !== undefined &&
    Number.isFinite(input.initialMassGrams) &&
    input.initialMassGrams > 0
      ? clampValue(input.initialMassGrams, 1e-12, 1e9)
      : (N0 / GRADE12_CONSTANTS.AVOGADRO_NA) * A;
  const remainingMassGrams = initialMassGrams * remainingFraction;
  const decayedMassGrams = initialMassGrams * decayedFraction;

  const initialActivityBq = decayConstantLambdaPerSec * N0;
  const currentActivityBq = decayConstantLambdaPerSec * remainingNucleiDeterministic;

  // Deterministic pseudo-random binomial realization of M nuclei to contrast stochastic vs continuous decay
  const M = Math.round(clampValue(input.statisticalEnsembleSize ?? 400, 20, 5000));
  const expectedM = M * remainingFraction;
  let seed = Math.round(
    (input.randomSeed ?? 137) + Z * 31 + A * 17 + Math.round(elapsedHalfLives * 100)
  );
  let survivedCount = 0;
  for (let i = 0; i < M; i++) {
    // LCG deterministic PRNG in [0, 1)
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const u = seed / 4294967296;
    if (u < remainingFraction) {
      survivedCount++;
    }
  }
  const statisticalRelativeDeviationPercent =
    expectedM > 1e-6 ? (Math.abs(survivedCount - expectedM) / expectedM) * 100 : 0;

  return {
    isEducationalSafetyModel: true,
    isInputValid,
    presetId,
    parentSymbol: parentSym,
    atomicNumberZ: Z,
    massNumberA: A,
    neutronNumberN: N,
    nuclearMassAmu,
    constituentNucleonsMassAmu,
    massDefectAmu,
    massDefectKg,
    bindingEnergyMeV,
    bindingEnergyJoules,
    bindingEnergyPerNucleonMeV,
    decayMode,
    daughterAtomicNumberZ: daughterZ,
    daughterMassNumberA: daughterA,
    daughterNeutronNumberN: daughterN,
    emittedParticleSymbol,
    emittedParticleZ: emittedZ,
    emittedParticleA: emittedA,
    decayEquationText,
    isNucleonNumberConserved,
    isChargeConserved,
    halfLifeValue,
    elapsedTime,
    elapsedHalfLives,
    decayConstantLambdaPerUnit,
    decayConstantLambdaPerSec,
    meanLifetimeTau,
    initialNucleiCount: N0,
    remainingFraction,
    decayedFraction,
    remainingNucleiDeterministic,
    decayedNucleiDeterministic,
    initialMassGrams,
    remainingMassGrams,
    decayedMassGrams,
    initialActivityBq,
    currentActivityBq,
    statisticalEnsembleSize: M,
    statisticalExpectedRemaining: expectedM,
    statisticalRealizedRemaining: survivedCount,
    statisticalRelativeDeviationPercent,
    massConventionNoteVi:
      'Quy ước khối lượng hạt nhân chuẩn SGK: Độ hụt khối Δm = [Z·m_p + (A - Z)·m_n] - m_X sử dụng khối lượng hạt nhân trần m_X (đã trừ Z·m_e của lớp vỏ electron nguyên tử trung hòa, bỏ qua năng lượng liên kết electron nguyên tử cỡ eV rất nhỏ so với MeV hạt nhân).',
  };
}

/**
 * Experiment #34 (exp_planned_g12_photoelectric_quantum):
 * Photoelectric Effect & Quantum Light Lab
 *
 * Formulas:
 * - Photon energy: ε = h * f = h * c / λ (J and eV)
 * - Work function: A = W_0 (J and eV)
 * - Photoelectric threshold:
 *   f_0 = W_0 / h ,   λ_0 = h * c / W_0
 * - Emission condition (Einstein's single-photon law):
 *   Emission occurs IF AND ONLY IF f >= f_0  (i.e. λ <= λ_0).
 *   If f < f_0 (λ > λ_0), NO photoelectrons are emitted and saturation current I_bh = 0,
 *   regardless of how large the light intensity is.
 * - Einstein's photoelectric equation (for f >= f_0):
 *   h * f = W_0 + K_max  =>  K_max = h * f - W_0 = (1/2) * m_e * v_max²
 * - Stopping potential U_h (or U_s):
 *   e * U_s = K_max  =>  U_s = K_max(J) / e = K_max(eV) (V)
 * - Saturation photocurrent (for f >= f_0):
 *   n_photon = P_light / (h * f) ,   I_bh = η * e * n_photon  (strictly proportional to intensity P_light at fixed f)
 */
export type PhotoelectricCathodeId = 'Cs' | 'K' | 'Na' | 'Ca' | 'Zn' | 'Cu' | 'Pt' | 'custom';

export interface PhotoelectricCathodeSpec {
  id: Exclude<PhotoelectricCathodeId, 'custom'>;
  symbol: string;
  nameVi: string;
  workFunctionEv: number; // W_0 (eV)
  thresholdBandVi: string;
  colorHex: string;
}

export const PHOTOELECTRIC_CATHODE_PRESETS: Record<
  Exclude<PhotoelectricCathodeId, 'custom'>,
  PhotoelectricCathodeSpec
> = {
  Cs: {
    id: 'Cs',
    symbol: 'Cs',
    nameVi: 'Xêzi (Cesium — Kim loại kiềm nhạy sáng khả kiến)',
    workFunctionEv: 1.9,
    thresholdBandVi: 'Ánh sáng đỏ-cam (λ₀ ≈ 653 nm)',
    colorHex: '#f59e0b',
  },
  K: {
    id: 'K',
    symbol: 'K',
    nameVi: 'Kali (Potassium — Nhạy ánh sáng lục-lam)',
    workFunctionEv: 2.26,
    thresholdBandVi: 'Ánh sáng lục (λ₀ ≈ 549 nm)',
    colorHex: '#10b981',
  },
  Na: {
    id: 'Na',
    symbol: 'Na',
    nameVi: 'Natri (Sodium — Kim loại kiềm chuẩn thí nghiệm)',
    workFunctionEv: 2.48,
    thresholdBandVi: 'Ánh sáng lam-lục (λ₀ ≈ 500 nm)',
    colorHex: '#06b6d4',
  },
  Ca: {
    id: 'Ca',
    symbol: 'Ca',
    nameVi: 'Canxi (Calcium — Kim loại kiềm thổ)',
    workFunctionEv: 2.9,
    thresholdBandVi: 'Ánh sáng tím (λ₀ ≈ 428 nm)',
    colorHex: '#8b5cf6',
  },
  Zn: {
    id: 'Zn',
    symbol: 'Zn',
    nameVi: 'Kẽm (Zinc — Chuẩn thí nghiệm Hồ quang – Tĩnh điện kế SGK)',
    workFunctionEv: 3.63,
    thresholdBandVi: 'Tử ngoại gần UV-A (λ₀ ≈ 342 nm)',
    colorHex: '#64748b',
  },
  Cu: {
    id: 'Cu',
    symbol: 'Cu',
    nameVi: 'Đồng (Copper — Chỉ gây quang điện với tia tử ngoại)',
    workFunctionEv: 4.14,
    thresholdBandVi: 'Tử ngoại UV-B (λ₀ ≈ 300 nm)',
    colorHex: '#ea580c',
  },
  Pt: {
    id: 'Pt',
    symbol: 'Pt',
    nameVi: 'Bạch kim (Platinum — Công thoát lớn)',
    workFunctionEv: 5.65,
    thresholdBandVi: 'Tử ngoại sâu UV-C (λ₀ ≈ 219 nm)',
    colorHex: '#94a3b8',
  },
};

export interface PhotoelectricEffectInput {
  cathodeId?: PhotoelectricCathodeId;
  workFunctionEv?: number; // W_0 (eV, > 0; overrides cathodeId if provided)
  wavelengthNm?: number; // λ (nm, > 0)
  frequencyHz?: number; // f (Hz, > 0; used if wavelengthNm is omitted)
  opticalPowerMilliWatts?: number; // P_opt (mW, >= 0; proportional to light intensity)
  appliedAnodeVoltageV?: number; // U_AK (V, can be negative retarding or positive accelerating)
  quantumEfficiencyEta?: number; // η (0..1, electrons emitted per photon when f >= f_0, default 0.05)
}

export interface PhotoelectricEffectOutput {
  isInputValid: boolean;
  cathodeId: PhotoelectricCathodeId;
  cathodeNameVi: string;
  workFunctionEv: number; // W_0 (eV)
  workFunctionJoules: number; // W_0 (J)
  thresholdFrequencyHz: number; // f_0 = W_0 / h (Hz)
  thresholdWavelengthMeters: number; // λ_0 = c / f_0 (m)
  thresholdWavelengthNm: number; // λ_0 (nm)
  incidentWavelengthMeters: number; // λ (m)
  incidentWavelengthNm: number; // λ (nm)
  incidentFrequencyHz: number; // f = c / λ (Hz)
  photonEnergyJoules: number; // ε = h * f (J)
  photonEnergyEv: number; // ε (eV)
  photonMomentumKgMps: number; // p = h / λ (kg·m/s)
  isAboveThreshold: boolean; // f >= f_0 (λ <= λ_0)
  isAtExactThreshold: boolean; // |f - f_0| / f_0 <= 1e-6 (hf = W_0 => K_max = 0, U_s = 0)
  maxKineticEnergyEv: number; // K_max = max(0, ε - W_0) (eV)
  maxKineticEnergyJoules: number; // K_max (J)
  stoppingPotentialVolts: number; // U_s = K_max(eV) (V, >= 0)
  maxPhotoelectronSpeedMps: number; // v_max = sqrt(2 * K_max / m_e) (m/s)
  photoelectronDeBroglieWavelengthNm: number; // λ_e = h / (m_e * v_max) (nm, or 0 if no emission)
  opticalPowerMilliWatts: number; // P_opt (mW)
  incidentPhotonFluxPerSec: number; // Φ_ph = P_opt / ε (photons/s)
  quantumEfficiencyEta: number; // η
  saturationCurrentMicroAmps: number; // I_bh (μA; 0 if f < f_0, else η * e * Φ_ph)
  appliedAnodeVoltageV: number; // U_AK (V)
  instantaneousPhotocurrentMicroAmps: number; // I(U_AK) (μA; 0 if U_AK <= -U_s or f < f_0)
  isStoppedByRetardingPotential: boolean; // isAboveThreshold && U_AK <= -U_s
}

export function calculatePhotoelectricEffect(
  input: PhotoelectricEffectInput
): PhotoelectricEffectOutput {
  const cathodeId: PhotoelectricCathodeId = input.cathodeId ?? 'Na';
  const baseSpec =
    cathodeId !== 'custom' && PHOTOELECTRIC_CATHODE_PRESETS[cathodeId]
      ? PHOTOELECTRIC_CATHODE_PRESETS[cathodeId]
      : PHOTOELECTRIC_CATHODE_PRESETS.Na;

  const isWorkValid =
    input.workFunctionEv === undefined ||
    (Number.isFinite(input.workFunctionEv) && input.workFunctionEv > 0);
  const hasValidLambda =
    input.wavelengthNm !== undefined &&
    Number.isFinite(input.wavelengthNm) &&
    input.wavelengthNm > 0;
  const hasValidFreq =
    input.frequencyHz !== undefined &&
    Number.isFinite(input.frequencyHz) &&
    input.frequencyHz > 0;
  const isWaveValid =
    (input.wavelengthNm === undefined && input.frequencyHz === undefined) ||
    hasValidLambda ||
    hasValidFreq;
  const isPowerValid =
    input.opticalPowerMilliWatts === undefined ||
    (Number.isFinite(input.opticalPowerMilliWatts) && input.opticalPowerMilliWatts >= 0);

  const isInputValid = isWorkValid && isWaveValid && isPowerValid;

  const workFunctionEv =
    input.workFunctionEv !== undefined && isWorkValid
      ? clampValue(input.workFunctionEv, 0.5, 20.0)
      : baseSpec.workFunctionEv;

  const h = GRADE12_CONSTANTS.PLANCK_H;
  const c = GRADE12_CONSTANTS.SPEED_OF_LIGHT_C;
  const e = GRADE12_CONSTANTS.ELEMENTARY_CHARGE_E;
  const me = GRADE12_CONSTANTS.ELECTRON_MASS_KG;

  const workFunctionJoules = workFunctionEv * e;
  const thresholdFrequencyHz = workFunctionJoules / h;
  const thresholdWavelengthMeters = c / thresholdFrequencyHz;
  const thresholdWavelengthNm = thresholdWavelengthMeters * 1e9;

  let incidentWavelengthNm = 400;
  let incidentWavelengthMeters = 400e-9;
  let incidentFrequencyHz = c / incidentWavelengthMeters;

  if (hasValidLambda) {
    incidentWavelengthNm = clampValue(input.wavelengthNm as number, 10, 10000);
    incidentWavelengthMeters = incidentWavelengthNm * 1e-9;
    incidentFrequencyHz = c / incidentWavelengthMeters;
  } else if (hasValidFreq) {
    incidentFrequencyHz = clampValue(input.frequencyHz as number, 1e11, 3e17);
    incidentWavelengthMeters = c / incidentFrequencyHz;
    incidentWavelengthNm = incidentWavelengthMeters * 1e9;
  }

  const photonEnergyJoules = h * incidentFrequencyHz;
  const photonEnergyEv = photonEnergyJoules / e;
  const photonMomentumKgMps = h / incidentWavelengthMeters;

  // Threshold check with tiny floating-point tolerance
  const isAboveThreshold = photonEnergyEv >= workFunctionEv - 1e-6;
  const maxKineticEnergyEv = isAboveThreshold
    ? Math.max(0, photonEnergyEv - workFunctionEv)
    : 0;
  const isAtExactThreshold = isAboveThreshold && maxKineticEnergyEv <= 1e-5;
  const maxKineticEnergyJoules = maxKineticEnergyEv * e;
  const stoppingPotentialVolts = maxKineticEnergyEv; // since e * U_s = K_max(J) => U_s(V) = K_max(eV)
  const maxPhotoelectronSpeedMps =
    maxKineticEnergyJoules > 0 ? Math.sqrt((2 * maxKineticEnergyJoules) / me) : 0;
  const photoelectronDeBroglieWavelengthNm =
    maxPhotoelectronSpeedMps > 0 ? (h / (me * maxPhotoelectronSpeedMps)) * 1e9 : 0;

  const opticalPowerMilliWatts =
    input.opticalPowerMilliWatts !== undefined && isPowerValid
      ? clampValue(input.opticalPowerMilliWatts, 0, 10000)
      : 10;
  const opticalPowerWatts = opticalPowerMilliWatts * 1e-3;
  const incidentPhotonFluxPerSec =
    photonEnergyJoules > 0 ? opticalPowerWatts / photonEnergyJoules : 0;

  const eta = clampValue(input.quantumEfficiencyEta ?? 0.05, 0.001, 1.0);

  // Crucial quantum law: if f < f_0, saturation current is strictly 0 regardless of intensity
  const saturationCurrentAmps = isAboveThreshold ? eta * e * incidentPhotonFluxPerSec : 0;
  const saturationCurrentMicroAmps = saturationCurrentAmps * 1e6;

  const appliedAnodeVoltageV = Number.isFinite(input.appliedAnodeVoltageV)
    ? clampValue(input.appliedAnodeVoltageV as number, -15, 25)
    : 5.0;

  const isStoppedByRetardingPotential =
    isAboveThreshold && appliedAnodeVoltageV <= -stoppingPotentialVolts + 1e-9;

  let instantaneousPhotocurrentMicroAmps = 0;
  if (isAboveThreshold && !isStoppedByRetardingPotential && saturationCurrentMicroAmps > 0) {
    const vSat = 2.0; // full collection saturation around +2.0 V anode potential
    if (appliedAnodeVoltageV >= vSat) {
      instantaneousPhotocurrentMicroAmps = saturationCurrentMicroAmps;
    } else {
      const span = Math.max(1e-6, vSat + stoppingPotentialVolts);
      const normalized = clampValue(
        (appliedAnodeVoltageV + stoppingPotentialVolts) / span,
        0,
        1
      );
      // Smooth S-curve rise from -U_s to +V_sat
      instantaneousPhotocurrentMicroAmps =
        saturationCurrentMicroAmps * (1 - Math.pow(1 - normalized, 2));
    }
  }

  return {
    isInputValid,
    cathodeId,
    cathodeNameVi: cathodeId === 'custom' ? 'Kim loại tùy chỉnh' : baseSpec.nameVi,
    workFunctionEv,
    workFunctionJoules,
    thresholdFrequencyHz,
    thresholdWavelengthMeters,
    thresholdWavelengthNm,
    incidentWavelengthMeters,
    incidentWavelengthNm,
    incidentFrequencyHz,
    photonEnergyJoules,
    photonEnergyEv,
    photonMomentumKgMps,
    isAboveThreshold,
    isAtExactThreshold,
    maxKineticEnergyEv,
    maxKineticEnergyJoules,
    stoppingPotentialVolts,
    maxPhotoelectronSpeedMps,
    photoelectronDeBroglieWavelengthNm,
    opticalPowerMilliWatts,
    incidentPhotonFluxPerSec,
    quantumEfficiencyEta: eta,
    saturationCurrentMicroAmps,
    appliedAnodeVoltageV,
    instantaneousPhotocurrentMicroAmps,
    isStoppedByRetardingPotential,
  };
}

/**
 * Specialized Topic 12.1 (spec_12_1_ac_applications):
 * Alternating-Current Applications: Ideal & Practical Transformer, High-Voltage Power Transmission & Loss Reduction
 *
 * Formulas:
 * 1) Transformer:
 *    - Transformation ratio: k = N_2 / N_1
 *    - Ideal open-circuit voltage relation: U_2 / U_1 = N_2 / N_1  =>  U_2,ideal = U_1 * (N_2 / N_1)
 *    - Ideal current relation (efficiency η = 100%): I_1,ideal / I_2 = N_2 / N_1  (since P_1 = P_2)
 *    - Practical transformer with core (hysteresis + eddy current) and copper (I²R) losses (efficiency η < 100%):
 *      P_2 = U_2 * I_2 * cos(φ_load) ,   P_1 = P_2 / η ,   ΔP_transformer = P_1 - P_2
 * 2) High-Voltage Power Transmission Line:
 *    - Transmitted active power P_tx at sending voltage U_tx and power factor cos(φ) over line resistance R_line:
 *      I_line = P_tx / (U_tx * cos(φ))
 *      ΔU_line = I_line * R_line
 *      ΔP_loss = I_line² * R_line = (P_tx² * R_line) / (U_tx² * cos²(φ))
 *    - Stepping up sending voltage by factor M (U'_tx = M * U_tx) reduces Joule line loss by factor M²:
 *      ΔP'_loss = ΔP_loss / M²
 */
export interface TransformerAndTransmissionInput {
  primaryVoltageV: number; // U_1 (V, > 0)
  primaryTurnsN1: number; // N_1 (turns, >= 1)
  secondaryTurnsN2: number; // N_2 (turns, >= 1)
  secondaryLoadCurrentAmps?: number; // I_2 (A, >= 0)
  loadPowerFactorCosPhi?: number; // cos(φ) (0.1..1.0, default 0.9)
  transformerEfficiencyPercent?: number; // η_tr (50..100%, default 100% for ideal mode)
  // High-voltage transmission parameters
  transmittedPowerKw?: number; // P_tx (kW, > 0)
  transmissionVoltageKv?: number; // U_tx (kV, > 0)
  lineResistanceOhms?: number; // R_line (Ω, >= 0)
  comparisonStepUpFactorM?: number; // M (>= 1, e.g. 10x voltage step-up comparison)
}

export interface TransformerAndTransmissionOutput {
  isInputValid: boolean;
  primaryVoltageV: number;
  primaryTurnsN1: number;
  secondaryTurnsN2: number;
  turnsRatioN2OverN1: number; // k = N_2 / N_1
  transformerType: 'step_up' | 'step_down' | 'isolation';
  idealSecondaryVoltageV: number; // U_2,ideal = U_1 * (N_2 / N_1)
  secondaryLoadCurrentAmps: number; // I_2 (A)
  idealPrimaryCurrentAmps: number; // I_1,ideal = I_2 * (N_2 / N_1) (A)
  transformerEfficiencyFraction: number; // η (0.5..1.0)
  secondaryOutputPowerWatts: number; // P_2 = U_2 * I_2 * cos(φ) (W)
  primaryInputPowerWatts: number; // P_1 = P_2 / η (W)
  transformerPowerLossWatts: number; // ΔP_tr = P_1 - P_2 (W)
  practicalPrimaryCurrentAmps: number; // I_1,practical = I_1,ideal / η (A)
  // High-voltage transmission line outputs
  transmittedPowerWatts: number; // P_tx (W)
  transmissionVoltageVolts: number; // U_tx (V)
  lineResistanceOhms: number; // R_line (Ω)
  loadPowerFactorCosPhi: number; // cos(φ)
  lineCurrentAmps: number; // I_line = P_tx / (U_tx * cos(φ)) (A)
  lineVoltageDropVolts: number; // ΔU = I_line * R_line (V)
  linePowerLossWatts: number; // ΔP_loss = I_line² * R_line (W)
  linePowerLossPercent: number; // (ΔP_loss / P_tx) * 100 (%)
  deliveredPowerWatts: number; // P_rx = max(0, P_tx - ΔP_loss) (W)
  transmissionEfficiencyPercent: number; // (P_rx / P_tx) * 100 (%)
  comparisonStepUpFactorM: number; // M
  steppedUpLineLossWatts: number; // ΔP_loss / M² (W)
  lossReductionFactorM2: number; // M²
}

export function calculateTransformerAndTransmission(
  input: TransformerAndTransmissionInput
): TransformerAndTransmissionOutput {
  const isU1Valid = Number.isFinite(input.primaryVoltageV) && input.primaryVoltageV > 0;
  const isN1Valid = Number.isFinite(input.primaryTurnsN1) && input.primaryTurnsN1 >= 1;
  const isN2Valid = Number.isFinite(input.secondaryTurnsN2) && input.secondaryTurnsN2 >= 1;
  const isPtxValid =
    input.transmittedPowerKw === undefined ||
    (Number.isFinite(input.transmittedPowerKw) && input.transmittedPowerKw > 0);
  const isUtxValid =
    input.transmissionVoltageKv === undefined ||
    (Number.isFinite(input.transmissionVoltageKv) && input.transmissionVoltageKv > 0);
  const isRlineValid =
    input.lineResistanceOhms === undefined ||
    (Number.isFinite(input.lineResistanceOhms) && input.lineResistanceOhms >= 0);

  const isInputValid =
    isU1Valid && isN1Valid && isN2Valid && isPtxValid && isUtxValid && isRlineValid;

  const U1 = isU1Valid ? clampValue(input.primaryVoltageV, 1, 1e6) : 220;
  const N1 = isN1Valid ? Math.round(clampValue(input.primaryTurnsN1, 1, 1e6)) : 500;
  const N2 = isN2Valid ? Math.round(clampValue(input.secondaryTurnsN2, 1, 1e6)) : 1000;

  const turnsRatioN2OverN1 = N2 / N1;
  const transformerType: TransformerAndTransmissionOutput['transformerType'] =
    Math.abs(N2 - N1) === 0 ? 'isolation' : N2 > N1 ? 'step_up' : 'step_down';

  const idealSecondaryVoltageV = U1 * turnsRatioN2OverN1;
  const I2 =
    input.secondaryLoadCurrentAmps !== undefined &&
    Number.isFinite(input.secondaryLoadCurrentAmps) &&
    input.secondaryLoadCurrentAmps >= 0
      ? clampValue(input.secondaryLoadCurrentAmps, 0, 1e5)
      : 5.0;

  const idealPrimaryCurrentAmps = I2 * turnsRatioN2OverN1;
  const cosPhi = clampValue(input.loadPowerFactorCosPhi ?? 0.9, 0.1, 1.0);
  const etaPercent = clampValue(input.transformerEfficiencyPercent ?? 100, 50, 100);
  const eta = etaPercent / 100;

  const secondaryOutputPowerWatts = idealSecondaryVoltageV * I2 * cosPhi;
  const primaryInputPowerWatts = secondaryOutputPowerWatts / eta;
  const transformerPowerLossWatts = primaryInputPowerWatts - secondaryOutputPowerWatts;
  const practicalPrimaryCurrentAmps = idealPrimaryCurrentAmps / eta;

  // High-voltage transmission calculations
  const pTxKw =
    input.transmittedPowerKw !== undefined && isPtxValid
      ? clampValue(input.transmittedPowerKw, 0.1, 1e7)
      : 1000; // 1000 kW = 1 MW
  const uTxKv =
    input.transmissionVoltageKv !== undefined && isUtxValid
      ? clampValue(input.transmissionVoltageKv, 0.22, 1000)
      : 22; // 22 kV
  const rLine =
    input.lineResistanceOhms !== undefined && isRlineValid
      ? clampValue(input.lineResistanceOhms, 0, 10000)
      : 10;

  const P_tx = pTxKw * 1000;
  const U_tx = uTxKv * 1000;
  const lineCurrentAmps = P_tx / (U_tx * cosPhi);
  const lineVoltageDropVolts = lineCurrentAmps * rLine;
  const rawLinePowerLossWatts = lineCurrentAmps * lineCurrentAmps * rLine;
  const linePowerLossWatts = Math.min(P_tx, rawLinePowerLossWatts);
  const linePowerLossPercent = (linePowerLossWatts / P_tx) * 100;
  const deliveredPowerWatts = Math.max(0, P_tx - linePowerLossWatts);
  const transmissionEfficiencyPercent = (deliveredPowerWatts / P_tx) * 100;

  const M = clampValue(input.comparisonStepUpFactorM ?? 10, 1, 1000);
  const lossReductionFactorM2 = M * M;
  const steppedUpLineLossWatts = Math.min(P_tx, rawLinePowerLossWatts / lossReductionFactorM2);

  return {
    isInputValid,
    primaryVoltageV: U1,
    primaryTurnsN1: N1,
    secondaryTurnsN2: N2,
    turnsRatioN2OverN1,
    transformerType,
    idealSecondaryVoltageV,
    secondaryLoadCurrentAmps: I2,
    idealPrimaryCurrentAmps,
    transformerEfficiencyFraction: eta,
    secondaryOutputPowerWatts,
    primaryInputPowerWatts,
    transformerPowerLossWatts,
    practicalPrimaryCurrentAmps,
    transmittedPowerWatts: P_tx,
    transmissionVoltageVolts: U_tx,
    lineResistanceOhms: rLine,
    loadPowerFactorCosPhi: cosPhi,
    lineCurrentAmps,
    lineVoltageDropVolts,
    linePowerLossWatts,
    linePowerLossPercent,
    deliveredPowerWatts,
    transmissionEfficiencyPercent,
    comparisonStepUpFactorM: M,
    steppedUpLineLossWatts,
    lossReductionFactorM2,
  };
}

/**
 * Specialized Topic 12.2 (spec_12_2_medical_physics):
 * Applications of Physics in Medical Diagnosis (X-ray, CT, Ultrasound & MRI Educational Models)
 *
 * Formulas:
 * 1) X-ray Tube & Beer-Lambert Attenuation:
 *    - Duane-Hunt minimum bremsstrahlung wavelength: λ_min = h * c / (e * U_AK)
 *    - Exponential intensity attenuation through homogeneous tissue of thickness x (cm):
 *      I(x) = I_0 * e^(-μ * x)
 *    - Half-value layer: HVL = ln(2) / μ (cm)
 *    - CT Hounsfield Unit: HU = 1000 * (μ - μ_water) / μ_water
 * 2) Diagnostic Ultrasound (Acoustic Impedance, Reflection & Pulse-Echo Depth):
 *    - Acoustic impedance: Z = ρ * c_sound (Rayl = kg/(m²·s))
 *    - Intensity reflection coefficient at normal incidence between medium 1 and medium 2:
 *      R = ((Z_2 - Z_1) / (Z_2 + Z_1))² ,   Transmission coefficient: T = 1 - R = 4*Z_1*Z_2 / (Z_1 + Z_2)²
 *    - Pulse-echo round-trip depth: d = (c_sound * t_echo) / 2
 *    - Doppler blood-flow frequency shift: Δf = 2 * f_0 * v_blood * cos(θ) / c_sound
 * 3) Magnetic Resonance Imaging (MRI):
 *    - Proton Larmor precession frequency: f_0 = (γ / 2π) * B_0  where γ/(2π) = 42.577478 MHz/T
 *    - Longitudinal spin-lattice recovery: M_z(t) = M_0 * (1 - e^(-t / T_1))
 *    - Transverse spin-spin decay: M_xy(t) = M_0 * e^(-t / T_2)
 */
export type MedicalTissueId = 'air' | 'fat' | 'soft_tissue' | 'bone' | 'lead_shield';
export type UltrasoundInterfaceId =
  | 'air_to_skin_no_gel'
  | 'gel_to_skin'
  | 'soft_tissue_to_fat'
  | 'soft_tissue_to_bone';

export interface MedicalTissueSpec {
  id: MedicalTissueId;
  nameVi: string;
  linearAttenuationMuPerCm: number; // μ (cm⁻¹) at ~60 keV diagnostic X-ray energy
  acousticImpedanceMRayl: number; // Z (10⁶ kg/(m²·s) = MRayl)
  soundSpeedMps: number; // c (m/s)
  mriT1Ms: number; // T_1 (ms at 1.5 T)
  mriT2Ms: number; // T_2 (ms at 1.5 T)
}

export const MEDICAL_TISSUE_PRESETS: Record<MedicalTissueId, MedicalTissueSpec> = {
  air: {
    id: 'air',
    nameVi: 'Không khí (Phổi / Khoang rỗng)',
    linearAttenuationMuPerCm: 0.0004,
    acousticImpedanceMRayl: 0.000429,
    soundSpeedMps: 343,
    mriT1Ms: 1,
    mriT2Ms: 1,
  },
  fat: {
    id: 'fat',
    nameVi: 'Mô mỡ (Adipose tissue)',
    linearAttenuationMuPerCm: 0.18,
    acousticImpedanceMRayl: 1.38,
    soundSpeedMps: 1450,
    mriT1Ms: 260,
    mriT2Ms: 80,
  },
  soft_tissue: {
    id: 'soft_tissue',
    nameVi: 'Mô mềm / Cơ / Nước (Soft tissue)',
    linearAttenuationMuPerCm: 0.2,
    acousticImpedanceMRayl: 1.63,
    soundSpeedMps: 1540,
    mriT1Ms: 900,
    mriT2Ms: 90,
  },
  bone: {
    id: 'bone',
    nameVi: 'Xương đặc (Cortical bone)',
    linearAttenuationMuPerCm: 0.6,
    acousticImpedanceMRayl: 7.8,
    soundSpeedMps: 4080,
    mriT1Ms: 500,
    mriT2Ms: 5,
  },
  lead_shield: {
    id: 'lead_shield',
    nameVi: 'Tạp dề Chì bảo hộ bức xạ (Pb)',
    linearAttenuationMuPerCm: 55.0,
    acousticImpedanceMRayl: 24.6,
    soundSpeedMps: 2160,
    mriT1Ms: 1,
    mriT2Ms: 1,
  },
};

export interface MedicalPhysicsInput {
  // X-ray & CT inputs
  tissueId?: MedicalTissueId;
  customMuPerCm?: number; // μ (cm⁻¹, > 0)
  thicknessCm?: number; // x (cm, >= 0)
  incidentXrayIntensityPercent?: number; // I_0 (%, default 100)
  xrayTubeVoltageKv?: number; // U_AK (kV, > 0, default 80 kV)
  // Ultrasound inputs
  ultrasoundInterface?: UltrasoundInterfaceId;
  customZ1MRayl?: number; // Z_1 (MRayl, > 0)
  customZ2MRayl?: number; // Z_2 (MRayl, > 0)
  echoTimeMicroseconds?: number; // t_echo (μs, >= 0)
  ultrasoundSpeedMps?: number; // c_sound (m/s, > 0, default 1540 m/s in soft tissue)
  ultrasoundProbeFreqMHz?: number; // f_0 (MHz, default 5.0 MHz)
  bloodFlowSpeedMps?: number; // v_blood (m/s, default 0.30 m/s)
  dopplerAngleDeg?: number; // θ (deg, default 45°)
  // MRI inputs
  mriFieldTesla?: number; // B_0 (T, > 0, default 1.5 T)
  mriEvolutionTimeMs?: number; // t (ms, >= 0, default 400 ms)
}

export interface MedicalPhysicsOutput {
  isEducationalNonClinicalModel: true;
  isInputValid: boolean;
  // X-ray & CT outputs
  tissueId: MedicalTissueId;
  tissueNameVi: string;
  linearAttenuationMuPerCm: number; // μ (cm⁻¹)
  thicknessCm: number; // x (cm)
  halfValueLayerCm: number; // HVL = ln(2) / μ (cm)
  incidentXrayIntensityPercent: number; // I_0
  transmittedXrayIntensityPercent: number; // I = I_0 * e^(-μ*x)
  absorbedXrayFractionPercent: number; // (1 - e^(-μ*x)) * 100 (%)
  softTissueReferenceTransmittedPercent: number; // I_soft(x) = I_0 * e^(-0.20 * x)
  boneReferenceTransmittedPercent: number; // I_bone(x) = I_0 * e^(-0.60 * x)
  boneToSoftTissueContrastRatio: number; // (I_soft - I_bone) / I_soft
  hounsfieldUnitHU: number; // HU = 1000 * (μ - μ_water) / μ_water
  xrayTubeVoltageKv: number; // U_AK (kV)
  xrayMinWavelengthPm: number; // λ_min = hc / (e * U_AK) (pm)
  // Ultrasound outputs
  z1MRayl: number;
  z2MRayl: number;
  intensityReflectionCoefficient: number; // R = ((Z_2 - Z_1)/(Z_2 + Z_1))² (0..1)
  intensityReflectionPercent: number; // R * 100 (%)
  intensityTransmissionCoefficient: number; // T = 1 - R (0..1)
  intensityTransmissionPercent: number; // T * 100 (%)
  echoTimeMicroseconds: number; // t_echo (μs)
  ultrasoundSpeedMps: number; // c (m/s)
  reflectorDepthMeters: number; // d = c * t / 2 (m)
  reflectorDepthCm: number; // d (cm)
  dopplerShiftHz: number; // Δf = 2 * f_0 * v_blood * cos(θ) / c (Hz)
  // MRI outputs
  mriFieldTesla: number; // B_0 (T)
  larmorFrequencyMHz: number; // f_0 = (γ / 2π) * B_0 = 42.577478 * B_0 (MHz)
  protonLarmorAngularFrequencyRadPerSec: number; // ω_0 = γ * B_0 = 2π * f_0 (rad/s)
  mriEvolutionTimeMs: number; // t (ms)
  mriLongitudinalRecoveryRatioMz: number; // M_z(t) / M_0 = 1 - e^(-t / T_1)
  mriTransverseDecayRatioMxy: number; // M_xy(t) / M_0 = e^(-t / T_2)
}

export function calculateMedicalPhysicsModels(
  input: MedicalPhysicsInput
): MedicalPhysicsOutput {
  const tissueId: MedicalTissueId = input.tissueId ?? 'bone';
  const spec = MEDICAL_TISSUE_PRESETS[tissueId] ?? MEDICAL_TISSUE_PRESETS.bone;

  const isMuValid =
    input.customMuPerCm === undefined ||
    (Number.isFinite(input.customMuPerCm) && input.customMuPerCm > 0);
  const isThickValid =
    input.thicknessCm === undefined ||
    (Number.isFinite(input.thicknessCm) && input.thicknessCm >= 0);
  const isEchoValid =
    input.echoTimeMicroseconds === undefined ||
    (Number.isFinite(input.echoTimeMicroseconds) && input.echoTimeMicroseconds >= 0);
  const isB0Valid =
    input.mriFieldTesla === undefined ||
    (Number.isFinite(input.mriFieldTesla) && input.mriFieldTesla > 0);
  const isZValid =
    (input.customZ1MRayl === undefined ||
      (Number.isFinite(input.customZ1MRayl) && input.customZ1MRayl > 0)) &&
    (input.customZ2MRayl === undefined ||
      (Number.isFinite(input.customZ2MRayl) && input.customZ2MRayl > 0));

  const isInputValid = isMuValid && isThickValid && isEchoValid && isB0Valid && isZValid;

  const mu =
    input.customMuPerCm !== undefined && isMuValid
      ? clampValue(input.customMuPerCm, 1e-4, 200)
      : spec.linearAttenuationMuPerCm;
  const xCm =
    input.thicknessCm !== undefined && isThickValid
      ? clampValue(input.thicknessCm, 0, 100)
      : 3.0;
  const I0 = clampValue(input.incidentXrayIntensityPercent ?? 100, 1, 100);

  const halfValueLayerCm = Math.LN2 / mu;
  const transmissionFactor = Math.exp(-mu * xCm);
  const transmittedXrayIntensityPercent = I0 * transmissionFactor;
  const absorbedXrayFractionPercent = (1 - transmissionFactor) * 100;

  const muWater = MEDICAL_TISSUE_PRESETS.soft_tissue.linearAttenuationMuPerCm; // 0.20 cm⁻¹
  const muBone = MEDICAL_TISSUE_PRESETS.bone.linearAttenuationMuPerCm; // 0.60 cm⁻¹
  const softTissueReferenceTransmittedPercent = I0 * Math.exp(-muWater * xCm);
  const boneReferenceTransmittedPercent = I0 * Math.exp(-muBone * xCm);
  const boneToSoftTissueContrastRatio =
    softTissueReferenceTransmittedPercent > 1e-9
      ? (softTissueReferenceTransmittedPercent - boneReferenceTransmittedPercent) /
        softTissueReferenceTransmittedPercent
      : 0;
  const hounsfieldUnitHU = 1000 * ((mu - muWater) / muWater);

  const xrayTubeVoltageKv = clampValue(input.xrayTubeVoltageKv ?? 80, 10, 250);
  const xrayMinWavelengthMeters =
    (GRADE12_CONSTANTS.PLANCK_H * GRADE12_CONSTANTS.SPEED_OF_LIGHT_C) /
    (GRADE12_CONSTANTS.ELEMENTARY_CHARGE_E * (xrayTubeVoltageKv * 1000));
  const xrayMinWavelengthPm = xrayMinWavelengthMeters * 1e12;

  // Ultrasound acoustic impedance & reflection
  let z1 = 1.63; // soft tissue / gel
  let z2 = 1.38; // fat
  const iface: UltrasoundInterfaceId = input.ultrasoundInterface ?? 'soft_tissue_to_fat';
  if (iface === 'air_to_skin_no_gel') {
    z1 = 0.000429; // air
    z2 = 1.63; // skin / soft tissue
  } else if (iface === 'gel_to_skin') {
    z1 = 1.6; // coupling gel
    z2 = 1.63; // skin / soft tissue
  } else if (iface === 'soft_tissue_to_fat') {
    z1 = 1.63;
    z2 = 1.38;
  } else if (iface === 'soft_tissue_to_bone') {
    z1 = 1.63;
    z2 = 7.8;
  }
  if (input.customZ1MRayl !== undefined && isZValid) {
    z1 = clampValue(input.customZ1MRayl, 1e-5, 100);
  }
  if (input.customZ2MRayl !== undefined && isZValid) {
    z2 = clampValue(input.customZ2MRayl, 1e-5, 100);
  }

  const rAmp = (z2 - z1) / (z2 + z1);
  const intensityReflectionCoefficient = rAmp * rAmp;
  const intensityTransmissionCoefficient = 1 - intensityReflectionCoefficient;

  const echoTimeMicroseconds =
    input.echoTimeMicroseconds !== undefined && isEchoValid
      ? clampValue(input.echoTimeMicroseconds, 0, 2000)
      : 65; // 65 μs -> ~5.0 cm depth in soft tissue
  const cSound = clampValue(input.ultrasoundSpeedMps ?? 1540, 100, 10000);
  const reflectorDepthMeters = (cSound * (echoTimeMicroseconds * 1e-6)) / 2;
  const reflectorDepthCm = reflectorDepthMeters * 100;

  const f0Hz = clampValue(input.ultrasoundProbeFreqMHz ?? 5.0, 1.0, 20.0) * 1e6;
  const vBlood = clampValue(input.bloodFlowSpeedMps ?? 0.3, 0, 5.0);
  const thetaRad = (clampValue(input.dopplerAngleDeg ?? 45, 0, 89) * Math.PI) / 180;
  const dopplerShiftHz = (2 * f0Hz * vBlood * Math.cos(thetaRad)) / cSound;

  // MRI Larmor frequency & relaxation
  const mriFieldTesla =
    input.mriFieldTesla !== undefined && isB0Valid
      ? clampValue(input.mriFieldTesla, 0.1, 15.0)
      : 1.5;
  const larmorFrequencyMHz = GRADE12_CONSTANTS.PROTON_GYROMAGNETIC_MHZ_PER_T * mriFieldTesla;
  const protonLarmorAngularFrequencyRadPerSec = 2 * Math.PI * larmorFrequencyMHz * 1e6;
  const mriEvolutionTimeMs = clampValue(input.mriEvolutionTimeMs ?? 400, 0, 5000);
  const mriLongitudinalRecoveryRatioMz = 1 - Math.exp(-mriEvolutionTimeMs / spec.mriT1Ms);
  const mriTransverseDecayRatioMxy = Math.exp(-mriEvolutionTimeMs / spec.mriT2Ms);

  return {
    isEducationalNonClinicalModel: true,
    isInputValid,
    tissueId,
    tissueNameVi: spec.nameVi,
    linearAttenuationMuPerCm: mu,
    thicknessCm: xCm,
    halfValueLayerCm,
    incidentXrayIntensityPercent: I0,
    transmittedXrayIntensityPercent,
    absorbedXrayFractionPercent,
    softTissueReferenceTransmittedPercent,
    boneReferenceTransmittedPercent,
    boneToSoftTissueContrastRatio,
    hounsfieldUnitHU,
    xrayTubeVoltageKv,
    xrayMinWavelengthPm,
    z1MRayl: z1,
    z2MRayl: z2,
    intensityReflectionCoefficient,
    intensityReflectionPercent: intensityReflectionCoefficient * 100,
    intensityTransmissionCoefficient,
    intensityTransmissionPercent: intensityTransmissionCoefficient * 100,
    echoTimeMicroseconds,
    ultrasoundSpeedMps: cSound,
    reflectorDepthMeters,
    reflectorDepthCm,
    dopplerShiftHz,
    mriFieldTesla,
    larmorFrequencyMHz,
    protonLarmorAngularFrequencyRadPerSec,
    mriEvolutionTimeMs,
    mriLongitudinalRecoveryRatioMz,
    mriTransverseDecayRatioMxy,
  };
}

/**
 * Specialized Topic 12.3 (spec_12_3_intro_quantum):
 * Introduction to Quantum Physics: Photon Energy/Momentum, de Broglie Matter Waves & Bohr Atomic Energy Levels
 *
 * Formulas:
 * 1) Photon quantum relations:
 *    E = h * f = h * c / λ ,   p = h / λ = E / c
 * 2) de Broglie matter-wave hypothesis (non-relativistic domain v << c, typically v / c <= 0.10):
 *    p = m * v ,   λ_dB = h / p = h / (m * v)
 * 3) Bohr Hydrogen-like discrete energy levels & spectral transitions:
 *    E_n = -13.6 / n² (eV) ,   r_n = n² * r_0 (r_0 = 0.0529 nm)
 *    Transition between n_initial and n_final:
 *    ΔE = |E_initial - E_final| = h * f = h * c / λ
 *    + If n_initial > n_final: Emission of a photon of energy ΔE
 *    + If n_initial < n_final: Absorption of a photon of energy ΔE
 */
export type MatterParticlePresetId =
  | 'electron'
  | 'proton'
  | 'neutron'
  | 'alpha'
  | 'macroscopic_bullet'
  | 'custom';

export interface QuantumPhysicsInput {
  // Photon inputs
  photonWavelengthNm?: number; // λ (nm, > 0)
  // de Broglie particle inputs
  particlePresetId?: MatterParticlePresetId;
  customParticleMassKg?: number; // m (kg, > 0)
  particleSpeedMps?: number; // v (m/s, > 0)
  // Bohr atomic transition inputs
  initialQuantumNumberN?: number; // n_i (integer >= 1)
  finalQuantumNumberN?: number; // n_f (integer >= 1)
}

export interface QuantumPhysicsOutput {
  isInputValid: boolean;
  // Photon outputs
  photonWavelengthNm: number;
  photonFrequencyHz: number;
  photonEnergyJoules: number;
  photonEnergyEv: number;
  photonMomentumKgMps: number;
  // de Broglie matter-wave outputs
  particlePresetId: MatterParticlePresetId;
  particleNameVi: string;
  particleMassKg: number; // m (kg)
  particleSpeedMps: number; // v (m/s)
  speedRatioBetaVOverC: number; // β = v / c
  isNonRelativisticValid: boolean; // v / c <= 0.10 (explicit non-relativistic domain check)
  particleMomentumKgMps: number; // p = m * v (kg·m/s)
  particleKineticEnergyJoules: number; // K = (1/2) * m * v² (J)
  particleKineticEnergyEv: number; // K (eV)
  deBroglieWavelengthMeters: number; // λ_dB = h / (m * v) (m)
  deBroglieWavelengthNm: number; // λ_dB (nm)
  deBroglieWavelengthPm: number; // λ_dB (pm)
  // Bohr atomic model outputs
  initialQuantumNumberN: number; // n_i
  finalQuantumNumberN: number; // n_f
  initialEnergyEv: number; // E_i = -13.6 / n_i² (eV)
  finalEnergyEv: number; // E_f = -13.6 / n_f² (eV)
  initialBohrRadiusNm: number; // r_i = n_i² * r_0 (nm)
  finalBohrRadiusNm: number; // r_f = n_f² * r_0 (nm)
  transitionType: 'emission' | 'absorption' | 'stationary';
  transitionEnergyEv: number; // ΔE = |E_i - E_f| (eV)
  transitionEnergyJoules: number; // ΔE (J)
  transitionFrequencyHz: number; // f = ΔE / h (Hz)
  transitionWavelengthMeters: number; // λ = hc / ΔE (m, or 0 if stationary)
  transitionWavelengthNm: number; // λ (nm, or 0 if stationary)
  spectralSeriesNameVi: string; // Lyman (UV), Balmer (Khả kiến/UV gần), Paschen (Hồng ngoại), ...
  bohrModelApproximationNoteVi: string;
}

export function calculateQuantumPhysicsModels(
  input: QuantumPhysicsInput
): QuantumPhysicsOutput {
  const h = GRADE12_CONSTANTS.PLANCK_H;
  const c = GRADE12_CONSTANTS.SPEED_OF_LIGHT_C;
  const e = GRADE12_CONSTANTS.ELEMENTARY_CHARGE_E;

  const isWaveValid =
    input.photonWavelengthNm === undefined ||
    (Number.isFinite(input.photonWavelengthNm) && input.photonWavelengthNm > 0);
  const isMassValid =
    input.customParticleMassKg === undefined ||
    (Number.isFinite(input.customParticleMassKg) && input.customParticleMassKg > 0);
  const isSpeedValid =
    input.particleSpeedMps === undefined ||
    (Number.isFinite(input.particleSpeedMps) &&
      input.particleSpeedMps > 0 &&
      input.particleSpeedMps < c);
  const isNValid =
    (input.initialQuantumNumberN === undefined ||
      (Number.isFinite(input.initialQuantumNumberN) && input.initialQuantumNumberN >= 1)) &&
    (input.finalQuantumNumberN === undefined ||
      (Number.isFinite(input.finalQuantumNumberN) && input.finalQuantumNumberN >= 1));

  const isInputValid = isWaveValid && isMassValid && isSpeedValid && isNValid;

  // 1) Photon calculations
  const photonWavelengthNm =
    input.photonWavelengthNm !== undefined && isWaveValid
      ? clampValue(input.photonWavelengthNm, 0.001, 1e6)
      : 500;
  const photonWavelengthMeters = photonWavelengthNm * 1e-9;
  const photonFrequencyHz = c / photonWavelengthMeters;
  const photonEnergyJoules = h * photonFrequencyHz;
  const photonEnergyEv = photonEnergyJoules / e;
  const photonMomentumKgMps = h / photonWavelengthMeters;

  // 2) de Broglie matter-wave calculations
  const particlePresetId: MatterParticlePresetId = input.particlePresetId ?? 'electron';
  let particleMassKg: number = GRADE12_CONSTANTS.ELECTRON_MASS_KG;
  let particleNameVi = 'Electron (m_e ≈ 9.11 × 10⁻³¹ kg)';
  if (particlePresetId === 'proton') {
    particleMassKg = GRADE12_CONSTANTS.PROTON_MASS_KG;
    particleNameVi = 'Proton (m_p ≈ 1.673 × 10⁻²⁷ kg)';
  } else if (particlePresetId === 'neutron') {
    particleMassKg = GRADE12_CONSTANTS.NEUTRON_MASS_KG;
    particleNameVi = 'Neutron (m_n ≈ 1.675 × 10⁻²⁷ kg)';
  } else if (particlePresetId === 'alpha') {
    particleMassKg = 4.001506 * GRADE12_CONSTANTS.AMU_TO_KG;
    particleNameVi = 'Hạt Alpha ⁴₂He (m_α ≈ 6.64 × 10⁻²⁷ kg)';
  } else if (particlePresetId === 'macroscopic_bullet') {
    particleMassKg = 0.01; // 10 g macroscopic object
    particleNameVi = 'Vật vĩ mô (Viên đạn m = 10 g — λ_dB cực nhỏ không quan sát được nhiễu xạ)';
  }
  if (input.customParticleMassKg !== undefined && isMassValid) {
    particleMassKg = clampValue(input.customParticleMassKg, 1e-35, 1e10);
    if (particlePresetId === 'custom') {
      particleNameVi = 'Hạt tùy chỉnh';
    }
  }

  const particleSpeedMps =
    input.particleSpeedMps !== undefined && isSpeedValid
      ? clampValue(input.particleSpeedMps, 1e-3, 0.99 * c)
      : 2.0e6; // default 2.0 × 10⁶ m/s (v/c ≈ 0.0067 << 1)

  const speedRatioBetaVOverC = particleSpeedMps / c;
  // Non-relativistic formula p = mv is accurate within <0.5% when v/c <= 0.10
  const isNonRelativisticValid = speedRatioBetaVOverC <= 0.100001;
  const particleMomentumKgMps = particleMassKg * particleSpeedMps;
  const particleKineticEnergyJoules = 0.5 * particleMassKg * particleSpeedMps * particleSpeedMps;
  const particleKineticEnergyEv = particleKineticEnergyJoules / e;
  const deBroglieWavelengthMeters = h / particleMomentumKgMps;
  const deBroglieWavelengthNm = deBroglieWavelengthMeters * 1e9;
  const deBroglieWavelengthPm = deBroglieWavelengthMeters * 1e12;

  // 3) Bohr Hydrogen energy levels & transitions
  const ni =
    input.initialQuantumNumberN !== undefined && isNValid
      ? Math.round(clampValue(input.initialQuantumNumberN, 1, 10))
      : 3;
  const nf =
    input.finalQuantumNumberN !== undefined && isNValid
      ? Math.round(clampValue(input.finalQuantumNumberN, 1, 10))
      : 2;

  const initialEnergyEv = GRADE12_CONSTANTS.HYDROGEN_GROUND_ENERGY_EV / (ni * ni);
  const finalEnergyEv = GRADE12_CONSTANTS.HYDROGEN_GROUND_ENERGY_EV / (nf * nf);
  const initialBohrRadiusNm = ni * ni * GRADE12_CONSTANTS.BOHR_RADIUS_NM;
  const finalBohrRadiusNm = nf * nf * GRADE12_CONSTANTS.BOHR_RADIUS_NM;

  let transitionType: QuantumPhysicsOutput['transitionType'] = 'stationary';
  if (ni > nf) {
    transitionType = 'emission';
  } else if (ni < nf) {
    transitionType = 'absorption';
  }

  const transitionEnergyEv = Math.abs(initialEnergyEv - finalEnergyEv);
  const transitionEnergyJoules = transitionEnergyEv * e;
  const transitionFrequencyHz = transitionEnergyJoules > 0 ? transitionEnergyJoules / h : 0;
  const transitionWavelengthMeters =
    transitionEnergyJoules > 0 ? (h * c) / transitionEnergyJoules : 0;
  const transitionWavelengthNm = transitionWavelengthMeters * 1e9;

  const nLow = Math.min(ni, nf);
  const nHigh = Math.max(ni, nf);
  let spectralSeriesNameVi = 'Trạng thái dừng (Không phát xạ / hấp thụ)';
  if (ni !== nf) {
    if (nLow === 1) {
      spectralSeriesNameVi = 'Dãy Lyman (Vùng Tử ngoại — UV)';
    } else if (nLow === 2) {
      const balmerLine =
        nHigh === 3
          ? ' — Vạch Hα (Đỏ, 656.3 nm)'
          : nHigh === 4
            ? ' — Vạch Hβ (Lam, 486.1 nm)'
            : nHigh === 5
              ? ' — Vạch Hγ (Chàm, 434.0 nm)'
              : nHigh === 6
                ? ' — Vạch Hδ (Tím, 410.2 nm)'
                : '';
      spectralSeriesNameVi = `Dãy Balmer (Vùng Khả kiến / Tử ngoại gần)${balmerLine}`;
    } else if (nLow === 3) {
      spectralSeriesNameVi = 'Dãy Paschen (Vùng Hồng ngoại — IR)';
    } else if (nLow === 4) {
      spectralSeriesNameVi = 'Dãy Brackett (Vùng Hồng ngoại xa)';
    } else {
      spectralSeriesNameVi = `Dãy chuyển mức n_thấp = ${nLow} (Hồng ngoại xa)`;
    }
  }

  return {
    isInputValid,
    photonWavelengthNm,
    photonFrequencyHz,
    photonEnergyJoules,
    photonEnergyEv,
    photonMomentumKgMps,
    particlePresetId,
    particleNameVi,
    particleMassKg,
    particleSpeedMps,
    speedRatioBetaVOverC,
    isNonRelativisticValid,
    particleMomentumKgMps,
    particleKineticEnergyJoules,
    particleKineticEnergyEv,
    deBroglieWavelengthMeters,
    deBroglieWavelengthNm,
    deBroglieWavelengthPm,
    initialQuantumNumberN: ni,
    finalQuantumNumberN: nf,
    initialEnergyEv,
    finalEnergyEv,
    initialBohrRadiusNm,
    finalBohrRadiusNm,
    transitionType,
    transitionEnergyEv,
    transitionEnergyJoules,
    transitionFrequencyHz,
    transitionWavelengthMeters,
    transitionWavelengthNm,
    spectralSeriesNameVi,
    bohrModelApproximationNoteVi:
      'Lưu ý khoa học: Mẫu nguyên tử Bohr (1913) là mô hình bán cổ điển mở đầu (coi electron chuyển động trên quỹ đạo tròn phẳng xác định r_n = n²·r_0), giải thích chính xác phổ vạch của nguyên tử Hydrogen và ion giống Hydrogen (1 electron). Trong Cơ học lượng tử hiện đại (phương trình Schrödinger và nguyên lý bất định Heisenberg), electron không chuyển động theo quỹ đạo cổ điển xác định mà được mô tả bằng hàm sóng xác suất 3 chiều ψ_{n,l,m_l} (các đám mây orbital nguyên tử s, p, d, f).',
  };
}

// ============================================================================
// PHASE 3.5: GRADE 10 KNTT CORE PRACTICAL & FLUID/HYDROSTATIC SIMULATIONS (#35–#38)
// ============================================================================

/**
 * Experiment #35 (exp_g10_photogate_speed_practical):
 * Practical Measurement of Speed Using Photogates and Digital Timer
 * (SGK Vật lí 10 Kết nối tri thức — Chương II, Bài 6: Thực hành: Đo tốc độ của vật chuyển động)
 *
 * Physical Models:
 * 1) Instantaneous speed at Photogate A or B from interrupting flag length L and interruption time Δt:
 *      v = L / Δt
 * 2) Average speed between Photogate A (x_A) and Photogate B (x_B):
 *      v_AB = s_AB / Δt_AB ,  where s_AB = x_B - x_A > 0
 * 3) Motion Modes:
 *    - 'constant_speed': Cart moves at uniform speed v_0 > 0:
 *        Δt_A = L / v_0 ,  Δt_B = L / v_0 ,  Δt_AB = s_AB / v_0
 *    - 'inclined_track': Cart accelerates down incline angle θ with acceleration a = g*(sin(θ) - μ*cos(θ)):
 *        v_true(x) = sqrt(v_0² + 2*a*x)
 *        Δt_gate(x) = (sqrt(v_true(x)² + 2*a*L) - v_true(x)) / a  (when a > 0; or L / v_true(x) when a = 0)
 *        v_meas(x) = L / Δt_gate(x)
 * 4) Measurement Uncertainty & Repeated-Trial Aggregation:
 *    - Relative uncertainty: δv = ΔL / L + Δ(Δt) / Δt
 *    - Absolute uncertainty: Δv = v_mean * δv
 */
export type PhotogateMotionMode = 'constant_speed' | 'inclined_track';
export type DigitalTimerOperatingMode = 'gate_a' | 'gate_b' | 'gate_a_to_b';
export type PhotogateTimerMode = DigitalTimerOperatingMode;

export interface PhotogateTrialRecord {
  trialIndex: number;
  deltaTS: number;
  speedMps: number;
  absDeviationTimeS: number;
}

export interface PhotogateSpeedInput {
  motionMode?: PhotogateMotionMode;
  timerMode?: DigitalTimerOperatingMode;
  flagLengthMeters?: number; // L (m, > 0, e.g. 0.01 to 0.20 m)
  flagWidthM?: number; // alias for flagLengthMeters
  constantSpeedMps?: number; // v_0 (m/s, > 0)
  initialSpeedMps?: number; // alias for constantSpeedMps
  inclineAngleDeg?: number; // θ (deg, 0 to 45°) for 'inclined_track' mode
  frictionCoefficient?: number; // μ (>= 0, default 0.02)
  gravityMps2?: number; // g (m/s², default 9.8)
  gateAPositionMeters?: number; // x_A (m, > 0)
  gateAPositionM?: number; // alias for gateAPositionMeters
  gateBPositionMeters?: number; // x_B (m, > x_A)
  gateBPositionM?: number; // alias for gateBPositionMeters
  elapsedTimeSeconds?: number; // t (s, >= 0) for real-time cart animation
  rulerResolutionMeters?: number; // ΔL_inst (m, default 0.001 m = 1 mm)
  timerResolutionSeconds?: number; // Δt_inst (s, default 0.001 s = 1 ms)
  trialDeltaTimesSeconds?: number[]; // Optional array of repeated timing measurements Δt_i (s)
  trialTimesS?: number[]; // alias for trialDeltaTimesSeconds
}

export interface PhotogateSpeedOutput {
  isInputValid: boolean;
  motionMode: PhotogateMotionMode;
  timerMode: DigitalTimerOperatingMode;
  flagLengthMeters: number; // L (m)
  flagWidthM: number; // alias
  flagLengthCm: number; // L (cm)
  flagLengthMm: number; // L (mm)
  gateAPositionMeters: number; // x_A (m)
  gateAPositionM: number; // alias
  gateBPositionMeters: number; // x_B (m)
  gateBPositionM: number; // alias
  gateDistanceABMeters: number; // s_AB = x_B - x_A (m)
  distanceABM: number; // alias
  accelerationMps2: number; // a (m/s²)
  trackAccelerationMps2: number; // alias
  // Instantaneous & gate measurements
  trueSpeedAtGateAMps: number; // v_true(x_A) (m/s)
  trueSpeedAtGateBMps: number; // v_true(x_B) (m/s)
  gateAInterruptionTimeSeconds: number; // Δt_A (s)
  deltaTGateAS: number; // alias
  gateAInterruptionTimeMs: number; // Δt_A (ms)
  gateBInterruptionTimeSeconds: number; // Δt_B (s)
  deltaTGateBS: number; // alias
  gateBInterruptionTimeMs: number; // Δt_B (ms)
  transitTimeABSeconds: number; // Δt_AB (s)
  deltaTABIntervalS: number; // alias
  measuredSpeedAtGateAMps: number; // v_A = L / Δt_A (m/s)
  instantaneousSpeedGateAMps: number; // alias
  measuredSpeedAtGateBMps: number; // v_B = L / Δt_B (m/s)
  instantaneousSpeedGateBMps: number; // alias
  measuredAverageSpeedABMps: number; // v_AB = s_AB / Δt_AB (m/s)
  averageSpeedABMps: number; // alias
  activeDisplayedTimeSeconds: number; // Timer display reading for selected timerMode (s)
  activeCalculatedSpeedMps: number; // Speed corresponding to selected timerMode (m/s)
  // Real-time cart kinematics at elapsedTimeSeconds
  elapsedTimeSeconds: number;
  cartPositionMeters: number;
  cartInstantaneousSpeedMps: number;
  isFlagBlockingGateA: boolean;
  isFlagBlockingGateB: boolean;
  // Uncertainty & Repeated-Trial Statistics
  trialCount: number;
  trials: PhotogateTrialRecord[];
  meanDeltaTimeSeconds: number;
  meanTimeS: number; // alias
  meanAbsoluteTimeDeviationSeconds: number;
  totalTimeUncertaintySeconds: number;
  timeUncertaintyS: number; // alias
  lengthUncertaintyMeters: number;
  meanMeasuredSpeedMps: number;
  meanSpeedMps: number; // alias
  relativeUncertaintyPercent: number;
  relativeSpeedUncertaintyPercent: number; // alias
  absoluteSpeedUncertaintyMps: number;
  speedUncertaintyMps: number; // alias
  positionTimeSeries: { positionM: number; timeS: number; speedMps: number }[];
}

export function calculatePhotogateSpeedPractical(
  input: PhotogateSpeedInput
): PhotogateSpeedOutput {
  const rawFlag = input.flagLengthMeters ?? input.flagWidthM ?? 0.05;
  const rawXA = input.gateAPositionMeters ?? input.gateAPositionM ?? 0.3;
  const rawXB = input.gateBPositionMeters ?? input.gateBPositionM ?? 0.85;
  const rawV0 = input.constantSpeedMps ?? input.initialSpeedMps;
  const rawTrials = input.trialDeltaTimesSeconds ?? input.trialTimesS;

  const isFlagValid = Number.isFinite(rawFlag) && rawFlag > 0;
  const isGatesValid =
    Number.isFinite(rawXA) &&
    Number.isFinite(rawXB) &&
    rawXA >= 0.05 &&
    rawXB > rawXA;
  const isSpeedValid =
    rawV0 === undefined || (Number.isFinite(rawV0) && rawV0 > 0);
  const isInputValid = isFlagValid && isGatesValid && isSpeedValid;

  const motionMode: PhotogateMotionMode = input.motionMode ?? 'constant_speed';
  const timerMode: DigitalTimerOperatingMode = input.timerMode ?? 'gate_a';
  const L = clampValue(isFlagValid ? rawFlag : 0.05, 0.005, 0.5);
  const xA = clampValue(Number.isFinite(rawXA) ? rawXA : 0.3, 0.05, 5.0);
  const xB = clampValue(
    Number.isFinite(rawXB) && rawXB > xA + 0.05 ? rawXB : xA + 0.5,
    xA + 0.05,
    6.0
  );
  const sAB = xB - xA;
  const g = clampValue(input.gravityMps2 ?? PHYSICS_CONSTANTS.G_DEFAULT, 0.1, 100);
  const thetaDeg = clampValue(input.inclineAngleDeg ?? 8, 1, 45);
  const mu = clampValue(input.frictionCoefficient ?? 0.02, 0, 0.5);
  const v0 = clampValue(
    rawV0 !== undefined && isSpeedValid ? rawV0 : 0.8,
    0.05,
    20
  );

  const accelerationMps2 =
    motionMode === 'inclined_track'
      ? Math.max(0.05, g * (Math.sin(degToRad(thetaDeg)) - mu * Math.cos(degToRad(thetaDeg))))
      : 0;

  const initialTrackSpeed =
    motionMode === 'inclined_track'
      ? rawV0 !== undefined && isSpeedValid
        ? v0
        : 0
      : v0;

  const trueSpeedAtGateAMps =
    motionMode === 'inclined_track'
      ? Math.sqrt(initialTrackSpeed * initialTrackSpeed + 2 * accelerationMps2 * xA)
      : v0;

  const trueSpeedAtGateBMps =
    motionMode === 'inclined_track'
      ? Math.sqrt(initialTrackSpeed * initialTrackSpeed + 2 * accelerationMps2 * xB)
      : v0;

  const gateAInterruptionTimeSeconds =
    accelerationMps2 > 1e-8
      ? (Math.sqrt(trueSpeedAtGateAMps * trueSpeedAtGateAMps + 2 * accelerationMps2 * L) -
          trueSpeedAtGateAMps) /
        accelerationMps2
      : L / trueSpeedAtGateAMps;

  const gateBInterruptionTimeSeconds =
    accelerationMps2 > 1e-8
      ? (Math.sqrt(trueSpeedAtGateBMps * trueSpeedAtGateBMps + 2 * accelerationMps2 * L) -
          trueSpeedAtGateBMps) /
        accelerationMps2
      : L / trueSpeedAtGateBMps;

  const transitTimeABSeconds =
    accelerationMps2 > 1e-8
      ? (trueSpeedAtGateBMps - trueSpeedAtGateAMps) / accelerationMps2
      : sAB / v0;

  const measuredSpeedAtGateAMps = L / gateAInterruptionTimeSeconds;
  const measuredSpeedAtGateBMps = L / gateBInterruptionTimeSeconds;
  const measuredAverageSpeedABMps = sAB / transitTimeABSeconds;

  let activeDisplayedTimeSeconds = gateAInterruptionTimeSeconds;
  let activeCalculatedSpeedMps = measuredSpeedAtGateAMps;
  let activeCharacteristicDistanceMeters = L;
  if (timerMode === 'gate_b') {
    activeDisplayedTimeSeconds = gateBInterruptionTimeSeconds;
    activeCalculatedSpeedMps = measuredSpeedAtGateBMps;
    activeCharacteristicDistanceMeters = L;
  } else if (timerMode === 'gate_a_to_b') {
    activeDisplayedTimeSeconds = transitTimeABSeconds;
    activeCalculatedSpeedMps = measuredAverageSpeedABMps;
    activeCharacteristicDistanceMeters = sAB;
  }

  // Real-time cart position at elapsedTimeSeconds
  const t = clampValue(input.elapsedTimeSeconds ?? 0, 0, 100);
  const rawPos = initialTrackSpeed * t + 0.5 * accelerationMps2 * t * t;
  const maxTrackLength = xB + 0.35;
  const cartPositionMeters = Math.min(maxTrackLength, rawPos);
  const cartInstantaneousSpeedMps =
    cartPositionMeters >= maxTrackLength
      ? 0
      : initialTrackSpeed + accelerationMps2 * t;

  const isFlagBlockingGateA =
    cartPositionMeters >= xA && cartPositionMeters <= xA + L;
  const isFlagBlockingGateB =
    cartPositionMeters >= xB && cartPositionMeters <= xB + L;

  // Uncertainty & Repeated-Trial Analysis
  const rulerRes = clampValue(input.rulerResolutionMeters ?? 0.001, 1e-5, 0.05);
  const timerRes = clampValue(input.timerResolutionSeconds ?? 0.001, 1e-5, 0.1);
  const validUserTrials = (rawTrials ?? []).filter(
    val => Number.isFinite(val) && val > 0
  );
  const effectiveTrialsList =
    validUserTrials.length > 0
      ? validUserTrials
      : [
          activeDisplayedTimeSeconds * 0.996,
          activeDisplayedTimeSeconds * 1.003,
          activeDisplayedTimeSeconds * 1.0,
          activeDisplayedTimeSeconds * 0.998,
          activeDisplayedTimeSeconds * 1.003,
        ];

  const trialCount = effectiveTrialsList.length;
  const meanDeltaTimeSeconds =
    effectiveTrialsList.reduce((sum, val) => sum + val, 0) / trialCount;

  const meanAbsoluteTimeDeviationSeconds =
    effectiveTrialsList.reduce(
      (sum, val) => sum + Math.abs(val - meanDeltaTimeSeconds),
      0
    ) / trialCount;

  const trials: PhotogateTrialRecord[] = effectiveTrialsList.map((dt, idx) => ({
    trialIndex: idx + 1,
    deltaTS: Number(dt.toFixed(6)),
    speedMps: Number((activeCharacteristicDistanceMeters / dt).toFixed(5)),
    absDeviationTimeS: Number(Math.abs(dt - meanDeltaTimeSeconds).toFixed(6)),
  }));

  const totalTimeUncertaintySeconds =
    meanAbsoluteTimeDeviationSeconds + timerRes * 0.5;
  const lengthUncertaintyMeters = rulerRes * 0.5;

  const meanMeasuredSpeedMps =
    activeCharacteristicDistanceMeters / meanDeltaTimeSeconds;
  const relativeUncertaintyFraction =
    lengthUncertaintyMeters / activeCharacteristicDistanceMeters +
    totalTimeUncertaintySeconds / meanDeltaTimeSeconds;
  const relativeUncertaintyPercent = relativeUncertaintyFraction * 100;
  const absoluteSpeedUncertaintyMps =
    meanMeasuredSpeedMps * relativeUncertaintyFraction;

  // Generate position-speed curve along track (0 to 1.2 m)
  const positionTimeSeries: { positionM: number; timeS: number; speedMps: number }[] = [];
  for (let i = 0; i <= 24; i++) {
    const pos = Number(((i / 24) * 1.2).toFixed(3));
    const spd =
      motionMode === 'inclined_track'
        ? Math.sqrt(initialTrackSpeed * initialTrackSpeed + 2 * accelerationMps2 * pos)
        : v0;
    const tAtPos =
      accelerationMps2 > 1e-8
        ? (spd - initialTrackSpeed) / accelerationMps2
        : pos / v0;
    positionTimeSeries.push({
      positionM: pos,
      timeS: Number(tAtPos.toFixed(4)),
      speedMps: Number(spd.toFixed(4)),
    });
  }

  return {
    isInputValid,
    motionMode,
    timerMode,
    flagLengthMeters: L,
    flagWidthM: L,
    flagLengthCm: L * 100,
    flagLengthMm: L * 1000,
    gateAPositionMeters: xA,
    gateAPositionM: xA,
    gateBPositionMeters: xB,
    gateBPositionM: xB,
    gateDistanceABMeters: sAB,
    distanceABM: sAB,
    accelerationMps2,
    trackAccelerationMps2: accelerationMps2,
    trueSpeedAtGateAMps,
    trueSpeedAtGateBMps,
    gateAInterruptionTimeSeconds,
    deltaTGateAS: gateAInterruptionTimeSeconds,
    gateAInterruptionTimeMs: gateAInterruptionTimeSeconds * 1000,
    gateBInterruptionTimeSeconds,
    deltaTGateBS: gateBInterruptionTimeSeconds,
    gateBInterruptionTimeMs: gateBInterruptionTimeSeconds * 1000,
    transitTimeABSeconds,
    deltaTABIntervalS: transitTimeABSeconds,
    measuredSpeedAtGateAMps,
    instantaneousSpeedGateAMps: measuredSpeedAtGateAMps,
    measuredSpeedAtGateBMps,
    instantaneousSpeedGateBMps: measuredSpeedAtGateBMps,
    measuredAverageSpeedABMps,
    averageSpeedABMps: measuredAverageSpeedABMps,
    activeDisplayedTimeSeconds,
    activeCalculatedSpeedMps,
    elapsedTimeSeconds: t,
    cartPositionMeters,
    cartInstantaneousSpeedMps,
    isFlagBlockingGateA,
    isFlagBlockingGateB,
    trialCount,
    trials,
    meanDeltaTimeSeconds,
    meanTimeS: meanDeltaTimeSeconds,
    meanAbsoluteTimeDeviationSeconds,
    totalTimeUncertaintySeconds,
    timeUncertaintyS: totalTimeUncertaintySeconds,
    lengthUncertaintyMeters,
    meanMeasuredSpeedMps,
    meanSpeedMps: meanMeasuredSpeedMps,
    relativeUncertaintyPercent,
    relativeSpeedUncertaintyPercent: relativeUncertaintyPercent,
    absoluteSpeedUncertaintyMps,
    speedUncertaintyMps: absoluteSpeedUncertaintyMps,
    positionTimeSeries,
  };
}

export interface FreeFallTrialRecord {
  trialIndex: number;
  fallTimeS: number;
  fallTimeSquaredS2: number;
  calculatedGravityMps2: number;
}

export interface FreeFallGravityInput {
  releaseHeightMeters?: number; // h (m, > 0, e.g. 0.20 to 2.00 m)
  dropHeightM?: number; // alias for releaseHeightMeters
  referenceGravityMps2?: number; // g_ref (m/s², default 9.80 m/s²)
  trueGravityMps2?: number; // alias for referenceGravityMps2
  measuredTimeSeconds?: number; // Optional explicit measured time t (s, > 0)
  elapsedTimeSeconds?: number; // t_anim (s, >= 0) for animated falling object
  enableAirResistance?: boolean; // Optional advanced non-ideal setting
  objectMassKg?: number; // m (kg, default 0.05 kg for steel cylinder)
  dragCoefficientCd?: number; // C_d (default 0.47)
  dragCoefficient?: number; // alias for dragCoefficientCd
  objectDiameterM?: number; // D (m) to compute crossSectionAreaM2 if provided
  crossSectionAreaM2?: number; // A (m², default 3.14e-4 m²)
  airDensityKgPerM3?: number; // ρ_air (kg/m³, default 1.225 kg/m³)
  heightInstrumentResolutionMeters?: number; // Δh_inst (m, default 0.001 m = 1 mm)
  timerInstrumentResolutionSeconds?: number; // Δt_inst (s, default 0.001 s = 1 ms)
  trialTimesSeconds?: number[]; // Repeated time measurements t_1, t_2, ...
  trialTimesS?: number[]; // alias for trialTimesSeconds
}

export interface FreeFallGravityOutput {
  isInputValid: boolean;
  releaseHeightMeters: number; // h (m)
  dropHeightM: number; // alias
  releaseHeightCm: number; // h (cm)
  referenceGravityMps2: number; // g_ref (m/s²)
  trueGravityMps2: number; // alias
  enableAirResistance: boolean;
  modelTypeLabelVi: string;
  // Theoretical ideal free-fall values
  idealFallTimeSeconds: number; // t_ideal = sqrt(2h / g_ref) (s)
  idealFallTimeS: number; // alias
  idealFallTimeMs: number; // t_ideal (ms)
  idealFallTimeSquaredSeconds2: number; // t_ideal² (s²)
  idealImpactSpeedMps: number; // v_ideal = sqrt(2*g_ref*h) (m/s)
  // Non-ideal air-resistance values
  airDragFallTimeS: number;
  terminalVelocityMps: number;
  effectiveFallTimeSeconds: number; // t_ideal or t_non_ideal (s)
  effectiveFallTimeS: number; // alias
  effectiveImpactSpeedMps: number;
  impactSpeedMps: number; // alias
  // Single measurement calculation g = 2h / t²
  activeMeasuredTimeSeconds: number;
  calculatedGravityMps2: number; // g_calc = 2h / t² (m/s²)
  measuredGravityMps2: number; // alias
  absoluteErrorVsReferenceMps2: number; // |g_calc - g_ref| (m/s²)
  relativeDiscrepancyPercent: number; // |g_calc - g_ref| / g_ref * 100 (%)
  relativeErrorVsReferencePercent: number; // alias
  // Real-time animation state at elapsedTimeSeconds
  elapsedTimeSeconds: number;
  fallenDistanceMeters: number; // s(t) (m)
  currentHeightAboveGateMeters: number; // h - s(t) (m)
  currentSpeedMps: number; // v(t) (m/s)
  hasReachedPhotogate: boolean;
  // Repeated-trial & uncertainty results
  trialCount: number;
  trials: FreeFallTrialRecord[];
  meanTimeSeconds: number;
  meanTimeS: number; // alias
  meanTimeSquaredS2: number;
  meanAbsoluteTimeDeviationSeconds: number;
  totalTimeUncertaintySeconds: number;
  timeUncertaintyS: number; // alias
  heightUncertaintyMeters: number;
  meanCalculatedGravityMps2: number; // g_bar = 2h / t_bar² (m/s²)
  relativeGravityUncertaintyPercent: number; // δg (%)
  absoluteGravityUncertaintyMps2: number; // Δg (m/s²)
  gravityUncertaintyMps2: number; // alias
  heightVsTimeSquaredCurve: { heightM: number; timeS: number; timeSquaredS2: number }[];
}

export function calculateFreeFallGravityPractical(
  input: FreeFallGravityInput
): FreeFallGravityOutput {
  const rawH = input.releaseHeightMeters ?? input.dropHeightM ?? 0.8;
  const rawG = input.referenceGravityMps2 ?? input.trueGravityMps2;
  const rawTrials = input.trialTimesSeconds ?? input.trialTimesS;

  const isHeightValid = Number.isFinite(rawH) && rawH > 0;
  const isGravityValid =
    rawG === undefined || (Number.isFinite(rawG) && rawG > 0);
  const isMeasTimeValid =
    input.measuredTimeSeconds === undefined ||
    (Number.isFinite(input.measuredTimeSeconds) && input.measuredTimeSeconds > 0);
  const isInputValid = isHeightValid && isGravityValid && isMeasTimeValid;

  const h = clampValue(isHeightValid ? rawH : 0.8, 0.05, 50);
  const gRef = clampValue(
    rawG !== undefined && isGravityValid ? rawG : PHYSICS_CONSTANTS.G_DEFAULT,
    0.5,
    100
  );
  const enableAirResistance = Boolean(input.enableAirResistance);

  const idealFallTimeSeconds = Math.sqrt((2 * h) / gRef);
  const idealFallTimeSquaredSeconds2 = idealFallTimeSeconds * idealFallTimeSeconds;
  const idealImpactSpeedMps = gRef * idealFallTimeSeconds;

  const m = clampValue(input.objectMassKg ?? 0.05, 1e-4, 100);
  const cd = clampValue(input.dragCoefficientCd ?? input.dragCoefficient ?? 0.47, 0.01, 5);
  const diam = clampValue(input.objectDiameterM ?? 0.02, 0.002, 1.0);
  const area = clampValue(
    input.crossSectionAreaM2 ?? Math.PI * 0.25 * diam * diam,
    1e-6,
    10
  );
  const rhoAir = clampValue(input.airDensityKgPerM3 ?? 1.225, 0.01, 20);
  const kDrag = 0.5 * cd * rhoAir * area;
  const vt = Math.sqrt((m * gRef) / kDrag);
  const expArg = Math.min(50, (gRef * h) / (vt * vt));
  const coshVal = Math.exp(expArg);
  const arcoshVal = Math.log(coshVal + Math.sqrt(Math.max(0, coshVal * coshVal - 1)));
  const airDragFallTimeS = (vt / gRef) * arcoshVal;
  const airDragImpactSpeedMps = vt * Math.tanh((gRef * airDragFallTimeS) / vt);

  const terminalVelocityMps = vt;
  const effectiveFallTimeSeconds = enableAirResistance
    ? airDragFallTimeS
    : idealFallTimeSeconds;
  const effectiveImpactSpeedMps = enableAirResistance
    ? airDragImpactSpeedMps
    : idealImpactSpeedMps;

  const activeMeasuredTimeSeconds =
    input.measuredTimeSeconds !== undefined && isMeasTimeValid
      ? clampValue(input.measuredTimeSeconds, 1e-4, 1000)
      : effectiveFallTimeSeconds;

  // Repeated-trial aggregation & uncertainty propagation
  const hRes = clampValue(input.heightInstrumentResolutionMeters ?? 0.001, 1e-5, 0.05);
  const tRes = clampValue(input.timerInstrumentResolutionSeconds ?? 0.001, 1e-5, 0.1);
  const validUserTrials = (rawTrials ?? []).filter(
    val => Number.isFinite(val) && val > 0
  );
  const effectiveTrials =
    validUserTrials.length > 0
      ? validUserTrials
      : [
          activeMeasuredTimeSeconds * 0.998,
          activeMeasuredTimeSeconds * 1.002,
          activeMeasuredTimeSeconds * 1.0,
          activeMeasuredTimeSeconds * 0.999,
          activeMeasuredTimeSeconds * 1.001,
        ];

  const trialCount = effectiveTrials.length;
  const meanTimeSeconds =
    effectiveTrials.reduce((sum, val) => sum + val, 0) / trialCount;
  const meanTimeSquaredS2 = meanTimeSeconds * meanTimeSeconds;

  const meanAbsoluteTimeDeviationSeconds =
    effectiveTrials.reduce((sum, val) => sum + Math.abs(val - meanTimeSeconds), 0) /
    trialCount;

  const trials: FreeFallTrialRecord[] = effectiveTrials.map((ti, idx) => ({
    trialIndex: idx + 1,
    fallTimeS: Number(ti.toFixed(5)),
    fallTimeSquaredS2: Number((ti * ti).toFixed(5)),
    calculatedGravityMps2: Number(((2 * h) / (ti * ti)).toFixed(4)),
  }));

  const totalTimeUncertaintySeconds = meanAbsoluteTimeDeviationSeconds + tRes * 0.5;
  const heightUncertaintyMeters = hRes * 0.5;

  const meanCalculatedGravityMps2 = (2 * h) / (meanTimeSeconds * meanTimeSeconds);
  const calculatedGravityMps2 = meanCalculatedGravityMps2;
  const absoluteErrorVsReferenceMps2 = Math.abs(meanCalculatedGravityMps2 - gRef);
  const relativeDiscrepancyPercent = (absoluteErrorVsReferenceMps2 / gRef) * 100;

  const relativeGravityUncertaintyFraction =
    heightUncertaintyMeters / h + (2 * totalTimeUncertaintySeconds) / meanTimeSeconds;
  const relativeGravityUncertaintyPercent = relativeGravityUncertaintyFraction * 100;
  const absoluteGravityUncertaintyMps2 =
    meanCalculatedGravityMps2 * relativeGravityUncertaintyFraction;

  // Real-time falling state at elapsedTimeSeconds
  const tRaw = clampValue(input.elapsedTimeSeconds ?? 0, 0, 1000);
  const tClamped = Math.min(tRaw, effectiveFallTimeSeconds);
  const hasReachedPhotogate = tRaw >= effectiveFallTimeSeconds - 1e-6;

  let fallenDistanceMeters = 0.5 * gRef * tClamped * tClamped;
  let currentSpeedMps = gRef * tClamped;

  if (enableAirResistance) {
    const u = (gRef * tClamped) / vt;
    fallenDistanceMeters = ((vt * vt) / gRef) * Math.log(Math.cosh(u));
    currentSpeedMps = vt * Math.tanh(u);
  }
  fallenDistanceMeters = Math.min(h, fallenDistanceMeters);
  const currentHeightAboveGateMeters = Math.max(0, h - fallenDistanceMeters);

  // Linearized curve h vs t^2
  const heightVsTimeSquaredCurve: {
    heightM: number;
    timeS: number;
    timeSquaredS2: number;
  }[] = [];
  for (let i = 0; i <= 12; i++) {
    const hStep = Number(((i / 12) * 2.0).toFixed(3));
    const t2Step = (2 * hStep) / meanCalculatedGravityMps2;
    heightVsTimeSquaredCurve.push({
      heightM: hStep,
      timeS: Number(Math.sqrt(t2Step).toFixed(4)),
      timeSquaredS2: Number(t2Step.toFixed(4)),
    });
  }

  return {
    isInputValid,
    releaseHeightMeters: h,
    dropHeightM: h,
    releaseHeightCm: h * 100,
    referenceGravityMps2: gRef,
    trueGravityMps2: gRef,
    enableAirResistance,
    modelTypeLabelVi: enableAirResistance
      ? 'Mô hình mở rộng có sức cản không khí (F_c = ½·C_d·ρ·A·v²)'
      : 'Mô hình rơi tự do chuẩn SGK (Bỏ qua sức cản không khí: h = ½·g·t²)',
    idealFallTimeSeconds,
    idealFallTimeS: idealFallTimeSeconds,
    idealFallTimeMs: idealFallTimeSeconds * 1000,
    idealFallTimeSquaredSeconds2,
    idealImpactSpeedMps,
    airDragFallTimeS,
    terminalVelocityMps,
    effectiveFallTimeSeconds,
    effectiveFallTimeS: effectiveFallTimeSeconds,
    effectiveImpactSpeedMps,
    impactSpeedMps: effectiveImpactSpeedMps,
    activeMeasuredTimeSeconds,
    calculatedGravityMps2,
    measuredGravityMps2: meanCalculatedGravityMps2,
    absoluteErrorVsReferenceMps2,
    relativeDiscrepancyPercent,
    relativeErrorVsReferencePercent: relativeDiscrepancyPercent,
    elapsedTimeSeconds: tRaw,
    fallenDistanceMeters,
    currentHeightAboveGateMeters,
    currentSpeedMps,
    hasReachedPhotogate,
    trialCount,
    trials,
    meanTimeSeconds,
    meanTimeS: meanTimeSeconds,
    meanTimeSquaredS2,
    meanAbsoluteTimeDeviationSeconds,
    totalTimeUncertaintySeconds,
    timeUncertaintyS: totalTimeUncertaintySeconds,
    heightUncertaintyMeters,
    meanCalculatedGravityMps2,
    relativeGravityUncertaintyPercent,
    absoluteGravityUncertaintyMps2,
    gravityUncertaintyMps2: absoluteGravityUncertaintyMps2,
    heightVsTimeSquaredCurve,
  };
}

export type FluidDragShapePresetId =
  | 'sphere'
  | 'streamlined_teardrop'
  | 'streamlined_body'
  | 'flat_disk'
  | 'cylinder'
  | 'hemisphere_cup'
  | 'cube'
  | 'parachute';

export type FluidBodyShapePreset = FluidDragShapePresetId;

export type FluidRegimeClassification =
  | 'stationary'
  | 'stokes_laminar'
  | 'stokes_laminar_low_re'
  | 'quadratic_newton'
  | 'transitional_intermediate_re'
  | 'quadratic_newton_high_re';

export interface FluidDragAndArchimedesInput {
  // Part A: Archimedes buoyancy inputs
  objectVolumeM3?: number; // V_object (m³, > 0)
  objectDensityKgPerM3?: number; // ρ_object (kg/m³, > 0)
  fluidDensityKgPerM3?: number; // ρ_fluid (kg/m³, > 0)
  fluidViscosityPaS?: number; // η (Pa·s, > 0)
  fluidDynamicViscosityPaS?: number; // alias for fluidViscosityPaS
  immersionFraction?: number; // f_imm ∈ [0, 1]
  immersedFraction?: number; // alias for immersionFraction
  gravityMps2?: number; // g (m/s², default 9.8)
  // Part B: Fluid drag inputs
  shapePresetId?: FluidDragShapePresetId;
  shapePreset?: FluidDragShapePresetId; // alias
  customDragCoefficientCd?: number; // C_d (> 0)
  characteristicDiameterMeters?: number; // D (m, > 0)
  characteristicDiameterM?: number; // alias
  crossSectionAreaM2?: number; // A (m², > 0)
  motionSpeedMps?: number; // v (m/s, >= 0)
  flowSpeedMps?: number; // alias for motionSpeedMps
}

export interface FluidDragAndArchimedesOutput {
  isInputValid: boolean;
  // Part A: Archimedes outputs
  objectVolumeM3: number;
  objectVolumeCm3: number;
  objectDensityKgPerM3: number;
  fluidDensityKgPerM3: number;
  fluidViscosityPaS: number;
  gravityMps2: number;
  immersionFraction: number;
  freeEquilibriumImmersionFraction: number;
  displacedVolumeM3: number;
  displacedVolumeCm3: number;
  objectMassKg: number;
  actualWeightN: number;
  weightInAirN: number; // alias for actualWeightN
  buoyantForceN: number;
  fullImmersionBuoyantForceN: number;
  apparentWeightN: number;
  signedWeightMinusBuoyancyN: number;
  buoyancyState: 'floating' | 'neutral' | 'sinking';
  // Part B: Fluid drag outputs
  shapePresetId: FluidDragShapePresetId;
  shapeNameVi: string;
  dragCoefficientCd: number;
  dragCoefficient: number; // alias
  characteristicDiameterMeters: number;
  characteristicDiameterM: number; // alias
  crossSectionAreaM2: number;
  motionSpeedMps: number;
  flowSpeedMps: number; // alias
  reynoldsNumber: number;
  dragRegime: 'stokes_laminar' | 'quadratic_newton';
  activeDragLawNameVi: string;
  regimeAssumptionsVi: string;
  stokesDragForceN: number;
  quadraticDragForceN: number;
  activeDragForceN: number;
  netForceWhenMovingDownwardN: number;
  terminalVelocityMps: number;
  buoyancyVsDragDistinctionVi: string;
  speedSweepCurve: {
    speedMps: number;
    stokesDragN: number;
    quadraticDragN: number;
    activeDragN: number;
  }[];
}

export const FLUID_DRAG_SHAPE_PRESETS: Record<
  FluidDragShapePresetId,
  { nameVi: string; labelVi: string; cd: number; dragCoefficient: number }
> = {
  sphere: {
    nameVi: 'Hình cầu nhẵn (Sphere — C_d = 0.47)',
    labelVi: 'Hình cầu nhẵn',
    cd: 0.47,
    dragCoefficient: 0.47,
  },
  streamlined_teardrop: {
    nameVi: 'Hình giọt nước khí động học (Streamlined — C_d = 0.04)',
    labelVi: 'Hình giọt nước khí động học',
    cd: 0.04,
    dragCoefficient: 0.04,
  },
  streamlined_body: {
    nameVi: 'Hình giọt nước khí động học (Streamlined — C_d = 0.04)',
    labelVi: 'Hình giọt nước khí động học',
    cd: 0.04,
    dragCoefficient: 0.04,
  },
  cylinder: {
    nameVi: 'Hình trụ tròn đặt ngang (Cylinder — C_d = 0.82)',
    labelVi: 'Hình trụ tròn',
    cd: 0.82,
    dragCoefficient: 0.82,
  },
  cube: {
    nameVi: 'Khối lập phương (Cube — C_d = 1.05)',
    labelVi: 'Khối lập phương',
    cd: 1.05,
    dragCoefficient: 1.05,
  },
  flat_disk: {
    nameVi: 'Đĩa phẳng vuông góc dòng chảy (Flat Disk — C_d = 1.17)',
    labelVi: 'Đĩa phẳng vuông góc',
    cd: 1.17,
    dragCoefficient: 1.17,
  },
  hemisphere_cup: {
    nameVi: 'Bán cầu lõm (Dù nhảy / Hemisphere Cup — C_d = 1.42)',
    labelVi: 'Bán cầu lõm (Dù)',
    cd: 1.42,
    dragCoefficient: 1.42,
  },
  parachute: {
    nameVi: 'Vòm dù nhảy (Parachute — C_d = 1.40)',
    labelVi: 'Vòm dù nhảy',
    cd: 1.4,
    dragCoefficient: 1.4,
  },
};

export function calculateFluidDragAndArchimedes(
  input: FluidDragAndArchimedesInput
): FluidDragAndArchimedesOutput {
  const rawVol = input.objectVolumeM3 ?? 0.0005;
  const rawObjDens = input.objectDensityKgPerM3 ?? 2700;
  const rawFluidDens = input.fluidDensityKgPerM3 ?? 1000;
  const rawSpeed = input.motionSpeedMps ?? input.flowSpeedMps ?? 1.0;
  const rawImm = input.immersionFraction ?? input.immersedFraction ?? 1.0;
  const rawEta = input.fluidViscosityPaS ?? input.fluidDynamicViscosityPaS ?? 1.0e-3;

  const isVolValid = Number.isFinite(rawVol) && rawVol > 0;
  const isObjDensValid = Number.isFinite(rawObjDens) && rawObjDens > 0;
  const isFluidDensValid = Number.isFinite(rawFluidDens) && rawFluidDens > 0;
  const isSpeedValid = Number.isFinite(rawSpeed) && rawSpeed >= 0;
  const isImmValid =
    Number.isFinite(rawImm) && rawImm >= 0 && rawImm <= 1;
  const isInputValid =
    isVolValid && isObjDensValid && isFluidDensValid && isSpeedValid && isImmValid;

  const V = clampValue(isVolValid ? rawVol : 0.0005, 1e-9, 100);
  const rhoObj = clampValue(isObjDensValid ? rawObjDens : 2700, 1, 25000);
  const rhoFluid = clampValue(isFluidDensValid ? rawFluidDens : 1000, 0.1, 20000);
  const eta = clampValue(rawEta, 1e-6, 100);
  const g = clampValue(input.gravityMps2 ?? PHYSICS_CONSTANTS.G_DEFAULT, 0.1, 100);
  const fImm = clampValue(isImmValid ? rawImm : 1.0, 0, 1);

  const freeEquilibriumImmersionFraction = Math.min(1, rhoObj / rhoFluid);
  const displacedVolumeM3 = fImm * V;
  const objectMassKg = rhoObj * V;
  const actualWeightN = objectMassKg * g;
  const buoyantForceN = rhoFluid * g * displacedVolumeM3;
  const fullImmersionBuoyantForceN = rhoFluid * g * V;
  const signedWeightMinusBuoyancyN = actualWeightN - buoyantForceN;
  const apparentWeightN = Math.max(0, signedWeightMinusBuoyancyN);

  let buoyancyState: 'floating' | 'neutral' | 'sinking' = 'sinking';
  if (Math.abs(rhoObj - rhoFluid) <= 1.0) {
    buoyancyState = 'neutral';
  } else if (rhoObj < rhoFluid) {
    buoyancyState = 'floating';
  }

  const shapePresetId: FluidDragShapePresetId =
    input.shapePresetId ?? input.shapePreset ?? 'sphere';
  const presetMeta =
    FLUID_DRAG_SHAPE_PRESETS[shapePresetId] ?? FLUID_DRAG_SHAPE_PRESETS.sphere;
  const dragCoefficientCd =
    input.customDragCoefficientCd !== undefined &&
    Number.isFinite(input.customDragCoefficientCd) &&
    input.customDragCoefficientCd > 0
      ? clampValue(input.customDragCoefficientCd, 0.01, 5.0)
      : presetMeta.cd;

  const equivalentSphereDiameter = Math.cbrt((6 * V) / Math.PI);
  const rawD = input.characteristicDiameterMeters ?? input.characteristicDiameterM;
  const D =
    rawD !== undefined && Number.isFinite(rawD) && rawD > 0
      ? clampValue(rawD, 1e-5, 20)
      : equivalentSphereDiameter;

  const A =
    input.crossSectionAreaM2 !== undefined &&
    Number.isFinite(input.crossSectionAreaM2) &&
    input.crossSectionAreaM2 > 0
      ? clampValue(input.crossSectionAreaM2, 1e-8, 200)
      : 0.25 * Math.PI * D * D;

  const v = clampValue(isSpeedValid ? rawSpeed : 0, 0, 500);
  const reynoldsNumber = (rhoFluid * v * D) / eta;

  const stokesDragForceN = 3 * Math.PI * eta * D * v;
  const quadraticDragForceN = 0.5 * dragCoefficientCd * rhoFluid * A * v * v;

  const isStokes = reynoldsNumber < 1.0;
  const dragRegime: 'stokes_laminar' | 'quadratic_newton' = isStokes
    ? 'stokes_laminar'
    : 'quadratic_newton';
  const activeDragForceN = isStokes ? stokesDragForceN : quadraticDragForceN;
  const activeDragLawNameVi = isStokes
    ? 'Định luật nhớt Stokes (Miền dòng chảy tầng Re < 1): F_c = 3π·η·D·v'
    : 'Định luật cản bậc hai Newton (Re ≥ 1): F_c = ½·C_d·ρ_fluid·A·v²';
  const regimeAssumptionsVi = isStokes
    ? 'Miền số Reynolds rất nhỏ (Re < 1): Dòng chảy tầng hoàn toàn quanh vật kích thước nhỏ chuyển động chậm trong chất lưu có độ nhớt η; lực cản tỉ lệ bậc nhất với tốc độ v.'
    : 'Miền số Reynolds lớn (Re ≥ 1): Lực quán tính chất lưu chiếm ưu thế so với lực nhớt; lực cản tỉ lệ với diện tích mặt cản A và bình phương tốc độ v². Không áp dụng công thức Stokes ở miền này.';

  const netForceWhenMovingDownwardN = actualWeightN - buoyantForceN - activeDragForceN;

  let terminalVelocityMps = 0;
  if (actualWeightN > fullImmersionBuoyantForceN) {
    const netBuoyantWeight = actualWeightN - fullImmersionBuoyantForceN;
    const vtQuad = Math.sqrt(
      (2 * netBuoyantWeight) / (dragCoefficientCd * rhoFluid * A)
    );
    const reAtVtQuad = (rhoFluid * vtQuad * D) / eta;
    if (reAtVtQuad < 1.0) {
      terminalVelocityMps = netBuoyantWeight / (3 * Math.PI * eta * D);
    } else {
      terminalVelocityMps = vtQuad;
    }
  }

  const speedSweepCurve: {
    speedMps: number;
    stokesDragN: number;
    quadraticDragN: number;
    activeDragN: number;
  }[] = [];
  for (let i = 0; i <= 20; i++) {
    const sv = Number(((i / 20) * 4.0).toFixed(2));
    const stDrag = 3 * Math.PI * eta * D * sv;
    const qDrag = 0.5 * dragCoefficientCd * rhoFluid * A * sv * sv;
    const reStep = (rhoFluid * sv * D) / eta;
    speedSweepCurve.push({
      speedMps: sv,
      stokesDragN: Number(stDrag.toFixed(4)),
      quadraticDragN: Number(qDrag.toFixed(4)),
      activeDragN: Number((reStep < 1 ? stDrag : qDrag).toFixed(4)),
    });
  }

  return {
    isInputValid,
    objectVolumeM3: V,
    objectVolumeCm3: V * 1e6,
    objectDensityKgPerM3: rhoObj,
    fluidDensityKgPerM3: rhoFluid,
    fluidViscosityPaS: eta,
    gravityMps2: g,
    immersionFraction: fImm,
    freeEquilibriumImmersionFraction,
    displacedVolumeM3,
    displacedVolumeCm3: displacedVolumeM3 * 1e6,
    objectMassKg,
    actualWeightN,
    weightInAirN: actualWeightN,
    buoyantForceN,
    fullImmersionBuoyantForceN,
    apparentWeightN,
    signedWeightMinusBuoyancyN,
    buoyancyState,
    shapePresetId,
    shapeNameVi: presetMeta.nameVi,
    dragCoefficientCd,
    dragCoefficient: dragCoefficientCd,
    characteristicDiameterMeters: D,
    characteristicDiameterM: D,
    crossSectionAreaM2: A,
    motionSpeedMps: v,
    flowSpeedMps: v,
    reynoldsNumber,
    dragRegime,
    activeDragLawNameVi,
    regimeAssumptionsVi,
    stokesDragForceN,
    quadraticDragForceN,
    activeDragForceN,
    netForceWhenMovingDownwardN,
    terminalVelocityMps,
    buoyancyVsDragDistinctionVi:
      'Phân biệt bản chất vật lý: Lực đẩy Archimedes F_A = ρ_fluid·g·V_chìm luôn hướng thẳng đứng từ dưới lên và chỉ phụ thuộc thể tích phần chất lưu bị chiếm chỗ. Ngược lại, lực cản chất lưu F_c luôn ngược chiều vận tốc chuyển động tương đối của vật và bằng 0 khi v = 0.',
    speedSweepCurve,
  };
}

export interface DensityAndHydrostaticInput {
  // Part A: Density measurement inputs
  objectMassKg?: number; // m (kg, > 0)
  solidMassKg?: number; // alias for objectMassKg
  objectVolumeM3?: number; // V (m³, > 0)
  solidVolumeM3?: number; // alias for objectVolumeM3
  contactAreaM2?: number; // S (m², > 0)
  // Part B: Hydrostatic pressure inputs
  fluidDensityKgPerM3?: number; // ρ_fluid (kg/m³, > 0)
  liquidDensityKgPerM3?: number; // alias for fluidDensityKgPerM3
  sensorDepthMeters?: number; // h (m, >= 0)
  sensorDepthM?: number; // alias
  secondarySensorDepthMeters?: number; // h_2 (m, >= 0)
  referenceDepthM?: number; // alias for secondarySensorDepthMeters
  containerLiquidDepthMeters?: number; // H_max (m, > 0)
  containerDepthM?: number; // alias
  atmosphericPressurePa?: number; // p_atm (Pa, >= 0, default 101325 Pa)
  gravityMps2?: number; // g (m/s², default 9.8 m/s²)
}

export interface DensityAndHydrostaticOutput {
  isInputValid: boolean;
  // Part A: Density outputs
  objectMassKg: number;
  solidMassKg: number; // alias
  objectMassGrams: number;
  objectVolumeM3: number;
  solidVolumeM3: number; // alias
  objectVolumeCm3: number;
  objectVolumeLiters: number;
  calculatedDensityKgPerM3: number;
  solidDensityKgPerM3: number; // alias
  calculatedDensityGPerCm3: number;
  solidDensityGPerCm3: number; // alias
  specificWeightNPerM3: number; // d = ρ * g
  contactAreaM2: number;
  normalForceN: number;
  surfacePressurePa: number;
  willFloatInCurrentFluid: boolean;
  // Part B: Hydrostatic pressure outputs
  fluidDensityKgPerM3: number;
  liquidDensityKgPerM3: number; // alias
  gravityMps2: number;
  containerLiquidDepthMeters: number;
  containerDepthM: number; // alias
  sensorDepthMeters: number;
  sensorDepthM: number; // alias
  sensorDepthCm: number;
  secondarySensorDepthMeters: number;
  referenceDepthM: number; // alias
  atmosphericPressurePa: number;
  atmosphericPressureKPa: number;
  gaugePressurePa: number;
  hydrostaticGaugePressurePa: number; // alias
  gaugePressureKPa: number;
  absolutePressurePa: number;
  absolutePressureKPa: number;
  pressureDifferencePa: number;
  pressureDifferenceFromRefPa: number; // alias
  pressureDifferenceKPa: number;
  waterManometerHeadDifferenceMeters: number;
  manometerWaterColumnCm: number; // alias in cmH2O
  depthProfileCurve: {
    depthM: number;
    gaugePressurePa: number;
    gaugePressureKPa: number;
    absolutePressurePa: number;
    absolutePressureKPa: number;
  }[];
}

export function calculateDensityAndHydrostaticPressure(
  input: DensityAndHydrostaticInput
): DensityAndHydrostaticOutput {
  const rawMass = input.objectMassKg ?? input.solidMassKg ?? 0.54;
  const rawVol = input.objectVolumeM3 ?? input.solidVolumeM3 ?? 0.0002;
  const rawFluid = input.fluidDensityKgPerM3 ?? input.liquidDensityKgPerM3 ?? 1000;
  const rawDepth = input.sensorDepthMeters ?? input.sensorDepthM ?? 0.8;
  const rawRefDepth =
    input.secondarySensorDepthMeters ?? input.referenceDepthM ?? 0.2;
  const rawHMax =
    input.containerLiquidDepthMeters ?? input.containerDepthM ?? 1.5;

  const isMassValid = Number.isFinite(rawMass) && rawMass > 0;
  const isVolValid = Number.isFinite(rawVol) && rawVol > 0;
  const isFluidValid = Number.isFinite(rawFluid) && rawFluid > 0;
  const isDepthValid = Number.isFinite(rawDepth) && rawDepth >= 0;
  const isAtmValid =
    input.atmosphericPressurePa === undefined ||
    (Number.isFinite(input.atmosphericPressurePa) && input.atmosphericPressurePa >= 0);

  const isInputValid =
    isMassValid && isVolValid && isFluidValid && isDepthValid && isAtmValid;

  const m = clampValue(isMassValid ? rawMass : 0.54, 1e-6, 1e6);
  const V = clampValue(isVolValid ? rawVol : 0.0002, 1e-9, 1e4);
  const rhoFluid = clampValue(isFluidValid ? rawFluid : 1000, 1, 25000);
  const g = clampValue(input.gravityMps2 ?? PHYSICS_CONSTANTS.G_DEFAULT, 0.1, 100);
  const pAtm = clampValue(
    input.atmosphericPressurePa !== undefined && isAtmValid
      ? input.atmosphericPressurePa
      : 101325,
    0,
    1e7
  );
  const hMax = clampValue(rawHMax, 0.1, 100);
  const h = clampValue(isDepthValid ? rawDepth : 0.8, 0, hMax);
  const h2 = clampValue(
    Number.isFinite(rawRefDepth) && rawRefDepth >= 0 ? rawRefDepth : 0,
    0,
    hMax
  );
  const contactAreaM2 = clampValue(input.contactAreaM2 ?? 0.01, 1e-6, 100);

  const calculatedDensityKgPerM3 = m / V;
  const calculatedDensityGPerCm3 = calculatedDensityKgPerM3 / 1000;
  const specificWeightNPerM3 = calculatedDensityKgPerM3 * g;
  const normalForceN = m * g;
  const surfacePressurePa = normalForceN / contactAreaM2;
  const willFloatInCurrentFluid = calculatedDensityKgPerM3 < rhoFluid;

  const gaugePressurePa = rhoFluid * g * h;
  const absolutePressurePa = pAtm + gaugePressurePa;
  const pressureDifferencePa = rhoFluid * g * Math.abs(h - h2);
  const waterManometerHeadDifferenceMeters = gaugePressurePa / (1000 * g);
  const manometerWaterColumnCm = waterManometerHeadDifferenceMeters * 100;

  const depthProfileCurve: {
    depthM: number;
    gaugePressurePa: number;
    gaugePressureKPa: number;
    absolutePressurePa: number;
    absolutePressureKPa: number;
  }[] = [];
  for (let i = 0; i <= 12; i++) {
    const dStep = Number(((i / 12) * hMax).toFixed(3));
    const gPa = rhoFluid * g * dStep;
    const aPa = pAtm + gPa;
    depthProfileCurve.push({
      depthM: dStep,
      gaugePressurePa: Number(gPa.toFixed(1)),
      gaugePressureKPa: Number((gPa / 1000).toFixed(2)),
      absolutePressurePa: Number(aPa.toFixed(1)),
      absolutePressureKPa: Number((aPa / 1000).toFixed(2)),
    });
  }

  return {
    isInputValid,
    objectMassKg: m,
    solidMassKg: m,
    objectMassGrams: m * 1000,
    objectVolumeM3: V,
    solidVolumeM3: V,
    objectVolumeCm3: V * 1e6,
    objectVolumeLiters: V * 1000,
    calculatedDensityKgPerM3,
    solidDensityKgPerM3: calculatedDensityKgPerM3,
    calculatedDensityGPerCm3,
    solidDensityGPerCm3: calculatedDensityGPerCm3,
    specificWeightNPerM3,
    contactAreaM2,
    normalForceN,
    surfacePressurePa,
    willFloatInCurrentFluid,
    fluidDensityKgPerM3: rhoFluid,
    liquidDensityKgPerM3: rhoFluid,
    gravityMps2: g,
    containerLiquidDepthMeters: hMax,
    containerDepthM: hMax,
    sensorDepthMeters: h,
    sensorDepthM: h,
    sensorDepthCm: h * 100,
    secondarySensorDepthMeters: h2,
    referenceDepthM: h2,
    atmosphericPressurePa: pAtm,
    atmosphericPressureKPa: pAtm / 1000,
    gaugePressurePa,
    hydrostaticGaugePressurePa: gaugePressurePa,
    gaugePressureKPa: gaugePressurePa / 1000,
    absolutePressurePa,
    absolutePressureKPa: absolutePressurePa / 1000,
    pressureDifferencePa,
    pressureDifferenceFromRefPa: pressureDifferencePa,
    pressureDifferenceKPa: pressureDifferencePa / 1000,
    waterManometerHeadDifferenceMeters,
    manometerWaterColumnCm,
    depthProfileCurve,
  };
}

// ============================================================================
// PHASE 3.6 — GRADE 11 KNTT CORE EXPERIMENTS (#39–#41)
// ============================================================================

// ----------------------------------------------------------------------------
// 39. Damped, Forced Oscillations & Mechanical Resonance (exp_g11_damped_forced_resonance)
// ----------------------------------------------------------------------------

export type OscillationStudyMode = 'free' | 'damped' | 'forced_resonance';
export type DampingRegimeType = 'undamped' | 'underdamped' | 'critically_damped' | 'overdamped';

export interface DampedForcedResonanceInput {
  mode?: OscillationStudyMode;
  massKg: number;
  springConstantNPerM: number;
  dampingCoeffNsPerM: number;
  comparisonDampingCoeffNsPerM?: number;
  initialDisplacementM?: number;
  initialVelocityMps?: number;
  drivingForceAmplitudeN?: number;
  drivingAngularFrequencyRadPerS?: number;
  elapsedTimeS?: number;
  simulationDurationS?: number;
}

export interface DampedForcedTimePoint {
  timeS: number;
  displacementM: number;
  velocityMps: number;
  accelerationMps2: number;
  undampedFreeDisplacementM: number;
  comparisonDampedDisplacementM: number;
  underdampedRefM: number;
  criticallyDampedRefM: number;
  overdampedRefM: number;
  upperEnvelopeM: number;
  lowerEnvelopeM: number;
  mechanicalEnergyJ: number;
}

export interface ResonanceSweepPoint {
  omegaRadPerS: number;
  frequencyHz: number;
  frequencyRatio: number;
  amplitudeCurrentM: number;
  amplitudeLightDampingM: number;
  amplitudeHeavyDampingM: number;
  phaseLagRad: number;
  phaseLagDeg: number;
}

export interface DampedForcedResonanceOutput {
  mode: OscillationStudyMode;
  massKg: number;
  springConstantNPerM: number;
  dampingCoeffNsPerM: number;
  effectiveDampingCoeffNsPerM: number;
  naturalAngularFrequencyRadPerS: number;
  naturalFrequencyHz: number;
  naturalPeriodS: number;
  dampingFactorBetaPerS: number;
  criticalDampingCoeffNsPerM: number;
  dampingRatioZeta: number;
  dampingRegime: DampingRegimeType;
  dampedAngularFrequencyRadPerS: number;
  dampedQuasiPeriodS: number | null;
  logarithmicDecrement: number;
  qualityFactorQ: number;
  drivingForceAmplitudeN: number;
  drivingAngularFrequencyRadPerS: number;
  drivingFrequencyHz: number;
  frequencyRatioOmegaToOmega0: number;
  steadyStateAmplitudeM: number;
  steadyStatePhaseLagRad: number;
  steadyStatePhaseLagDeg: number;
  hasDisplacementResonancePeak: boolean;
  displacementResonanceOmegaRadPerS: number;
  displacementResonanceFrequencyHz: number;
  peakDisplacementAmplitudeM: number;
  amplitudeAtNaturalFrequencyM: number;
  velocityResonanceOmegaRadPerS: number;
  currentDisplacementM: number;
  currentVelocityMps: number;
  currentAccelerationMps2: number;
  currentMechanicalEnergyJ: number;
  initialMechanicalEnergyJ: number;
  timeSeriesData: DampedForcedTimePoint[];
  resonanceSweepData: ResonanceSweepPoint[];
}

function evaluateTransientOscillatorState(
  m: number,
  k: number,
  b: number,
  x0: number,
  v0: number,
  t: number
): { x: number; v: number; a: number; envelope: number } {
  const omega0 = Math.sqrt(k / m);
  const beta = b / (2 * m);
  const time = Math.max(0, t);

  if (beta <= 1e-9) {
    // Undamped simple harmonic oscillation
    const cosWt = Math.cos(omega0 * time);
    const sinWt = Math.sin(omega0 * time);
    const c1 = x0;
    const c2 = omega0 > 1e-9 ? v0 / omega0 : 0;
    const x = c1 * cosWt + c2 * sinWt;
    const v = -c1 * omega0 * sinWt + c2 * omega0 * cosWt;
    const a = -omega0 * omega0 * x;
    const amp = Math.hypot(c1, c2);
    return { x, v, a, envelope: amp };
  }

  const tol = 1e-6 * omega0;
  if (beta < omega0 - tol) {
    // Underdamped (beta < omega0)
    const omegaD = Math.sqrt(Math.max(1e-12, omega0 * omega0 - beta * beta));
    const c1 = x0;
    const c2 = (v0 + beta * x0) / omegaD;
    const expTerm = Math.exp(-beta * time);
    const cosWd = Math.cos(omegaD * time);
    const sinWd = Math.sin(omegaD * time);
    const x = expTerm * (c1 * cosWd + c2 * sinWd);
    const v =
      expTerm *
      ((-beta * c1 + omegaD * c2) * cosWd + (-beta * c2 - omegaD * c1) * sinWd);
    const a = -(b / m) * v - (k / m) * x;
    const amp0 = Math.hypot(c1, c2);
    return { x, v, a, envelope: amp0 * expTerm };
  }

  if (Math.abs(beta - omega0) <= tol) {
    // Critically damped (beta == omega0)
    const c1 = x0;
    const c2 = v0 + beta * x0;
    const expTerm = Math.exp(-beta * time);
    const x = expTerm * (c1 + c2 * time);
    const v = expTerm * (c2 - beta * (c1 + c2 * time));
    const a = -(b / m) * v - (k / m) * x;
    return { x, v, a, envelope: Math.abs(x) };
  }

  // Overdamped (beta > omega0)
  const gamma = Math.sqrt(Math.max(1e-12, beta * beta - omega0 * omega0));
  const r1 = -beta + gamma;
  const r2 = -beta - gamma;
  const c1 = (v0 - r2 * x0) / (2 * gamma);
  const c2 = (r1 * x0 - v0) / (2 * gamma);
  const e1 = Math.exp(r1 * time);
  const e2 = Math.exp(r2 * time);
  const x = c1 * e1 + c2 * e2;
  const v = c1 * r1 * e1 + c2 * r2 * e2;
  const a = -(b / m) * v - (k / m) * x;
  return { x, v, a, envelope: Math.abs(x) };
}

function evaluateForcedSteadyAmplitudeAndPhase(
  m: number,
  k: number,
  b: number,
  f0: number,
  omega: number
): { amplitudeM: number; phaseLagRad: number } {
  const realPart = k - m * omega * omega;
  const imagPart = b * omega;
  const denom = Math.hypot(realPart, imagPart);
  const amplitudeM = denom > 1e-9 ? f0 / denom : f0 / 1e-9;
  const phaseLagRad = Math.atan2(imagPart, realPart);
  return { amplitudeM, phaseLagRad };
}

export function calculateDampedForcedResonance(
  input: DampedForcedResonanceInput
): DampedForcedResonanceOutput {
  const mode: OscillationStudyMode = input.mode ?? 'damped';
  const massKg = Math.max(0.05, input.massKg);
  const springConstantNPerM = Math.max(0.5, input.springConstantNPerM);
  const rawDamping = Math.max(0, input.dampingCoeffNsPerM);
  const effectiveDampingCoeffNsPerM = mode === 'free' ? 0 : rawDamping;
  const comparisonDamping = Math.max(
    0,
    input.comparisonDampingCoeffNsPerM ?? (rawDamping > 0 ? rawDamping * 2.2 : 0.6)
  );
  const x0 = input.initialDisplacementM ?? 0.08;
  const v0 = input.initialVelocityMps ?? 0;
  const drivingForceAmplitudeN =
    mode === 'forced_resonance' ? Math.max(0, input.drivingForceAmplitudeN ?? 1.2) : Math.max(0, input.drivingForceAmplitudeN ?? 1.2);
  const naturalAngularFrequencyRadPerS = Math.sqrt(springConstantNPerM / massKg);
  const naturalFrequencyHz = naturalAngularFrequencyRadPerS / (2 * Math.PI);
  const naturalPeriodS = (2 * Math.PI) / naturalAngularFrequencyRadPerS;

  const drivingAngularFrequencyRadPerS = Math.max(
    0.1,
    input.drivingAngularFrequencyRadPerS ?? naturalAngularFrequencyRadPerS
  );
  const drivingFrequencyHz = drivingAngularFrequencyRadPerS / (2 * Math.PI);
  const frequencyRatioOmegaToOmega0 =
    drivingAngularFrequencyRadPerS / naturalAngularFrequencyRadPerS;

  const criticalDampingCoeffNsPerM = 2 * Math.sqrt(springConstantNPerM * massKg);
  const dampingFactorBetaPerS = effectiveDampingCoeffNsPerM / (2 * massKg);
  const dampingRatioZeta = effectiveDampingCoeffNsPerM / criticalDampingCoeffNsPerM;

  let dampingRegime: DampingRegimeType = 'undamped';
  if (effectiveDampingCoeffNsPerM <= 1e-7) {
    dampingRegime = 'undamped';
  } else if (Math.abs(dampingRatioZeta - 1) <= 1e-3) {
    dampingRegime = 'critically_damped';
  } else if (dampingRatioZeta < 1) {
    dampingRegime = 'underdamped';
  } else {
    dampingRegime = 'overdamped';
  }

  const dampedAngularFrequencyRadPerS =
    dampingFactorBetaPerS < naturalAngularFrequencyRadPerS
      ? Math.sqrt(
          naturalAngularFrequencyRadPerS * naturalAngularFrequencyRadPerS -
            dampingFactorBetaPerS * dampingFactorBetaPerS
        )
      : 0;
  const dampedQuasiPeriodS =
    dampedAngularFrequencyRadPerS > 1e-6
      ? (2 * Math.PI) / dampedAngularFrequencyRadPerS
      : null;
  const logarithmicDecrement =
    dampedQuasiPeriodS !== null ? dampingFactorBetaPerS * dampedQuasiPeriodS : 0;
  const qualityFactorQ =
    effectiveDampingCoeffNsPerM > 1e-6
      ? Math.sqrt(massKg * springConstantNPerM) / effectiveDampingCoeffNsPerM
      : 999;

  // Forced oscillation & true displacement-resonance peak calculation
  // For m x'' + b x' + k x = F0 cos(omega t):
  // A(omega) = F0 / sqrt((k - m omega^2)^2 + (b omega)^2)
  // Peak occurs where d/d(omega)[(omega0^2 - omega^2)^2 + 4 beta^2 omega^2] = 0
  // => omega_res,disp = sqrt(omega0^2 - 2 beta^2) when omega0^2 > 2 beta^2, else 0.
  const bForForced = Math.max(0.02, rawDamping);
  const betaForced = bForForced / (2 * massKg);
  const steady = evaluateForcedSteadyAmplitudeAndPhase(
    massKg,
    springConstantNPerM,
    bForForced,
    drivingForceAmplitudeN,
    drivingAngularFrequencyRadPerS
  );

  const omega0Sq = naturalAngularFrequencyRadPerS * naturalAngularFrequencyRadPerS;
  const twoBetaSq = 2 * betaForced * betaForced;
  const hasDisplacementResonancePeak = omega0Sq > twoBetaSq;
  const displacementResonanceOmegaRadPerS = hasDisplacementResonancePeak
    ? Math.sqrt(omega0Sq - twoBetaSq)
    : 0;
  const displacementResonanceFrequencyHz =
    displacementResonanceOmegaRadPerS / (2 * Math.PI);
  const peakDisplacementAmplitudeM = evaluateForcedSteadyAmplitudeAndPhase(
    massKg,
    springConstantNPerM,
    bForForced,
    drivingForceAmplitudeN,
    displacementResonanceOmegaRadPerS
  ).amplitudeM;
  const amplitudeAtNaturalFrequencyM = evaluateForcedSteadyAmplitudeAndPhase(
    massKg,
    springConstantNPerM,
    bForForced,
    drivingForceAmplitudeN,
    naturalAngularFrequencyRadPerS
  ).amplitudeM;

  const elapsedTimeS = Math.max(0, input.elapsedTimeS ?? 0);
  const initialMechanicalEnergyJ =
    0.5 * springConstantNPerM * x0 * x0 + 0.5 * massKg * v0 * v0;

  // Current state at elapsedTimeS
  let currentDisplacementM = 0;
  let currentVelocityMps = 0;
  let currentAccelerationMps2 = 0;

  if (mode === 'forced_resonance') {
    const phase =
      drivingAngularFrequencyRadPerS * elapsedTimeS - steady.phaseLagRad;
    currentDisplacementM = steady.amplitudeM * Math.cos(phase);
    currentVelocityMps =
      -steady.amplitudeM * drivingAngularFrequencyRadPerS * Math.sin(phase);
    currentAccelerationMps2 =
      -steady.amplitudeM *
      drivingAngularFrequencyRadPerS *
      drivingAngularFrequencyRadPerS *
      Math.cos(phase);
  } else {
    const state = evaluateTransientOscillatorState(
      massKg,
      springConstantNPerM,
      effectiveDampingCoeffNsPerM,
      x0,
      v0,
      elapsedTimeS
    );
    currentDisplacementM = state.x;
    currentVelocityMps = state.v;
    currentAccelerationMps2 = state.a;
  }

  const currentMechanicalEnergyJ =
    0.5 * springConstantNPerM * currentDisplacementM * currentDisplacementM +
    0.5 * massKg * currentVelocityMps * currentVelocityMps;

  // Generate time-series data
  const durationS = Math.max(2, input.simulationDurationS ?? Math.min(12, Math.max(5, 4 * naturalPeriodS)));
  const numSteps = 120;
  const timeSeriesData: DampedForcedTimePoint[] = [];
  const bUnderRef = 0.15 * criticalDampingCoeffNsPerM;
  const bCritRef = 1.0 * criticalDampingCoeffNsPerM;
  const bOverRef = 1.8 * criticalDampingCoeffNsPerM;

  for (let i = 0; i <= numSteps; i++) {
    const t = Number(((i / numSteps) * durationS).toFixed(4));
    const undampedState = evaluateTransientOscillatorState(
      massKg,
      springConstantNPerM,
      0,
      x0,
      v0,
      t
    );
    const compState = evaluateTransientOscillatorState(
      massKg,
      springConstantNPerM,
      comparisonDamping,
      x0,
      v0,
      t
    );
    const underRef = evaluateTransientOscillatorState(
      massKg,
      springConstantNPerM,
      bUnderRef,
      x0,
      v0,
      t
    );
    const critRef = evaluateTransientOscillatorState(
      massKg,
      springConstantNPerM,
      bCritRef,
      x0,
      v0,
      t
    );
    const overRef = evaluateTransientOscillatorState(
      massKg,
      springConstantNPerM,
      bOverRef,
      x0,
      v0,
      t
    );

    if (mode === 'forced_resonance') {
      const ph = drivingAngularFrequencyRadPerS * t - steady.phaseLagRad;
      const disp = steady.amplitudeM * Math.cos(ph);
      const vel = -steady.amplitudeM * drivingAngularFrequencyRadPerS * Math.sin(ph);
      const acc =
        -steady.amplitudeM *
        drivingAngularFrequencyRadPerS *
        drivingAngularFrequencyRadPerS *
        Math.cos(ph);
      const energy =
        0.5 * springConstantNPerM * disp * disp + 0.5 * massKg * vel * vel;
      timeSeriesData.push({
        timeS: Number(t.toFixed(3)),
        displacementM: Number(disp.toFixed(5)),
        velocityMps: Number(vel.toFixed(5)),
        accelerationMps2: Number(acc.toFixed(5)),
        undampedFreeDisplacementM: Number(undampedState.x.toFixed(5)),
        comparisonDampedDisplacementM: Number(compState.x.toFixed(5)),
        underdampedRefM: Number(underRef.x.toFixed(5)),
        criticallyDampedRefM: Number(critRef.x.toFixed(5)),
        overdampedRefM: Number(overRef.x.toFixed(5)),
        upperEnvelopeM: Number(steady.amplitudeM.toFixed(5)),
        lowerEnvelopeM: Number((-steady.amplitudeM).toFixed(5)),
        mechanicalEnergyJ: Number(energy.toFixed(5)),
      });
    } else {
      const curState = evaluateTransientOscillatorState(
        massKg,
        springConstantNPerM,
        effectiveDampingCoeffNsPerM,
        x0,
        v0,
        t
      );
      const energy =
        0.5 * springConstantNPerM * curState.x * curState.x +
        0.5 * massKg * curState.v * curState.v;
      timeSeriesData.push({
        timeS: Number(t.toFixed(3)),
        displacementM: Number(curState.x.toFixed(5)),
        velocityMps: Number(curState.v.toFixed(5)),
        accelerationMps2: Number(curState.a.toFixed(5)),
        undampedFreeDisplacementM: Number(undampedState.x.toFixed(5)),
        comparisonDampedDisplacementM: Number(compState.x.toFixed(5)),
        underdampedRefM: Number(underRef.x.toFixed(5)),
        criticallyDampedRefM: Number(critRef.x.toFixed(5)),
        overdampedRefM: Number(overRef.x.toFixed(5)),
        upperEnvelopeM: Number(curState.envelope.toFixed(5)),
        lowerEnvelopeM: Number((-curState.envelope).toFixed(5)),
        mechanicalEnergyJ: Number(energy.toFixed(5)),
      });
    }
  }

  // Generate resonance sweep curve A(omega) for omega in [0.05*omega0, 2.2*omega0]
  const resonanceSweepData: ResonanceSweepPoint[] = [];
  const sweepSteps = 80;
  const bLight = Math.max(0.02, bForForced * 0.5);
  const bHeavy = Math.max(0.05, bForForced * 2.0);
  for (let i = 0; i <= sweepSteps; i++) {
    const ratio = 0.05 + (i / sweepSteps) * 2.15;
    const omega = ratio * naturalAngularFrequencyRadPerS;
    const curSweep = evaluateForcedSteadyAmplitudeAndPhase(
      massKg,
      springConstantNPerM,
      bForForced,
      drivingForceAmplitudeN,
      omega
    );
    const lightSweep = evaluateForcedSteadyAmplitudeAndPhase(
      massKg,
      springConstantNPerM,
      bLight,
      drivingForceAmplitudeN,
      omega
    );
    const heavySweep = evaluateForcedSteadyAmplitudeAndPhase(
      massKg,
      springConstantNPerM,
      bHeavy,
      drivingForceAmplitudeN,
      omega
    );
    resonanceSweepData.push({
      omegaRadPerS: Number(omega.toFixed(3)),
      frequencyHz: Number((omega / (2 * Math.PI)).toFixed(3)),
      frequencyRatio: Number(ratio.toFixed(3)),
      amplitudeCurrentM: Number(curSweep.amplitudeM.toFixed(5)),
      amplitudeLightDampingM: Number(lightSweep.amplitudeM.toFixed(5)),
      amplitudeHeavyDampingM: Number(heavySweep.amplitudeM.toFixed(5)),
      phaseLagRad: Number(curSweep.phaseLagRad.toFixed(4)),
      phaseLagDeg: Number(((curSweep.phaseLagRad * 180) / Math.PI).toFixed(2)),
    });
  }

  return {
    mode,
    massKg,
    springConstantNPerM,
    dampingCoeffNsPerM: rawDamping,
    effectiveDampingCoeffNsPerM,
    naturalAngularFrequencyRadPerS,
    naturalFrequencyHz,
    naturalPeriodS,
    dampingFactorBetaPerS,
    criticalDampingCoeffNsPerM,
    dampingRatioZeta,
    dampingRegime,
    dampedAngularFrequencyRadPerS,
    dampedQuasiPeriodS,
    logarithmicDecrement,
    qualityFactorQ,
    drivingForceAmplitudeN,
    drivingAngularFrequencyRadPerS,
    drivingFrequencyHz,
    frequencyRatioOmegaToOmega0,
    steadyStateAmplitudeM: steady.amplitudeM,
    steadyStatePhaseLagRad: steady.phaseLagRad,
    steadyStatePhaseLagDeg: (steady.phaseLagRad * 180) / Math.PI,
    hasDisplacementResonancePeak,
    displacementResonanceOmegaRadPerS,
    displacementResonanceFrequencyHz,
    peakDisplacementAmplitudeM,
    amplitudeAtNaturalFrequencyM,
    velocityResonanceOmegaRadPerS: naturalAngularFrequencyRadPerS,
    currentDisplacementM,
    currentVelocityMps,
    currentAccelerationMps2,
    currentMechanicalEnergyJ,
    initialMechanicalEnergyJ,
    timeSeriesData,
    resonanceSweepData,
  };
}

// ----------------------------------------------------------------------------
// 40. Uniform Electric Field & Charged Particle Deflection (exp_g11_uniform_electric_field_deflection)
// ----------------------------------------------------------------------------

export type ElectricFieldDirection = 'downward' | 'upward';
export type ParticleChargeSign = 'positive' | 'negative' | 'neutral';

export interface UniformElectricFieldDeflectionInput {
  plateVoltageVolts: number;
  plateSeparationMeters: number;
  plateLengthMeters: number;
  screenDistanceAfterPlatesMeters?: number;
  fieldDirection?: ElectricFieldDirection;
  chargeSign: ParticleChargeSign;
  chargeMagnitudeCoulombs: number;
  particleMassKg: number;
  initialSpeedMps: number;
  entryAngleDeg?: number;
  entryY0Meters?: number;
  elapsedTimeS?: number;
}

export interface ElectricFieldTrajectoryPoint {
  xMeters: number;
  yMeters: number;
  yPositiveChargeMeters: number;
  yNegativeChargeMeters: number;
  yNeutralParticleMeters: number;
  vxMps: number;
  vyMps: number;
  ayMps2: number;
  region: 'in_field' | 'after_plates_drift' | 'hit_plate';
}

export interface UniformElectricFieldDeflectionOutput {
  plateVoltageVolts: number;
  plateSeparationMeters: number;
  plateLengthMeters: number;
  screenDistanceAfterPlatesMeters: number;
  fieldDirection: ElectricFieldDirection;
  chargeSign: ParticleChargeSign;
  signedChargeCoulombs: number;
  particleMassKg: number;
  electricFieldMagnitudeVPerM: number;
  signedElectricFieldY_VPerM: number;
  electricForceYNewtons: number;
  verticalAccelerationInFieldMps2: number;
  verticalAccelerationOutsideFieldMps2: number;
  initialSpeedMps: number;
  entryAngleDeg: number;
  entryY0Meters: number;
  v0xMps: number;
  v0yMps: number;
  hitsPlate: boolean;
  hitPlateSide: 'top' | 'bottom' | null;
  timeInFieldS: number;
  exitXMeters: number;
  exitYMeters: number;
  verticalDeflectionInPlatesMeters: number;
  exitVxMps: number;
  exitVyMps: number;
  exitSpeedMps: number;
  exitDeflectionAngleDeg: number;
  screenImpactYMeters: number | null;
  totalTimeToScreenS: number;
  electricForceWorkJoules: number;
  kineticEnergyInitialJoules: number;
  kineticEnergyExitJoules: number;
  currentTimeS: number;
  currentXMeters: number;
  currentYMeters: number;
  currentVxMps: number;
  currentVyMps: number;
  currentAyMps2: number;
  currentRegion: 'in_field' | 'after_plates_drift' | 'hit_plate';
  trajectorySeries: ElectricFieldTrajectoryPoint[];
}

function evaluateSingleParticlePathAtX(
  x: number,
  L: number,
  halfGap: number,
  y0: number,
  v0x: number,
  v0y: number,
  ayInField: number
): {
  y: number;
  vx: number;
  vy: number;
  ay: number;
  region: 'in_field' | 'after_plates_drift' | 'hit_plate';
  hitX: number | null;
  hitY: number | null;
} {
  // Find whether particle hits plate inside [0, L]
  let hitTime: number | null = null;
  let hitYVal: number | null = null;

  for (const boundY of [halfGap, -halfGap]) {
    if (Math.abs(ayInField) < 1e-12) {
      if (Math.abs(v0y) > 1e-12) {
        const t = (boundY - y0) / v0y;
        if (t >= 0 && v0x * t <= L && (hitTime === null || t < hitTime)) {
          hitTime = t;
          hitYVal = boundY;
        }
      }
    } else {
      // 0.5 * ay * t^2 + v0y * t + (y0 - boundY) = 0
      const A = 0.5 * ayInField;
      const B = v0y;
      const C = y0 - boundY;
      const disc = B * B - 4 * A * C;
      if (disc >= 0) {
        const sqrtDisc = Math.sqrt(disc);
        const roots = [(-B - sqrtDisc) / (2 * A), (-B + sqrtDisc) / (2 * A)];
        for (const r of roots) {
          if (r >= 0 && v0x * r <= L && (hitTime === null || r < hitTime)) {
            hitTime = r;
            hitYVal = boundY;
          }
        }
      }
    }
  }

  const hitXVal = hitTime !== null ? v0x * hitTime : null;

  if (hitXVal !== null && hitYVal !== null && x >= hitXVal) {
    const vyAtHit = v0y + ayInField * (hitTime as number);
    return {
      y: hitYVal,
      vx: 0,
      vy: vyAtHit,
      ay: 0,
      region: 'hit_plate',
      hitX: hitXVal,
      hitY: hitYVal,
    };
  }

  if (x <= L) {
    const t = x / v0x;
    const y = y0 + v0y * t + 0.5 * ayInField * t * t;
    const vy = v0y + ayInField * t;
    return {
      y,
      vx: v0x,
      vy,
      ay: ayInField,
      region: 'in_field',
      hitX: hitXVal,
      hitY: hitYVal,
    };
  }

  // Outside plates (x > L): uniform straight-line motion with zero acceleration!
  const tExit = L / v0x;
  const yExit = y0 + v0y * tExit + 0.5 * ayInField * tExit * tExit;
  const vyExit = v0y + ayInField * tExit;
  const tAfter = (x - L) / v0x;
  const y = yExit + vyExit * tAfter;
  return {
    y,
    vx: v0x,
    vy: vyExit,
    ay: 0,
    region: 'after_plates_drift',
    hitX: null,
    hitY: null,
  };
}

export function calculateUniformElectricFieldDeflection(
  input: UniformElectricFieldDeflectionInput
): UniformElectricFieldDeflectionOutput {
  const plateVoltageVolts = Math.max(0, input.plateVoltageVolts);
  const plateSeparationMeters = Math.max(0.005, input.plateSeparationMeters);
  const plateLengthMeters = Math.max(0.01, input.plateLengthMeters);
  const screenDistanceAfterPlatesMeters = Math.max(
    0,
    input.screenDistanceAfterPlatesMeters ?? plateLengthMeters * 0.6
  );
  const fieldDirection: ElectricFieldDirection = input.fieldDirection ?? 'downward';
  const chargeSign: ParticleChargeSign = input.chargeSign;
  const rawChargeMag = Math.max(0, input.chargeMagnitudeCoulombs);
  const signedChargeCoulombs =
    chargeSign === 'neutral'
      ? 0
      : chargeSign === 'positive'
      ? rawChargeMag
      : -rawChargeMag;
  const particleMassKg = Math.max(1e-31, input.particleMassKg);
  const initialSpeedMps = Math.max(1, input.initialSpeedMps);
  const entryAngleDeg = Math.max(-45, Math.min(45, input.entryAngleDeg ?? 0));
  const entryAngleRad = (entryAngleDeg * Math.PI) / 180;
  const halfGap = plateSeparationMeters / 2;
  const entryY0Meters = Math.max(
    -halfGap * 0.9,
    Math.min(halfGap * 0.9, input.entryY0Meters ?? 0)
  );

  const electricFieldMagnitudeVPerM = plateVoltageVolts / plateSeparationMeters;
  // 'downward' means top plate is (+) and bottom plate is (-), so E_y = -E
  const signedElectricFieldY_VPerM =
    fieldDirection === 'downward'
      ? -electricFieldMagnitudeVPerM
      : electricFieldMagnitudeVPerM;
  const electricForceYNewtons = signedChargeCoulombs * signedElectricFieldY_VPerM;
  const verticalAccelerationInFieldMps2 =
    chargeSign === 'neutral' ? 0 : electricForceYNewtons / particleMassKg;
  const verticalAccelerationOutsideFieldMps2 = 0;

  const v0xMps = Math.max(1e-3, initialSpeedMps * Math.cos(entryAngleRad));
  const v0yMps = initialSpeedMps * Math.sin(entryAngleRad);

  // Evaluate exit or plate collision
  const totalX = plateLengthMeters + screenDistanceAfterPlatesMeters;
  const endEval = evaluateSingleParticlePathAtX(
    totalX,
    plateLengthMeters,
    halfGap,
    entryY0Meters,
    v0xMps,
    v0yMps,
    verticalAccelerationInFieldMps2
  );

  const hitsPlate = endEval.hitX !== null && endEval.hitY !== null;
  const hitPlateSide: 'top' | 'bottom' | null =
    hitsPlate && endEval.hitY !== null
      ? endEval.hitY > 0
        ? 'top'
        : 'bottom'
      : null;

  const exitXMeters = hitsPlate ? (endEval.hitX as number) : plateLengthMeters;
  const timeInFieldS = exitXMeters / v0xMps;
  const exitYMeters = hitsPlate
    ? (endEval.hitY as number)
    : entryY0Meters +
      v0yMps * timeInFieldS +
      0.5 * verticalAccelerationInFieldMps2 * timeInFieldS * timeInFieldS;
  const verticalDeflectionInPlatesMeters = exitYMeters - entryY0Meters;

  const exitVxMps = hitsPlate ? 0 : v0xMps;
  const exitVyMps = v0yMps + verticalAccelerationInFieldMps2 * timeInFieldS;
  const exitSpeedMps = Math.hypot(v0xMps, exitVyMps);
  const exitDeflectionAngleDeg =
    (Math.atan2(exitVyMps, v0xMps) * 180) / Math.PI;

  const screenImpactYMeters = hitsPlate
    ? null
    : exitYMeters +
      exitVyMps * (screenDistanceAfterPlatesMeters / v0xMps);
  const totalTimeToScreenS = hitsPlate
    ? timeInFieldS
    : totalX / v0xMps;

  // Work-energy theorem: A_elec = q * E_y * (y_exit - y_0) = Delta W_d
  const electricForceWorkJoules =
    electricForceYNewtons * (exitYMeters - entryY0Meters);
  const kineticEnergyInitialJoules =
    0.5 * particleMassKg * initialSpeedMps * initialSpeedMps;
  const kineticEnergyExitJoules =
    0.5 * particleMassKg * exitSpeedMps * exitSpeedMps;

  // Animated particle state at elapsedTimeS
  const currentTimeS = Math.max(
    0,
    Math.min(totalTimeToScreenS, input.elapsedTimeS ?? totalTimeToScreenS)
  );
  const currentXMeters = Math.min(totalX, v0xMps * currentTimeS);
  const curEval = evaluateSingleParticlePathAtX(
    currentXMeters,
    plateLengthMeters,
    halfGap,
    entryY0Meters,
    v0xMps,
    v0yMps,
    verticalAccelerationInFieldMps2
  );

  // Comparison accelerations for (+q), (-q), and neutral (0) particles
  const ayPos = (rawChargeMag * signedElectricFieldY_VPerM) / particleMassKg;
  const ayNeg = (-rawChargeMag * signedElectricFieldY_VPerM) / particleMassKg;
  const ayNeu = 0;

  const trajectorySeries: ElectricFieldTrajectoryPoint[] = [];
  const numPts = 80;
  for (let i = 0; i <= numPts; i++) {
    const x = (i / numPts) * totalX;
    const mainPt = evaluateSingleParticlePathAtX(
      x,
      plateLengthMeters,
      halfGap,
      entryY0Meters,
      v0xMps,
      v0yMps,
      verticalAccelerationInFieldMps2
    );
    const posPt = evaluateSingleParticlePathAtX(
      x,
      plateLengthMeters,
      halfGap,
      entryY0Meters,
      v0xMps,
      v0yMps,
      ayPos
    );
    const negPt = evaluateSingleParticlePathAtX(
      x,
      plateLengthMeters,
      halfGap,
      entryY0Meters,
      v0xMps,
      v0yMps,
      ayNeg
    );
    const neuPt = evaluateSingleParticlePathAtX(
      x,
      plateLengthMeters,
      halfGap,
      entryY0Meters,
      v0xMps,
      v0yMps,
      ayNeu
    );
    trajectorySeries.push({
      xMeters: Number(x.toFixed(5)),
      yMeters: Number(mainPt.y.toFixed(6)),
      yPositiveChargeMeters: Number(posPt.y.toFixed(6)),
      yNegativeChargeMeters: Number(negPt.y.toFixed(6)),
      yNeutralParticleMeters: Number(neuPt.y.toFixed(6)),
      vxMps: Number(mainPt.vx.toFixed(4)),
      vyMps: Number(mainPt.vy.toFixed(4)),
      ayMps2: Number(mainPt.ay.toFixed(4)),
      region: mainPt.region,
    });
  }

  return {
    plateVoltageVolts,
    plateSeparationMeters,
    plateLengthMeters,
    screenDistanceAfterPlatesMeters,
    fieldDirection,
    chargeSign,
    signedChargeCoulombs,
    particleMassKg,
    electricFieldMagnitudeVPerM,
    signedElectricFieldY_VPerM,
    electricForceYNewtons,
    verticalAccelerationInFieldMps2,
    verticalAccelerationOutsideFieldMps2,
    initialSpeedMps,
    entryAngleDeg,
    entryY0Meters,
    v0xMps,
    v0yMps,
    hitsPlate,
    hitPlateSide,
    timeInFieldS,
    exitXMeters,
    exitYMeters,
    verticalDeflectionInPlatesMeters,
    exitVxMps,
    exitVyMps,
    exitSpeedMps,
    exitDeflectionAngleDeg,
    screenImpactYMeters,
    totalTimeToScreenS,
    electricForceWorkJoules,
    kineticEnergyInitialJoules,
    kineticEnergyExitJoules,
    currentTimeS,
    currentXMeters: curEval.region === 'hit_plate' && curEval.hitX !== null ? curEval.hitX : currentXMeters,
    currentYMeters: curEval.y,
    currentVxMps: curEval.vx,
    currentVyMps: curEval.vy,
    currentAyMps2: curEval.ay,
    currentRegion: curEval.region,
    trajectorySeries,
  };
}

// ----------------------------------------------------------------------------
// 41. Practical Measurement of EMF & Internal Resistance (exp_g11_measure_emf_internal_resistance)
// ----------------------------------------------------------------------------

export interface EmfResistanceTrialPoint {
  trialNumber: number;
  loadResistanceOhm: number;
  idealCurrentA: number;
  idealTerminalVoltageV: number;
  measuredCurrentA: number;
  measuredTerminalVoltageV: number;
  fittedTerminalVoltageV: number | null;
  sourcePowerW: number;
  externalPowerW: number;
  efficiencyPercent: number;
}

export interface EmfInternalResistanceInput {
  trueEmfVolts: number;
  trueInternalResistanceOhm: number;
  externalLoadResistanceOhm: number;
  protectiveResistanceOhm?: number;
  isCircuitClosed?: boolean;
  enableMeasurementNoise?: boolean;
  noiseAmplitudeFraction?: number;
  voltmeterResolutionV?: number;
  ammeterResolutionA?: number;
  trialLoadResistancesOhm?: number[];
  customTrials?: Array<{
    loadResistanceOhm?: number;
    currentA: number;
    terminalVoltageV: number;
  }>;
}

export interface EmfInternalResistanceOutput {
  trueEmfVolts: number;
  trueInternalResistanceOhm: number;
  externalLoadResistanceOhm: number;
  protectiveResistanceOhm: number;
  isCircuitClosed: boolean;
  idealCurrentA: number;
  idealTerminalVoltageV: number;
  measuredCurrentA: number;
  measuredTerminalVoltageV: number;
  shortCircuitCurrentA: number;
  sourceTotalPowerW: number;
  externalLoadPowerW: number;
  efficiencyPercent: number;
  trials: EmfResistanceTrialPoint[];
  isRegressionValid: boolean;
  regressionStatusMessageVi: string;
  fittedEmfVolts: number | null;
  fittedInternalResistanceOhm: number | null;
  regressionSlopeOhm: number | null;
  regressionInterceptVolts: number | null;
  rSquared: number | null;
  emfAbsoluteErrorV: number | null;
  emfRelativeErrorPercent: number | null;
  internalResistanceAbsoluteErrorOhm: number | null;
  internalResistanceRelativeErrorPercent: number | null;
  uiCharacteristicCurve: Array<{
    currentA: number;
    trueVoltageV: number;
    fittedVoltageV: number | null;
  }>;
}

function quantizeToResolution(value: number, resolution: number): number {
  if (resolution <= 0) return value;
  return Math.round(value / resolution) * resolution;
}

export function calculateEmfAndInternalResistancePractical(
  input: EmfInternalResistanceInput
): EmfInternalResistanceOutput {
  const trueEmfVolts = Math.max(0.1, input.trueEmfVolts);
  const trueInternalResistanceOhm = Math.max(0.05, input.trueInternalResistanceOhm);
  const externalLoadResistanceOhm = Math.max(0.1, input.externalLoadResistanceOhm);
  const protectiveResistanceOhm = Math.max(0, input.protectiveResistanceOhm ?? 0);
  const isCircuitClosed = input.isCircuitClosed ?? true;
  const enableMeasurementNoise = input.enableMeasurementNoise ?? false;
  const noiseFraction = Math.max(0, Math.min(0.08, input.noiseAmplitudeFraction ?? 0.01));
  const voltmeterRes = Math.max(0, input.voltmeterResolutionV ?? 0.001);
  const ammeterRes = Math.max(0, input.ammeterResolutionA ?? 0.001);

  const totalInternalPlusProtective = trueInternalResistanceOhm + protectiveResistanceOhm;
  const totalCircuitResistance = externalLoadResistanceOhm + totalInternalPlusProtective;

  const idealCurrentA = isCircuitClosed ? trueEmfVolts / totalCircuitResistance : 0;
  // Terminal voltage across the battery terminals: U = E - I * r
  const idealTerminalVoltageV = trueEmfVolts - idealCurrentA * trueInternalResistanceOhm;

  const currentNoiseOffset = enableMeasurementNoise ? idealCurrentA * noiseFraction * 0.4 : 0;
  const voltageNoiseOffset = enableMeasurementNoise ? -idealTerminalVoltageV * noiseFraction * 0.3 : 0;

  const measuredCurrentA = isCircuitClosed
    ? Number(quantizeToResolution(Math.max(0, idealCurrentA + currentNoiseOffset), ammeterRes).toFixed(4))
    : 0;
  const measuredTerminalVoltageV = Number(
    quantizeToResolution(Math.max(0, idealTerminalVoltageV + voltageNoiseOffset), voltmeterRes).toFixed(4)
  );

  const shortCircuitCurrentA = trueEmfVolts / trueInternalResistanceOhm;
  const sourceTotalPowerW = trueEmfVolts * idealCurrentA;
  const externalLoadPowerW = idealTerminalVoltageV * idealCurrentA;
  const efficiencyPercent = isCircuitClosed
    ? (idealTerminalVoltageV / trueEmfVolts) * 100
    : 100;

  // Build trial dataset from customTrials if provided, or from trialLoadResistancesOhm
  const rawTrials: Omit<EmfResistanceTrialPoint, 'fittedTerminalVoltageV'>[] = [];
  if (input.customTrials !== undefined) {
    input.customTrials.forEach((ct, idx) => {
      const rLoad = Math.max(0.1, ct.loadResistanceOhm ?? externalLoadResistanceOhm);
      const iIdeal = trueEmfVolts / (rLoad + totalInternalPlusProtective);
      const uIdeal = trueEmfVolts - iIdeal * trueInternalResistanceOhm;
      rawTrials.push({
        trialNumber: idx + 1,
        loadResistanceOhm: rLoad,
        idealCurrentA: Number(iIdeal.toFixed(4)),
        idealTerminalVoltageV: Number(uIdeal.toFixed(4)),
        measuredCurrentA: Number(ct.currentA.toFixed(4)),
        measuredTerminalVoltageV: Number(ct.terminalVoltageV.toFixed(4)),
        sourcePowerW: Number((trueEmfVolts * ct.currentA).toFixed(4)),
        externalPowerW: Number((ct.terminalVoltageV * ct.currentA).toFixed(4)),
        efficiencyPercent: Number(((ct.terminalVoltageV / trueEmfVolts) * 100).toFixed(2)),
      });
    });
  } else {
    const loadList =
      input.trialLoadResistancesOhm ?? [1.5, 2.5, 4.0, 6.0, 9.0, 14.0];
    // Deterministic pseudo-random offsets per trial index when noise is enabled
    const noisePattern = [-0.65, 0.45, -0.3, 0.7, -0.5, 0.35, -0.4, 0.55];
    loadList.forEach((rVal, idx) => {
      const rLoad = Math.max(0.1, rVal);
      const iIdeal = trueEmfVolts / (rLoad + totalInternalPlusProtective);
      const uIdeal = trueEmfVolts - iIdeal * trueInternalResistanceOhm;
      const pat = noisePattern[idx % noisePattern.length];
      const iNoisy = enableMeasurementNoise
        ? iIdeal * (1 + pat * noiseFraction)
        : iIdeal;
      const uNoisy = enableMeasurementNoise
        ? uIdeal * (1 - pat * 0.8 * noiseFraction)
        : uIdeal;
      const iMeas = enableMeasurementNoise
        ? Number(quantizeToResolution(Math.max(0, iNoisy), ammeterRes).toFixed(4))
        : Number(iIdeal.toFixed(4));
      const uMeas = enableMeasurementNoise
        ? Number(quantizeToResolution(Math.max(0, uNoisy), voltmeterRes).toFixed(4))
        : Number(uIdeal.toFixed(4));
      rawTrials.push({
        trialNumber: idx + 1,
        loadResistanceOhm: rLoad,
        idealCurrentA: Number(iIdeal.toFixed(4)),
        idealTerminalVoltageV: Number(uIdeal.toFixed(4)),
        measuredCurrentA: iMeas,
        measuredTerminalVoltageV: uMeas,
        sourcePowerW: Number((trueEmfVolts * iMeas).toFixed(4)),
        externalPowerW: Number((uMeas * iMeas).toFixed(4)),
        efficiencyPercent: Number(((uMeas / trueEmfVolts) * 100).toFixed(2)),
      });
    });
  }

  // Ordinary Least Squares linear regression: U = a + b * I => E_fit = a, r_fit = -b
  const n = rawTrials.length;
  let isRegressionValid = false;
  let regressionStatusMessageVi = '';
  let fittedEmfVolts: number | null = null;
  let fittedInternalResistanceOhm: number | null = null;
  let regressionSlopeOhm: number | null = null;
  let regressionInterceptVolts: number | null = null;
  let rSquared: number | null = null;
  let emfAbsoluteErrorV: number | null = null;
  let emfRelativeErrorPercent: number | null = null;
  let internalResistanceAbsoluteErrorOhm: number | null = null;
  let internalResistanceRelativeErrorPercent: number | null = null;

  if (n < 2) {
    regressionStatusMessageVi =
      'Cần ít nhất 2 lần đo ở các giá trị biến trở R khác nhau để hồi quy tuyến tính U = E - I·r.';
  } else {
    const meanI =
      rawTrials.reduce((sum, pt) => sum + pt.measuredCurrentA, 0) / n;
    const meanU =
      rawTrials.reduce((sum, pt) => sum + pt.measuredTerminalVoltageV, 0) / n;
    let sII = 0;
    let sIU = 0;
    let sUU = 0;
    for (const pt of rawTrials) {
      const dI = pt.measuredCurrentA - meanI;
      const dU = pt.measuredTerminalVoltageV - meanU;
      sII += dI * dI;
      sIU += dI * dU;
      sUU += dU * dU;
    }

    if (sII <= 1e-8) {
      regressionStatusMessageVi =
        'Các giá trị cường độ dòng điện I trùng nhau (phương sai bằng 0); hãy thay đổi biến trở R để có ít nhất 2 điểm đo phân biệt.';
    } else {
      isRegressionValid = true;
      const slope = sIU / sII;
      const intercept = meanU - slope * meanI;
      regressionSlopeOhm = Number(slope.toFixed(4));
      regressionInterceptVolts = Number(intercept.toFixed(4));
      fittedEmfVolts = Number(intercept.toFixed(4));
      fittedInternalResistanceOhm = Number(Math.max(0, -slope).toFixed(4));

      let ssRes = 0;
      for (const pt of rawTrials) {
        const uHat = intercept + slope * pt.measuredCurrentA;
        ssRes += (pt.measuredTerminalVoltageV - uHat) ** 2;
      }
      rSquared =
        sUU > 1e-10
          ? Number(Math.max(0, Math.min(1, 1 - ssRes / sUU)).toFixed(5))
          : 1;

      emfAbsoluteErrorV = Number(
        Math.abs(fittedEmfVolts - trueEmfVolts).toFixed(4)
      );
      emfRelativeErrorPercent = Number(
        ((emfAbsoluteErrorV / trueEmfVolts) * 100).toFixed(2)
      );
      internalResistanceAbsoluteErrorOhm = Number(
        Math.abs(
          fittedInternalResistanceOhm - trueInternalResistanceOhm
        ).toFixed(4)
      );
      internalResistanceRelativeErrorPercent = Number(
        (
          (internalResistanceAbsoluteErrorOhm / trueInternalResistanceOhm) *
          100
        ).toFixed(2)
      );
      regressionStatusMessageVi = `Hồi quy tuyến tính hợp lệ trên ${n} lần đo (R² = ${rSquared.toFixed(4)}).`;
    }
  }

  const trials: EmfResistanceTrialPoint[] = rawTrials.map((pt) => ({
    ...pt,
    fittedTerminalVoltageV:
      isRegressionValid &&
      regressionInterceptVolts !== null &&
      regressionSlopeOhm !== null
        ? Number(
            (
              regressionInterceptVolts +
              regressionSlopeOhm * pt.measuredCurrentA
            ).toFixed(4)
          )
        : null,
  }));

  const uiCharacteristicCurve: Array<{
    currentA: number;
    trueVoltageV: number;
    fittedVoltageV: number | null;
  }> = [];
  const curveSteps = 30;
  for (let i = 0; i <= curveSteps; i++) {
    const curI = (i / curveSteps) * shortCircuitCurrentA;
    const trueU = Math.max(0, trueEmfVolts - curI * trueInternalResistanceOhm);
    const fitU =
      isRegressionValid &&
      regressionInterceptVolts !== null &&
      regressionSlopeOhm !== null
        ? Math.max(0, regressionInterceptVolts + regressionSlopeOhm * curI)
        : null;
    uiCharacteristicCurve.push({
      currentA: Number(curI.toFixed(4)),
      trueVoltageV: Number(trueU.toFixed(4)),
      fittedVoltageV: fitU !== null ? Number(fitU.toFixed(4)) : null,
    });
  }

  return {
    trueEmfVolts,
    trueInternalResistanceOhm,
    externalLoadResistanceOhm,
    protectiveResistanceOhm,
    isCircuitClosed,
    idealCurrentA,
    idealTerminalVoltageV,
    measuredCurrentA,
    measuredTerminalVoltageV,
    shortCircuitCurrentA,
    sourceTotalPowerW,
    externalLoadPowerW,
    efficiencyPercent,
    trials,
    isRegressionValid,
    regressionStatusMessageVi,
    fittedEmfVolts,
    fittedInternalResistanceOhm,
    regressionSlopeOhm,
    regressionInterceptVolts,
    rSquared,
    emfAbsoluteErrorV,
    emfRelativeErrorPercent,
    internalResistanceAbsoluteErrorOhm,
    internalResistanceRelativeErrorPercent,
    uiCharacteristicCurve,
  };
}

// ============================================================================
// PHASE 3.7 — GRADE 12 KNTT CORE EXPERIMENTS (#42–#44)
// ============================================================================

// ----------------------------------------------------------------------------
// 42. The First Law of Thermodynamics (exp_g12_first_law_thermodynamics)
// ----------------------------------------------------------------------------

export type ThermodynamicProcessMode =
  | 'isochoric'
  | 'isobaric'
  | 'isothermal'
  | 'adiabatic';

export type IdealGasAtomicity = 'monatomic' | 'diatomic';

export interface FirstLawThermodynamicsInput {
  processMode: ThermodynamicProcessMode;
  gasType?: IdealGasAtomicity;
  moles?: number;
  initialTemperatureK?: number;
  initialVolumeM3?: number;
  heatInputJoules?: number; // Used in isochoric (Mode A) & isobaric (Mode B)
  targetFinalVolumeM3?: number; // Used in isothermal (Mode C) & adiabatic (Mode D)
}

export interface PVDiagramPoint {
  volumeM3: number;
  volumeLiters: number;
  pressurePa: number;
  pressureKPa: number;
  isothermalRefKPa: number;
  adiabaticRefKPa: number;
  temperatureK: number;
}

export interface FirstLawThermodynamicsOutput {
  processMode: ThermodynamicProcessMode;
  gasType: IdealGasAtomicity;
  degreesOfFreedom: number;
  adiabaticIndexGamma: number;
  molarHeatCapacityCv: number;
  molarHeatCapacityCp: number;
  moles: number;
  initialPressurePa: number;
  initialVolumeM3: number;
  initialTemperatureK: number;
  finalPressurePa: number;
  finalVolumeM3: number;
  finalTemperatureK: number;
  deltaVolumeM3: number;
  deltaTemperatureK: number;
  initialInternalEnergyJoules: number;
  finalInternalEnergyJoules: number;
  heatQJoules: number; // Q > 0: heat into gas; Q < 0: heat out of gas
  workByGasWJoules: number; // W > 0: work done BY gas; W < 0: work done ON gas
  workOnGasAJoules: number; // A = -W (work done ON gas, textbook ΔU = A + Q)
  deltaUJoules: number; // ΔU = Q - W = Q + A
  energyBalanceResidualJoules: number; // |ΔU - (Q - W)|
  isEnergyConserved: boolean;
  pvCurve: PVDiagramPoint[];
}

const UNIVERSAL_GAS_CONSTANT_R = 8.314462618; // J/(mol·K)

export function calculateFirstLawThermodynamics(
  input: FirstLawThermodynamicsInput
): FirstLawThermodynamicsOutput {
  const processMode: ThermodynamicProcessMode = input.processMode ?? 'isobaric';
  const gasType: IdealGasAtomicity = input.gasType ?? 'monatomic';
  const degreesOfFreedom = gasType === 'monatomic' ? 3 : 5;
  const molarHeatCapacityCv = 0.5 * degreesOfFreedom * UNIVERSAL_GAS_CONSTANT_R;
  const molarHeatCapacityCp =
    molarHeatCapacityCv + UNIVERSAL_GAS_CONSTANT_R;
  const adiabaticIndexGamma = molarHeatCapacityCp / molarHeatCapacityCv;

  const moles = Math.max(0.05, Math.min(20, input.moles ?? 1.0));
  const initialTemperatureK = Math.max(
    50,
    Math.min(2000, input.initialTemperatureK ?? 300)
  );
  const initialVolumeM3 = Math.max(
    0.001,
    Math.min(0.2, input.initialVolumeM3 ?? 0.01) // 0.01 m³ = 10 L
  );
  const initialPressurePa =
    (moles * UNIVERSAL_GAS_CONSTANT_R * initialTemperatureK) / initialVolumeM3;
  const initialInternalEnergyJoules =
    moles * molarHeatCapacityCv * initialTemperatureK;

  let finalVolumeM3 = initialVolumeM3;
  let finalTemperatureK = initialTemperatureK;
  let finalPressurePa = initialPressurePa;
  let heatQJoules = 0;
  let workByGasWJoules = 0;
  let deltaUJoules = 0;

  if (processMode === 'isochoric') {
    // Mode A — Constant-volume process (V2 = V1, W = 0, ΔU = Q)
    const minQ = -moles * molarHeatCapacityCv * (initialTemperatureK - 40);
    const maxQ = moles * molarHeatCapacityCv * 1500;
    heatQJoules = Math.max(minQ, Math.min(maxQ, input.heatInputJoules ?? 1500));
    workByGasWJoules = 0;
    deltaUJoules = heatQJoules;
    finalVolumeM3 = initialVolumeM3;
    finalTemperatureK =
      initialTemperatureK + deltaUJoules / (moles * molarHeatCapacityCv);
    finalPressurePa =
      (moles * UNIVERSAL_GAS_CONSTANT_R * finalTemperatureK) / finalVolumeM3;
  } else if (processMode === 'isobaric') {
    // Mode B — Constant-pressure process (P2 = P1, W = P ΔV, Q = n Cp ΔT, ΔU = Q - W)
    const minQ = -moles * molarHeatCapacityCp * (initialTemperatureK - 40);
    const maxQ = moles * molarHeatCapacityCp * 1500;
    heatQJoules = Math.max(minQ, Math.min(maxQ, input.heatInputJoules ?? 2000));
    finalPressurePa = initialPressurePa;
    const deltaT = heatQJoules / (moles * molarHeatCapacityCp);
    finalTemperatureK = initialTemperatureK + deltaT;
    finalVolumeM3 =
      (moles * UNIVERSAL_GAS_CONSTANT_R * finalTemperatureK) / finalPressurePa;
    workByGasWJoules = finalPressurePa * (finalVolumeM3 - initialVolumeM3);
    deltaUJoules = heatQJoules - workByGasWJoules;
  } else if (processMode === 'isothermal') {
    // Mode C — Isothermal process (T2 = T1, ΔU = 0, Q = W = n R T ln(V2/V1))
    finalVolumeM3 = Math.max(
      0.001,
      Math.min(0.2, input.targetFinalVolumeM3 ?? initialVolumeM3 * 1.8)
    );
    finalTemperatureK = initialTemperatureK;
    finalPressurePa =
      (moles * UNIVERSAL_GAS_CONSTANT_R * finalTemperatureK) / finalVolumeM3;
    deltaUJoules = 0;
    workByGasWJoules =
      moles *
      UNIVERSAL_GAS_CONSTANT_R *
      initialTemperatureK *
      Math.log(finalVolumeM3 / initialVolumeM3);
    heatQJoules = workByGasWJoules;
  } else {
    // Mode D — Adiabatic process (Q = 0, P V^γ = const, ΔU = -W = n Cv ΔT)
    finalVolumeM3 = Math.max(
      0.001,
      Math.min(0.2, input.targetFinalVolumeM3 ?? initialVolumeM3 * 1.8)
    );
    heatQJoules = 0;
    finalTemperatureK =
      initialTemperatureK *
      Math.pow(initialVolumeM3 / finalVolumeM3, adiabaticIndexGamma - 1);
    finalPressurePa =
      (moles * UNIVERSAL_GAS_CONSTANT_R * finalTemperatureK) / finalVolumeM3;
    deltaUJoules =
      moles * molarHeatCapacityCv * (finalTemperatureK - initialTemperatureK);
    workByGasWJoules = -deltaUJoules;
  }

  const finalInternalEnergyJoules = initialInternalEnergyJoules + deltaUJoules;
  const workOnGasAJoules = -workByGasWJoules;
  const energyBalanceResidualJoules = Math.abs(
    deltaUJoules - (heatQJoules - workByGasWJoules)
  );
  const isEnergyConserved = energyBalanceResidualJoules < 1e-6;

  // Generate P-V diagram curve comparing active path with isothermal & adiabatic references
  const pvCurve: PVDiagramPoint[] = [];
  const steps = 40;
  const vMin = Math.min(initialVolumeM3, finalVolumeM3);
  const vMax = Math.max(initialVolumeM3, finalVolumeM3);
  const spanV = Math.max(0.004, vMax - vMin);
  const plotVStart = Math.max(0.001, vMin - 0.1 * spanV);
  const plotVEnd = Math.min(0.22, vMax + 0.1 * spanV);

  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const vRef =
      processMode === 'isochoric'
        ? plotVStart + frac * (plotVEnd - plotVStart)
        : initialVolumeM3 + frac * (finalVolumeM3 - initialVolumeM3);

    let pActive = initialPressurePa;
    let tActive = initialTemperatureK;

    if (processMode === 'isochoric') {
      pActive = initialPressurePa + frac * (finalPressurePa - initialPressurePa);
      tActive =
        initialTemperatureK +
        frac * (finalTemperatureK - initialTemperatureK);
    } else if (processMode === 'isobaric') {
      pActive = initialPressurePa;
      tActive = (pActive * vRef) / (moles * UNIVERSAL_GAS_CONSTANT_R);
    } else if (processMode === 'isothermal') {
      pActive =
        (moles * UNIVERSAL_GAS_CONSTANT_R * initialTemperatureK) / vRef;
      tActive = initialTemperatureK;
    } else {
      pActive =
        initialPressurePa *
        Math.pow(initialVolumeM3 / vRef, adiabaticIndexGamma);
      tActive = (pActive * vRef) / (moles * UNIVERSAL_GAS_CONSTANT_R);
    }

    const pIsoRef =
      (moles * UNIVERSAL_GAS_CONSTANT_R * initialTemperatureK) / vRef;
    const pAdiaRef =
      initialPressurePa *
      Math.pow(initialVolumeM3 / vRef, adiabaticIndexGamma);

    pvCurve.push({
      volumeM3: Number(
        (processMode === 'isochoric' ? initialVolumeM3 : vRef).toFixed(6)
      ),
      volumeLiters: Number(
        ((processMode === 'isochoric' ? initialVolumeM3 : vRef) * 1000).toFixed(
          3
        )
      ),
      pressurePa: Number(pActive.toFixed(2)),
      pressureKPa: Number((pActive / 1000).toFixed(3)),
      isothermalRefKPa: Number((pIsoRef / 1000).toFixed(3)),
      adiabaticRefKPa: Number((pAdiaRef / 1000).toFixed(3)),
      temperatureK: Number(tActive.toFixed(2)),
    });
  }

  return {
    processMode,
    gasType,
    degreesOfFreedom,
    adiabaticIndexGamma,
    molarHeatCapacityCv,
    molarHeatCapacityCp,
    moles,
    initialPressurePa,
    initialVolumeM3,
    initialTemperatureK,
    finalPressurePa,
    finalVolumeM3,
    finalTemperatureK,
    deltaVolumeM3: finalVolumeM3 - initialVolumeM3,
    deltaTemperatureK: finalTemperatureK - initialTemperatureK,
    initialInternalEnergyJoules,
    finalInternalEnergyJoules,
    heatQJoules,
    workByGasWJoules,
    workOnGasAJoules,
    deltaUJoules,
    energyBalanceResidualJoules,
    isEnergyConserved,
    pvCurve,
  };
}

// ----------------------------------------------------------------------------
// 43. Magnetic Force on a Current-Carrying Conductor (exp_g12_magnetic_force_current_balance)
// ----------------------------------------------------------------------------

export type ConductorCurrentDirection = 'forward' | 'reverse';
export type UniformMagneticFieldDirection = 'N_to_S' | 'S_to_N';
export type MagneticForceDirection = 'upward' | 'downward' | 'zero';

export interface MagneticForceConductorInput {
  magneticFluxDensityTesla: number;
  currentAmperes: number;
  conductorLengthMeters: number;
  angleThetaDeg: number;
  currentDirection?: ConductorCurrentDirection;
  fieldDirection?: UniformMagneticFieldDirection;
  gravityMps2?: number;
}

export interface MagneticForceConductorOutput {
  magneticFluxDensityTesla: number;
  currentAmperes: number;
  conductorLengthMeters: number;
  angleThetaDeg: number;
  angleThetaRad: number;
  sinTheta: number;
  currentDirection: ConductorCurrentDirection;
  fieldDirection: UniformMagneticFieldDirection;
  forceMagnitudeNewtons: number;
  forceMagnitudeMillinewtons: number;
  perpendicularMaxForceNewtons: number;
  signedForceNewtons: number;
  forceDirection: MagneticForceDirection;
  forceDirectionLabelVi: string;
  balanceApparentMassDeltaGrams: number;
  reconstructedMagneticFieldTesla: number | null;
  forceVsCurrentSeries: Array<{ currentA: number; forceN: number; forceMN: number }>;
  forceVsFieldSeries: Array<{ fieldT: number; forceN: number; forceMN: number }>;
  forceVsLengthSeries: Array<{ lengthM: number; lengthCm: number; forceN: number; forceMN: number }>;
  forceVsSinThetaSeries: Array<{
    angleDeg: number;
    sinTheta: number;
    forceN: number;
    forceMN: number;
  }>;
}

export function calculateMagneticForceOnConductor(
  input: MagneticForceConductorInput
): MagneticForceConductorOutput {
  const magneticFluxDensityTesla = Math.max(0, input.magneticFluxDensityTesla);
  const currentAmperes = Math.max(0, input.currentAmperes);
  const conductorLengthMeters = Math.max(0, input.conductorLengthMeters);
  const angleThetaDeg = Math.max(0, Math.min(180, input.angleThetaDeg));
  const angleThetaRad = (angleThetaDeg * Math.PI) / 180;
  const rawSin = Math.sin(angleThetaRad);
  const sinTheta = Math.abs(rawSin) < 1e-12 ? 0 : rawSin;

  const currentDirection: ConductorCurrentDirection =
    input.currentDirection ?? 'forward';
  const fieldDirection: UniformMagneticFieldDirection =
    input.fieldDirection ?? 'N_to_S';
  const gravityMps2 = Math.max(1, input.gravityMps2 ?? 9.8);

  const perpendicularMaxForceNewtons =
    magneticFluxDensityTesla * currentAmperes * conductorLengthMeters;
  const forceMagnitudeNewtons = perpendicularMaxForceNewtons * sinTheta;
  const forceMagnitudeMillinewtons = forceMagnitudeNewtons * 1000;

  const currentSign = currentDirection === 'forward' ? 1 : -1;
  const fieldSign = fieldDirection === 'N_to_S' ? 1 : -1;
  const crossSign = forceMagnitudeNewtons > 1e-12 ? currentSign * fieldSign : 0;
  const signedForceNewtons = crossSign * forceMagnitudeNewtons;

  let forceDirection: MagneticForceDirection = 'zero';
  let forceDirectionLabelVi = 'Bằng 0 (Không có lực từ)';
  if (crossSign > 0) {
    forceDirection = 'upward';
    forceDirectionLabelVi = 'Hướng thẳng đứng lên trên (+Oz)';
  } else if (crossSign < 0) {
    forceDirection = 'downward';
    forceDirectionLabelVi = 'Hướng thẳng đứng xuống dưới (-Oz)';
  }

  // Apparent mass change on digital current balance: Δm (g) = (F_signed / g) * 1000
  const balanceApparentMassDeltaGrams =
    (signedForceNewtons / gravityMps2) * 1000;

  const denom = currentAmperes * conductorLengthMeters * sinTheta;
  const reconstructedMagneticFieldTesla =
    denom > 1e-9 ? forceMagnitudeNewtons / denom : null;

  // 1. Force vs Current (0 to 10 A)
  const forceVsCurrentSeries: Array<{
    currentA: number;
    forceN: number;
    forceMN: number;
  }> = [];
  for (let i = 0; i <= 10; i++) {
    const curI = i;
    const f =
      magneticFluxDensityTesla * curI * conductorLengthMeters * sinTheta;
    forceVsCurrentSeries.push({
      currentA: curI,
      forceN: Number(f.toFixed(6)),
      forceMN: Number((f * 1000).toFixed(3)),
    });
  }

  // 2. Force vs Magnetic Flux Density B (0 to 1.0 T)
  const forceVsFieldSeries: Array<{
    fieldT: number;
    forceN: number;
    forceMN: number;
  }> = [];
  for (let i = 0; i <= 10; i++) {
    const bVal = Number((i * 0.1).toFixed(2));
    const f = bVal * currentAmperes * conductorLengthMeters * sinTheta;
    forceVsFieldSeries.push({
      fieldT: bVal,
      forceN: Number(f.toFixed(6)),
      forceMN: Number((f * 1000).toFixed(3)),
    });
  }

  // 3. Force vs Conductor Length L (0.02 to 0.20 m)
  const forceVsLengthSeries: Array<{
    lengthM: number;
    lengthCm: number;
    forceN: number;
    forceMN: number;
  }> = [];
  for (let i = 1; i <= 10; i++) {
    const lVal = Number((i * 0.02).toFixed(3));
    const f = magneticFluxDensityTesla * currentAmperes * lVal * sinTheta;
    forceVsLengthSeries.push({
      lengthM: lVal,
      lengthCm: Number((lVal * 100).toFixed(1)),
      forceN: Number(f.toFixed(6)),
      forceMN: Number((f * 1000).toFixed(3)),
    });
  }

  // 4. Force vs sin(theta) (0° to 180°)
  const forceVsSinThetaSeries: Array<{
    angleDeg: number;
    sinTheta: number;
    forceN: number;
    forceMN: number;
  }> = [];
  for (let deg = 0; deg <= 180; deg += 15) {
    const s = Math.sin((deg * Math.PI) / 180);
    const cleanS = Math.abs(s) < 1e-12 ? 0 : s;
    const f = perpendicularMaxForceNewtons * cleanS;
    forceVsSinThetaSeries.push({
      angleDeg: deg,
      sinTheta: Number(cleanS.toFixed(4)),
      forceN: Number(f.toFixed(6)),
      forceMN: Number((f * 1000).toFixed(3)),
    });
  }

  return {
    magneticFluxDensityTesla,
    currentAmperes,
    conductorLengthMeters,
    angleThetaDeg,
    angleThetaRad,
    sinTheta,
    currentDirection,
    fieldDirection,
    forceMagnitudeNewtons,
    forceMagnitudeMillinewtons,
    perpendicularMaxForceNewtons,
    signedForceNewtons,
    forceDirection,
    forceDirectionLabelVi,
    balanceApparentMassDeltaGrams,
    reconstructedMagneticFieldTesla,
    forceVsCurrentSeries,
    forceVsFieldSeries,
    forceVsLengthSeries,
    forceVsSinThetaSeries,
  };
}

// ----------------------------------------------------------------------------
// 44. Nuclear Fission & Nuclear Reactor Simulation (exp_g12_nuclear_fission_reactor)
// ----------------------------------------------------------------------------

export type ReactorCriticalityRegime =
  | 'subcritical'
  | 'critical'
  | 'supercritical';

export interface FissionChannelExample {
  id: string;
  equationLatex: string;
  productsLabelVi: string;
  neutronsReleasedNu: number;
  massDefectAtomicUnits: number;
  energyReleasedMeV: number;
}

export const REPRESENTATIVE_U235_FISSION_CHANNELS: readonly FissionChannelExample[] = [
  {
    id: 'kr_ba_channel',
    equationLatex:
      '{}^{235}_{92}\\mathrm{U} + {}^{1}_{0}n \\rightarrow {}^{141}_{56}\\mathrm{Ba} + {}^{92}_{36}\\mathrm{Kr} + 3\\,{}^{1}_{0}n',
    productsLabelVi: 'Bari-141 + Krypton-92 + 3 neutron',
    neutronsReleasedNu: 3,
    massDefectAtomicUnits: 0.215,
    energyReleasedMeV: 200.27,
  },
  {
    id: 'xe_sr_channel',
    equationLatex:
      '{}^{235}_{92}\\mathrm{U} + {}^{1}_{0}n \\rightarrow {}^{140}_{54}\\mathrm{Xe} + {}^{94}_{38}\\mathrm{Sr} + 2\\,{}^{1}_{0}n',
    productsLabelVi: 'Xenon-140 + Stronti-94 + 2 neutron',
    neutronsReleasedNu: 2,
    massDefectAtomicUnits: 0.213,
    energyReleasedMeV: 198.41,
  },
  {
    id: 'cs_rb_channel',
    equationLatex:
      '{}^{235}_{92}\\mathrm{U} + {}^{1}_{0}n \\rightarrow {}^{137}_{55}\\mathrm{Cs} + {}^{96}_{37}\\mathrm{Rb} + 3\\,{}^{1}_{0}n',
    productsLabelVi: 'Cesi-137 + Rubidi-96 + 3 neutron',
    neutronsReleasedNu: 3,
    massDefectAtomicUnits: 0.216,
    energyReleasedMeV: 201.2,
  },
] as const;

export interface NuclearFissionGenerationRecord {
  generationIndex: number;
  theoreticalNeutronCount: number;
  simulatedNeutronCount: number;
  visualRenderedNeutronCount: number;
  fissionEventsInGeneration: number;
  energyReleasedInGenerationMeV: number;
  energyReleasedInGenerationJoules: number;
  cumulativeEnergyMeV: number;
  cumulativeEnergyJoules: number;
  isCapped: boolean;
}

export interface NuclearFissionReactorInput {
  initialNeutrons?: number;
  controlRodInsertionPercent?: number; // 0% to 100%
  moderatorEffectiveness?: number; // 0.5 to 1.0
  directKEffOverride?: number; // optional direct k_eff input
  averageNeutronsPerFissionNu?: number; // default 2.43 for U-235
  massDefectAtomicUnits?: number; // default 0.215 u (~200.27 MeV)
  maxGenerations?: number;
  populationCap?: number;
  visualParticleCap?: number;
  thermalEfficiencyPercent?: number;
}

export interface NuclearFissionReactorOutput {
  initialNeutrons: number;
  controlRodInsertionPercent: number;
  moderatorEffectiveness: number;
  averageNeutronsPerFissionNu: number;
  effectiveMultiplicationFactorK: number;
  criticalityRegime: ReactorCriticalityRegime;
  criticalityLabelVi: string;
  massDefectAtomicUnits: number;
  massDefectKg: number;
  energyPerFissionMeV: number;
  energyPerFissionEV: number;
  energyPerFissionJoules: number;
  maxGenerations: number;
  populationCap: number;
  visualParticleCap: number;
  isPopulationCapped: boolean;
  totalFissionEventsSimulated: number;
  totalEnergyReleasedMeV: number;
  totalEnergyReleasedJoules: number;
  thermalEfficiencyPercent: number;
  representativeFissionChannels: readonly FissionChannelExample[];
  generations: NuclearFissionGenerationRecord[];
}

const ELEMENTARY_CHARGE_EV_TO_J = 1.602176634e-19; // Exact SI definition: 1 eV = 1.602176634e-19 J
const SPEED_OF_LIGHT_MPS = 299792458; // Exact SI definition
const ATOMIC_MASS_UNIT_KG = 1.6605390666e-27; // kg

export function calculateNuclearFissionReactor(
  input: NuclearFissionReactorInput
): NuclearFissionReactorOutput {
  const initialNeutrons = Math.max(
    1,
    Math.min(100, Math.round(input.initialNeutrons ?? 4))
  );
  const controlRodInsertionPercent = Math.max(
    0,
    Math.min(100, input.controlRodInsertionPercent ?? 50)
  );
  const moderatorEffectiveness = Math.max(
    0.4,
    Math.min(1.0, input.moderatorEffectiveness ?? 0.92)
  );
  const averageNeutronsPerFissionNu = Math.max(
    2.0,
    Math.min(3.0, input.averageNeutronsPerFissionNu ?? 2.43)
  );

  // Compute k_eff either from direct override or from control-rod insertion & moderator effectiveness
  // Calibrated so that at moderator=0.92 and controlRodInsertionPercent=50%, k_eff = 1.000 (critical)
  let effectiveMultiplicationFactorK: number;
  if (input.directKEffOverride !== undefined) {
    effectiveMultiplicationFactorK = Math.max(
      0,
      Math.min(2.5, input.directKEffOverride)
    );
  } else {
    const rawK =
      averageNeutronsPerFissionNu *
      moderatorEffectiveness *
      (0.8473 - 0.008 * controlRodInsertionPercent);
    effectiveMultiplicationFactorK = Number(
      Math.max(0.1, Math.min(2.2, rawK)).toFixed(4)
    );
  }

  let criticalityRegime: ReactorCriticalityRegime = 'critical';
  let criticalityLabelVi = 'Tới hạn ổn định (k_eff = 1)';
  if (effectiveMultiplicationFactorK < 0.999) {
    criticalityRegime = 'subcritical';
    criticalityLabelVi = 'Dưới tới hạn (k_eff < 1 — Phản ứng tắt dần)';
  } else if (effectiveMultiplicationFactorK > 1.001) {
    criticalityRegime = 'supercritical';
    criticalityLabelVi = 'Vượt tới hạn (k_eff > 1 — Phản ứng tăng trưởng)';
  }

  // Mass-energy calculation E = Δm * c^2
  const massDefectAtomicUnits = Math.max(
    0.05,
    Math.min(0.5, input.massDefectAtomicUnits ?? 0.215)
  );
  const massDefectKg = massDefectAtomicUnits * ATOMIC_MASS_UNIT_KG;
  const energyPerFissionJoules =
    massDefectKg * SPEED_OF_LIGHT_MPS * SPEED_OF_LIGHT_MPS;
  const energyPerFissionEV =
    energyPerFissionJoules / ELEMENTARY_CHARGE_EV_TO_J;
  const energyPerFissionMeV = energyPerFissionEV / 1e6;

  const maxGenerations = Math.max(
    1,
    Math.min(25, Math.round(input.maxGenerations ?? 12))
  );
  const populationCap = Math.max(
    100,
    Math.min(100000, Math.round(input.populationCap ?? 5000))
  );
  const visualParticleCap = Math.max(
    20,
    Math.min(200, Math.round(input.visualParticleCap ?? 80))
  );
  const thermalEfficiencyPercent = Math.max(
    20,
    Math.min(45, input.thermalEfficiencyPercent ?? 33)
  );

  const generations: NuclearFissionGenerationRecord[] = [];
  let cumulativeEnergyMeV = 0;
  let cumulativeEnergyJoules = 0;
  let totalFissionEventsSimulated = 0;
  let isPopulationCapped = false;

  for (let g = 0; g <= maxGenerations; g++) {
    const theoCount =
      initialNeutrons * Math.pow(effectiveMultiplicationFactorK, g);
    const capped = theoCount > populationCap;
    if (capped) {
      isPopulationCapped = true;
    }
    const simCount = Math.min(populationCap, theoCount);
    const visualCount = Math.min(visualParticleCap, Math.round(simCount));
    const fissionEvents = Number(simCount.toFixed(2));
    const genEnergyMeV = fissionEvents * energyPerFissionMeV;
    const genEnergyJoules = fissionEvents * energyPerFissionJoules;

    totalFissionEventsSimulated += fissionEvents;
    cumulativeEnergyMeV += genEnergyMeV;
    cumulativeEnergyJoules += genEnergyJoules;

    generations.push({
      generationIndex: g,
      theoreticalNeutronCount: Number(theoCount.toFixed(3)),
      simulatedNeutronCount: Number(simCount.toFixed(3)),
      visualRenderedNeutronCount: visualCount,
      fissionEventsInGeneration: fissionEvents,
      energyReleasedInGenerationMeV: Number(genEnergyMeV.toFixed(2)),
      energyReleasedInGenerationJoules: genEnergyJoules,
      cumulativeEnergyMeV: Number(cumulativeEnergyMeV.toFixed(2)),
      cumulativeEnergyJoules,
      isCapped: capped,
    });
  }

  return {
    initialNeutrons,
    controlRodInsertionPercent,
    moderatorEffectiveness,
    averageNeutronsPerFissionNu,
    effectiveMultiplicationFactorK,
    criticalityRegime,
    criticalityLabelVi,
    massDefectAtomicUnits,
    massDefectKg,
    energyPerFissionMeV,
    energyPerFissionEV,
    energyPerFissionJoules,
    maxGenerations,
    populationCap,
    visualParticleCap,
    isPopulationCapped,
    totalFissionEventsSimulated: Number(
      totalFissionEventsSimulated.toFixed(2)
    ),
    totalEnergyReleasedMeV: Number(cumulativeEnergyMeV.toFixed(2)),
    totalEnergyReleasedJoules: cumulativeEnergyJoules,
    thermalEfficiencyPercent,
    representativeFissionChannels: REPRESENTATIVE_U235_FISSION_CHANNELS,
    generations,
  };
}

// ============================================================================
// THPTQG PROBLEM LAB — MODULE 01: SLIDING CONDUCTING ROD ON PARALLEL RAILS
// Problem ID: problem_g12_sliding_rod_induction
// ============================================================================

export type SlidingRodScenarioId =
  | 'scenario_a_horizontal_frictionless'
  | 'scenario_b_inclined_frictionless'
  | 'scenario_c_external_force'
  | 'scenario_d_with_friction';

export type SlidingRodFieldDirection = 'into_screen' | 'out_of_screen';
export type SlidingRodCurrentDirection = 'N_to_M' | 'M_to_N' | 'none';
export type SlidingRodLoopCurrentSense = 'ccw' | 'cw' | 'none';

export interface SlidingRodInductionInput {
  scenarioId?: SlidingRodScenarioId;
  /** Magnetic flux density magnitude B in Tesla (0 <= B <= 2.0; typical range 0.05..2.0 T, 0 allowed for boundary test) */
  magneticFieldTesla?: number;
  /** Orientation of uniform magnetic field perpendicular to rail plane */
  fieldDirection?: SlidingRodFieldDirection;
  /** Active length l of the rod between the rails in meters (0.1..1.0 m) */
  rodLengthMeters?: number;
  /** Mass m of the sliding rod in kg (0.05..2.0 kg) */
  rodMassKg?: number;
  /** Total effective circuit resistance R in Ohms (0.1..20 Ω, includes resistor + rod + rails) */
  totalResistanceOhms?: number;
  /** Initial velocity v_0 along the rails in m/s (-10..+10 m/s; +x is right / down-incline) */
  initialVelocityMps?: number;
  /** Rail inclination angle θ in degrees (0..60°; 0° = horizontal, >0° = +x points down the incline) */
  inclinationAngleDeg?: number;
  /** External mechanical force F_ext along +x in Newtons (-20..+20 N) */
  externalForceNewtons?: number;
  /** Coefficient of kinetic/limiting static friction μ between rod and rails (0..0.5) */
  frictionCoefficientMu?: number;
  /** Gravitational acceleration g in m/s² (defaults to 9.8 m/s² for Vietnamese THPTQG problems) */
  gravityMps2?: number;
  /** Evaluation time t in seconds for instantaneous snapshot (defaults to 0) */
  evaluationTimeSeconds?: number;
  /** Total simulation horizon in seconds (defaults to 5.0 s) */
  simulationDurationSeconds?: number;
  /** Integration time step dt in seconds (defaults to 0.02 s) */
  timeStepSeconds?: number;
}

export interface SlidingRodTimePoint {
  timeSeconds: number;
  positionMeters: number;
  velocityMps: number;
  accelerationMps2: number;
  inducedEmfMagnitudeVolts: number;
  signedInducedEmfVolts: number;
  inducedCurrentMagnitudeAmps: number;
  signedInducedCurrentAmps: number;
  magneticForceMagnitudeNewtons: number;
  signedMagneticForceNewtons: number;
  gravityAlongRailsNewtons: number;
  externalForceNewtons: number;
  signedFrictionForceNewtons: number;
  netForceNewtons: number;
  jouleHeatingPowerWatts: number;
  accumulatedJouleHeatJoules: number;
  accumulatedFrictionHeatJoules: number;
  workByExternalForceJoules: number;
  workByGravityJoules: number;
  potentialEnergyChangeJoules: number;
  kineticEnergyJoules: number;
  mechanicalEnergyChangeJoules: number;
  energyBalanceResidualJoules: number;
  rodCurrentDirection: SlidingRodCurrentDirection;
  loopCurrentSense: SlidingRodLoopCurrentSense;
}

export interface SlidingRodInductionOutput {
  problemId: 'problem_g12_sliding_rod_induction';
  scenarioId: SlidingRodScenarioId;
  scenarioTitleVi: string;
  resistanceModelAssumptionVi: string;
  frictionModelAssumptionVi: string;
  // Validated input parameters
  magneticFieldTesla: number;
  fieldDirection: SlidingRodFieldDirection;
  signedFieldBzTesla: number;
  rodLengthMeters: number;
  rodMassKg: number;
  totalResistanceOhms: number;
  initialVelocityMps: number;
  inclinationAngleDeg: number;
  inclinationAngleRad: number;
  externalForceNewtons: number;
  frictionCoefficientMu: number;
  gravityMps2: number;
  evaluationTimeSeconds: number;
  simulationDurationSeconds: number;
  timeStepSeconds: number;
  // Characteristic physical constants of the system
  electromagneticDampingFactor: number; // k_B = B^2 * l^2 / R (N·s/m)
  characteristicTimeConstantTauSeconds: number; // τ = m * R / (B^2 * l^2) (s), Infinity if B*l = 0
  normalForceNewtons: number; // N = m * g * cos(θ)
  gravityAlongRailsNewtons: number; // F_g|| = m * g * sin(θ)
  maxFrictionForceMagnitudeNewtons: number; // F_ms,max = μ * m * g * cos(θ)
  // Analytical benchmarks
  terminalVelocityMps: number; // Steady-state v_terminal (m/s)
  scenarioAAnalyticalVelocityAtEvalMps: number; // v_0 * exp(-t / τ)
  scenarioAAnalyticalAccelerationAtEvalMps2: number; // -(B^2 l^2 / mR) * v(t)
  scenarioAMaxStoppingDistanceMeters: number; // v_0 * τ
  scenarioBAnalyticalTerminalVelocityMps: number; // m * g * sin(θ) * R / (B^2 * l^2)
  scenarioCAnalyticalTerminalVelocityMps: number; // F_ext * R / (B^2 * l^2)
  // Instantaneous state at t = 0
  initialState: SlidingRodTimePoint;
  // Instantaneous state at evaluationTimeSeconds
  evaluatedState: SlidingRodTimePoint;
  // Final state at simulationDurationSeconds
  finalState: SlidingRodTimePoint;
  // Full RK4 trajectory for synchronized 6 graphs & animation scrubber
  trajectory: SlidingRodTimePoint[];
  // Explanations of Lenz's law and right-hand rule at evaluatedState
  rightHandRuleExplanationVi: string;
  lenzLawExplanationVi: string;
  forceBalanceExplanationVi: string;
}

const SLIDING_ROD_VEL_EPS = 1e-7;

/**
 * Helper to determine current directions from instantaneous velocity v and field orientation.
 * Convention:
 * - Positive +x is to the right (or down the incline).
 * - Rod MN has end M on the upper rail (+y) and end N on the lower rail (-y), with resistor R closing the loop on the left (x = 0).
 * - When B points into the screen (⊗, B_z < 0) and v > 0 (+x):
 *   By Right-Hand Rule, induced EMF drives positive charge from N -> M (upward along rod),
 *   so current flows N -> M inside the rod and counterclockwise (ccw) around the closed loop,
 *   producing an out-of-screen (⊙) induced field that opposes the increasing into-screen flux.
 */
function resolveSlidingRodDirections(
  velocityMps: number,
  magneticFieldTesla: number,
  fieldDirection: SlidingRodFieldDirection
): {
  rodCurrentDirection: SlidingRodCurrentDirection;
  loopCurrentSense: SlidingRodLoopCurrentSense;
  signedEmfMultiplier: number; // +1 if N_to_M (ccw), -1 if M_to_N (cw), 0 if none
} {
  if (Math.abs(velocityMps) <= SLIDING_ROD_VEL_EPS || magneticFieldTesla <= 1e-9) {
    return {
      rodCurrentDirection: 'none',
      loopCurrentSense: 'none',
      signedEmfMultiplier: 0,
    };
  }
  const vSign = velocityMps > 0 ? 1 : -1;
  const intoScreenSign = fieldDirection === 'into_screen' ? 1 : -1;
  const sense = vSign * intoScreenSign;
  if (sense > 0) {
    return {
      rodCurrentDirection: 'N_to_M',
      loopCurrentSense: 'ccw',
      signedEmfMultiplier: 1,
    };
  }
  return {
    rodCurrentDirection: 'M_to_N',
    loopCurrentSense: 'cw',
    signedEmfMultiplier: -1,
  };
}

/**
 * Computes the signed friction force along +x given instantaneous velocity v,
 * driving force at rest F_drive = m*g*sin(θ) + F_ext, and maximum friction magnitude F_fric_max = μ*m*g*cos(θ).
 * Crucially:
 * - When moving (|v| > eps), kinetic friction strictly opposes v: F_friction = -sgn(v) * F_fric_max.
 * - When at rest (|v| <= eps), static/limiting friction opposes F_drive and never exceeds |F_drive|,
 *   so friction NEVER accelerates a stationary rod.
 */
function computeSignedFrictionForce(
  velocityMps: number,
  drivingForceNewtons: number,
  maxFrictionMagnitudeNewtons: number
): number {
  if (maxFrictionMagnitudeNewtons <= 0) return 0;
  if (Math.abs(velocityMps) > SLIDING_ROD_VEL_EPS) {
    return velocityMps > 0 ? -maxFrictionMagnitudeNewtons : maxFrictionMagnitudeNewtons;
  }
  // At rest (|v| <= eps)
  if (Math.abs(drivingForceNewtons) <= maxFrictionMagnitudeNewtons) {
    return -drivingForceNewtons;
  }
  return drivingForceNewtons > 0 ? -maxFrictionMagnitudeNewtons : maxFrictionMagnitudeNewtons;
}

export function calculateSlidingRodInductionProblem(
  input: SlidingRodInductionInput = {}
): SlidingRodInductionOutput {
  const scenarioId: SlidingRodScenarioId =
    input.scenarioId ?? 'scenario_a_horizontal_frictionless';

  // Allow B = 0 explicitly for boundary Test A while keeping UI slider range 0.05..2.0 T
  const rawB = input.magneticFieldTesla ?? 0.5;
  const magneticFieldTesla = Number.isFinite(rawB) ? clampValue(rawB, 0, 5.0) : 0.5;
  const fieldDirection: SlidingRodFieldDirection = input.fieldDirection ?? 'into_screen';
  const signedFieldBzTesla =
    fieldDirection === 'into_screen' ? -magneticFieldTesla : magneticFieldTesla;

  const rawL = input.rodLengthMeters ?? 0.5;
  const rodLengthMeters = Number.isFinite(rawL) ? clampValue(rawL, 0.05, 2.0) : 0.5;

  const rawM = input.rodMassKg ?? 0.2;
  const rodMassKg = Number.isFinite(rawM) ? clampValue(rawM, 0.01, 5.0) : 0.2;

  const rawR = input.totalResistanceOhms ?? 2.0;
  const totalResistanceOhms = Number.isFinite(rawR) ? clampValue(rawR, 0.05, 100.0) : 2.0;

  const rawV0 = input.initialVelocityMps ?? 4.0;
  const initialVelocityMps = Number.isFinite(rawV0) ? clampValue(rawV0, -20.0, 20.0) : 4.0;

  const rawTheta = input.inclinationAngleDeg ?? 0;
  const inclinationAngleDeg = Number.isFinite(rawTheta) ? clampValue(rawTheta, 0, 60) : 0;
  const inclinationAngleRad = (inclinationAngleDeg * Math.PI) / 180;

  const rawFext = input.externalForceNewtons ?? 0;
  const externalForceNewtons = Number.isFinite(rawFext) ? clampValue(rawFext, -50, 50) : 0;

  const rawMu = input.frictionCoefficientMu ?? 0;
  const frictionCoefficientMu = Number.isFinite(rawMu) ? clampValue(rawMu, 0, 0.8) : 0;

  const rawG = input.gravityMps2 ?? 9.8;
  const gravityMps2 = Number.isFinite(rawG) ? clampValue(rawG, 1.0, 25.0) : 9.8;

  const rawDuration = input.simulationDurationSeconds ?? 5.0;
  const simulationDurationSeconds = Number.isFinite(rawDuration)
    ? clampValue(rawDuration, 0.2, 20.0)
    : 5.0;

  const rawDt = input.timeStepSeconds ?? 0.02;
  const timeStepSeconds = Number.isFinite(rawDt) ? clampValue(rawDt, 0.002, 0.1) : 0.02;

  const rawEvalT = input.evaluationTimeSeconds ?? 0;
  const evaluationTimeSeconds = Number.isFinite(rawEvalT)
    ? clampValue(rawEvalT, 0, simulationDurationSeconds)
    : 0;

  // Derived physical constants
  const blProduct = magneticFieldTesla * rodLengthMeters;
  const electromagneticDampingFactor = (blProduct * blProduct) / totalResistanceOhms; // B^2 * l^2 / R
  const characteristicTimeConstantTauSeconds =
    electromagneticDampingFactor > 1e-12
      ? rodMassKg / electromagneticDampingFactor
      : Number.POSITIVE_INFINITY;

  const normalForceNewtons = rodMassKg * gravityMps2 * Math.cos(inclinationAngleRad);
  const gravityAlongRailsNewtons = rodMassKg * gravityMps2 * Math.sin(inclinationAngleRad);
  const maxFrictionForceMagnitudeNewtons = frictionCoefficientMu * normalForceNewtons;
  const drivingForceNewtons = gravityAlongRailsNewtons + externalForceNewtons;

  // Analytical benchmarks
  const scenarioAAnalyticalVelocityAtEvalMps = Number.isFinite(characteristicTimeConstantTauSeconds)
    ? initialVelocityMps * Math.exp(-evaluationTimeSeconds / characteristicTimeConstantTauSeconds)
    : initialVelocityMps;
  const scenarioAAnalyticalAccelerationAtEvalMps2 =
    -(electromagneticDampingFactor / rodMassKg) * scenarioAAnalyticalVelocityAtEvalMps;
  const scenarioAMaxStoppingDistanceMeters = Number.isFinite(characteristicTimeConstantTauSeconds)
    ? Math.abs(initialVelocityMps) * characteristicTimeConstantTauSeconds
    : Number.POSITIVE_INFINITY;

  const scenarioBAnalyticalTerminalVelocityMps =
    electromagneticDampingFactor > 1e-12
      ? gravityAlongRailsNewtons / electromagneticDampingFactor
      : Number.POSITIVE_INFINITY;

  const scenarioCAnalyticalTerminalVelocityMps =
    electromagneticDampingFactor > 1e-12
      ? externalForceNewtons / electromagneticDampingFactor
      : Number.POSITIVE_INFINITY;

  let terminalVelocityMps = 0;
  if (Math.abs(drivingForceNewtons) <= maxFrictionForceMagnitudeNewtons) {
    terminalVelocityMps = 0;
  } else if (electromagneticDampingFactor > 1e-12) {
    const netSteadyDrive =
      Math.sign(drivingForceNewtons) *
      (Math.abs(drivingForceNewtons) - maxFrictionForceMagnitudeNewtons);
    terminalVelocityMps = netSteadyDrive / electromagneticDampingFactor;
  } else {
    terminalVelocityMps =
      drivingForceNewtons > 0 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
  }

  const initialKineticEnergyJoules = 0.5 * rodMassKg * initialVelocityMps * initialVelocityMps;

  // Build instantaneous state snapshot from integrated state vector
  const buildTimePoint = (
    t: number,
    x: number,
    v: number,
    wExt: number,
    wGrav: number,
    wFric: number,
    qJoule: number
  ): SlidingRodTimePoint => {
    const cleanV = Math.abs(v) <= SLIDING_ROD_VEL_EPS ? 0 : v;
    const emfMag = magneticFieldTesla * rodLengthMeters * Math.abs(cleanV);
    const dirInfo = resolveSlidingRodDirections(cleanV, magneticFieldTesla, fieldDirection);
    const signedEmf = dirInfo.signedEmfMultiplier * emfMag;
    const currentMag = emfMag / totalResistanceOhms;
    const signedCurrent = signedEmf / totalResistanceOhms;

    // Magnetic force always opposes instantaneous velocity v in a passive closed loop
    const signedMagForce = -electromagneticDampingFactor * cleanV;
    const magForceMag = Math.abs(signedMagForce);

    const signedFriction = computeSignedFrictionForce(
      cleanV,
      drivingForceNewtons,
      maxFrictionForceMagnitudeNewtons
    );

    const netForce =
      drivingForceNewtons + signedMagForce + signedFriction;
    const cleanNetForce =
      cleanV === 0 && Math.abs(drivingForceNewtons) <= maxFrictionForceMagnitudeNewtons
        ? 0
        : netForce;
    const accel = cleanNetForce / rodMassKg;

    const joulePower = currentMag * currentMag * totalResistanceOhms;
    const ek = 0.5 * rodMassKg * cleanV * cleanV;
    const deltaEp = -wGrav; // ΔE_p = -m*g*sin(θ)*Δx = -W_gravity
    const deltaMech = (ek - initialKineticEnergyJoules) + deltaEp;
    // Exact work-energy balance: E_k(t) - E_k(0) + ΔE_p - W_ext + Q_Joule + W_friction = 0
    const residual = deltaMech - wExt + qJoule + wFric;

    return {
      timeSeconds: Number(t.toFixed(6)),
      positionMeters: x,
      velocityMps: cleanV,
      accelerationMps2: accel,
      inducedEmfMagnitudeVolts: emfMag,
      signedInducedEmfVolts: signedEmf,
      inducedCurrentMagnitudeAmps: currentMag,
      signedInducedCurrentAmps: signedCurrent,
      magneticForceMagnitudeNewtons: magForceMag,
      signedMagneticForceNewtons: signedMagForce,
      gravityAlongRailsNewtons,
      externalForceNewtons,
      signedFrictionForceNewtons: signedFriction,
      netForceNewtons: cleanNetForce,
      jouleHeatingPowerWatts: joulePower,
      accumulatedJouleHeatJoules: qJoule,
      accumulatedFrictionHeatJoules: wFric,
      workByExternalForceJoules: wExt,
      workByGravityJoules: wGrav,
      potentialEnergyChangeJoules: deltaEp,
      kineticEnergyJoules: ek,
      mechanicalEnergyChangeJoules: deltaMech,
      energyBalanceResidualJoules: residual,
      rodCurrentDirection: dirInfo.rodCurrentDirection,
      loopCurrentSense: dirInfo.loopCurrentSense,
    };
  };

  // Derivative function for RK4 state vector y = [x, v, wExt, wGrav, wFric, qJoule]
  // Parameter `forceSignDirection` (-1, 0, +1) locks kinetic friction sign within a smooth sub-step
  const derivatives = (
    v: number,
    motionSign: number
  ): [number, number, number, number, number, number] => {
    if (motionSign === 0) {
      return [0, 0, 0, 0, 0, 0];
    }
    const fFric = -motionSign * maxFrictionForceMagnitudeNewtons;
    const fMag = -electromagneticDampingFactor * v;
    const fNet = drivingForceNewtons + fMag + fFric;
    const a = fNet / rodMassKg;
    const dx = v;
    const dv = a;
    const dwExt = externalForceNewtons * v;
    const dwGrav = gravityAlongRailsNewtons * v;
    const dwFric = maxFrictionForceMagnitudeNewtons * Math.abs(v);
    const dqJoule = electromagneticDampingFactor * v * v;
    return [dx, dv, dwExt, dwGrav, dwFric, dqJoule];
  };

  // Single smooth RK4 step of size h with fixed motionSign (-1, 0, +1)
  const rk4SubStep = (
    state: [number, number, number, number, number, number],
    h: number,
    motionSign: number
  ): [number, number, number, number, number, number] => {
    if (h <= 0 || motionSign === 0) return [...state];
    const v0 = state[1];
    const k1 = derivatives(v0, motionSign);
    const k2 = derivatives(v0 + 0.5 * h * k1[1], motionSign);
    const k3 = derivatives(v0 + 0.5 * h * k2[1], motionSign);
    const k4 = derivatives(v0 + h * k3[1], motionSign);
    return [
      state[0] + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      state[1] + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
      state[2] + (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
      state[3] + (h / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]),
      state[4] + (h / 6) * (k1[4] + 2 * k2[4] + 2 * k3[4] + k4[4]),
      state[5] + (h / 6) * (k1[5] + 2 * k2[5] + 2 * k3[5] + k4[5]),
    ];
  };

  // Advance state by dt with zero-crossing detection for friction deadband
  const advanceStateByDt = (
    state: [number, number, number, number, number, number],
    dt: number
  ): [number, number, number, number, number, number] => {
    // Use 4 internal sub-steps per output step for ultra-high accuracy & tight energy closure
    const numInternal = 4;
    const subDt = dt / numInternal;
    let cur = [...state] as [number, number, number, number, number, number];

    for (let s = 0; s < numInternal; s++) {
      const vCur = cur[1];
      let motionSign = 0;
      if (Math.abs(vCur) > SLIDING_ROD_VEL_EPS) {
        motionSign = vCur > 0 ? 1 : -1;
      } else if (Math.abs(drivingForceNewtons) > maxFrictionForceMagnitudeNewtons) {
        motionSign = drivingForceNewtons > 0 ? 1 : -1;
      } else {
        // Remains at rest
        cur[1] = 0;
        continue;
      }

      const next = rk4SubStep(cur, subDt, motionSign);
      // Check if velocity crossed zero during this sub-step
      if (
        Math.abs(vCur) > SLIDING_ROD_VEL_EPS &&
        vCur * next[1] <= 0
      ) {
        // Linear/bisection interpolation for fractional crossing time alpha in (0, 1]
        let lo = 0;
        let hi = 1;
        for (let iter = 0; iter < 12; iter++) {
          const mid = 0.5 * (lo + hi);
          const midState = rk4SubStep(cur, mid * subDt, motionSign);
          if (vCur * midState[1] <= 0) {
            hi = mid;
          } else {
            lo = mid;
          }
        }
        const alpha = 0.5 * (lo + hi);
        const atZero = rk4SubStep(cur, alpha * subDt, motionSign);
        atZero[1] = 0; // Exact zero velocity at crossing

        // Check static friction hold condition at v = 0
        if (Math.abs(drivingForceNewtons) <= maxFrictionForceMagnitudeNewtons) {
          cur = atZero;
        } else {
          const newMotionSign = drivingForceNewtons > 0 ? 1 : -1;
          cur = rk4SubStep(atZero, (1 - alpha) * subDt, newMotionSign);
        }
      } else {
        cur = next;
      }
    }
    return cur;
  };

  // Generate trajectory from t = 0 to simulationDurationSeconds
  const trajectory: SlidingRodTimePoint[] = [];
  let currentState: [number, number, number, number, number, number] = [
    0,
    initialVelocityMps,
    0,
    0,
    0,
    0,
  ];
  let currentTime = 0;
  trajectory.push(
    buildTimePoint(
      0,
      currentState[0],
      currentState[1],
      currentState[2],
      currentState[3],
      currentState[4],
      currentState[5]
    )
  );

  const totalSteps = Math.max(1, Math.round(simulationDurationSeconds / timeStepSeconds));
  for (let step = 1; step <= totalSteps; step++) {
    const targetTime = Math.min(simulationDurationSeconds, step * timeStepSeconds);
    const dt = targetTime - currentTime;
    if (dt > 1e-9) {
      currentState = advanceStateByDt(currentState, dt);
      currentTime = targetTime;
      trajectory.push(
        buildTimePoint(
          currentTime,
          currentState[0],
          currentState[1],
          currentState[2],
          currentState[3],
          currentState[4],
          currentState[5]
        )
      );
    }
  }

  // Compute exact state at evaluationTimeSeconds
  let evaluatedState: SlidingRodTimePoint = trajectory[0];
  if (evaluationTimeSeconds <= 1e-9) {
    evaluatedState = trajectory[0];
  } else {
    // Find nearest preceding trajectory point and advance by exact remainder
    let baseIdx = 0;
    for (let i = 0; i < trajectory.length; i++) {
      if (trajectory[i].timeSeconds <= evaluationTimeSeconds + 1e-9) {
        baseIdx = i;
      } else {
        break;
      }
    }
    const basePt = trajectory[baseIdx];
    const remDt = evaluationTimeSeconds - basePt.timeSeconds;
    if (remDt <= 1e-7) {
      evaluatedState = basePt;
    } else {
      const remState = advanceStateByDt(
        [
          basePt.positionMeters,
          basePt.velocityMps,
          basePt.workByExternalForceJoules,
          basePt.workByGravityJoules,
          basePt.accumulatedFrictionHeatJoules,
          basePt.accumulatedJouleHeatJoules,
        ],
        remDt
      );
      evaluatedState = buildTimePoint(
        evaluationTimeSeconds,
        remState[0],
        remState[1],
        remState[2],
        remState[3],
        remState[4],
        remState[5]
      );
    }
  }

  const scenarioTitles: Record<SlidingRodScenarioId, string> = {
    scenario_a_horizontal_frictionless:
      'Kịch bản A — Ray nằm ngang không ma sát, thanh trượt theo quán tính (Hãm từ hàm mũ)',
    scenario_b_inclined_frictionless:
      'Kịch bản B — Ray nghiêng góc θ không ma sát, trượt dưới tác dụng của trọng lực (Tiến tới vận tốc giới hạn v_gh)',
    scenario_c_external_force:
      'Kịch bản C — Kéo thanh bằng ngoại lực không đổi F_ext (Cân bằng động lực học & máy phát điện từ)',
    scenario_d_with_friction:
      'Kịch bản D — Chuyển động có ma sát trượt μ trên ray ngang hoặc nghiêng (Khảo sát đầy đủ lực cản cơ - điện)',
  };

  const rightHandRuleExplanationVi =
    evaluatedState.rodCurrentDirection === 'none'
      ? 'Khi thanh đứng yên (v = 0) hoặc B = 0, tốc độ biến thiên từ thông dΦ/dt = 0 nên suất điện động cảm ứng |ε| = B·l·|v| = 0 V và không có dòng điện cảm ứng (I = 0 A).'
      : evaluatedState.rodCurrentDirection === 'N_to_M'
        ? `Theo quy tắc bàn tay phải: Đặt bàn tay phải hứng các đường sức từ B (${fieldDirection === 'into_screen' ? 'hướng vào mặt phẳng ⊗' : 'hướng ra khỏi mặt phẳng ⊙'}), ngón cái choãi ra chỉ chiều vận tốc v (${evaluatedState.velocityMps >= 0 ? 'theo chiều +x' : 'theo chiều -x'}), chiều từ cổ tay đến bốn ngón tay chỉ từ N đến M. Dòng điện cảm ứng chạy từ N → M trong thanh (ngược chiều kim đồng hồ trên mạch kín), đầu M đóng vai trò cực dương của nguồn điện.`
        : `Theo quy tắc bàn tay phải: Đặt bàn tay phải hứng các đường sức từ B (${fieldDirection === 'into_screen' ? 'hướng vào mặt phẳng ⊗' : 'hướng ra khỏi mặt phẳng ⊙'}), ngón cái choãi ra chỉ chiều vận tốc v (${evaluatedState.velocityMps >= 0 ? 'theo chiều +x' : 'theo chiều -x'}), chiều từ cổ tay đến bốn ngón tay chỉ từ M đến N. Dòng điện cảm ứng chạy từ M → N trong thanh (cùng chiều kim đồng hồ trên mạch kín), đầu N đóng vai trò cực dương của nguồn điện.`;

  const lenzLawExplanationVi =
    evaluatedState.rodCurrentDirection === 'none'
      ? 'Định luật Lenz: Từ thông qua mạch kín không biến thiên nên không xuất hiện từ trường cảm ứng chống lại sự biến thiên từ thông.'
      : `Định luật Lenz & Quy tắc bàn tay trái: Dòng điện cảm ứng I = ${evaluatedState.inducedCurrentMagnitudeAmps.toFixed(3)} A sinh ra lực từ Ampère F_B = B·I·l = (B²·l²/R)·|v| = ${evaluatedState.magneticForceMagnitudeNewtons.toFixed(3)} N luôn ngược chiều với vận tốc tức thời v (${evaluatedState.signedMagneticForceNewtons <= 0 ? 'hướng theo chiều -x' : 'hướng theo chiều +x'}), đóng vai trò lực hãm điện từ chống lại nguyên nhân sinh ra cảm ứng.`;

  const forceBalanceExplanationVi = `Phương trình động lực học dọc theo ray (+x): m·a = m·g·sinθ + F_ext + F_B + F_ms = ${gravityAlongRailsNewtons.toFixed(3)} + (${externalForceNewtons.toFixed(3)}) + (${evaluatedState.signedMagneticForceNewtons.toFixed(3)}) + (${evaluatedState.signedFrictionForceNewtons.toFixed(3)}) = ${evaluatedState.netForceNewtons.toFixed(3)} N ⇒ a = ${evaluatedState.accelerationMps2.toFixed(3)} m/s².`;

  return {
    problemId: 'problem_g12_sliding_rod_induction',
    scenarioId,
    scenarioTitleVi: scenarioTitles[scenarioId],
    resistanceModelAssumptionVi:
      'Điện trở R là tổng điện trở thuần hiệu dụng của toàn mạch kín (R = R_điện_trở + R_thanh_MN + R_ray), giả sử phần ray tham gia vào mạch có điện trở không đáng kể so với R.',
    frictionModelAssumptionVi:
      'Khi thanh chuyển động (|v| > 0), lực ma sát trượt có độ lớn F_ms = μ·m·g·cosθ và luôn ngược chiều vận tốc tức thời v. Khi vận tốc giảm về v = 0, nếu |m·g·sinθ + F_ext| ≤ μ·m·g·cosθ thì ma sát nghỉ cân bằng với lực kéo và thanh đứng yên hoàn toàn (không bao giờ tự tăng tốc ngược chiều).',
    magneticFieldTesla,
    fieldDirection,
    signedFieldBzTesla,
    rodLengthMeters,
    rodMassKg,
    totalResistanceOhms,
    initialVelocityMps,
    inclinationAngleDeg,
    inclinationAngleRad,
    externalForceNewtons,
    frictionCoefficientMu,
    gravityMps2,
    evaluationTimeSeconds,
    simulationDurationSeconds,
    timeStepSeconds,
    electromagneticDampingFactor,
    characteristicTimeConstantTauSeconds,
    normalForceNewtons,
    gravityAlongRailsNewtons,
    maxFrictionForceMagnitudeNewtons,
    terminalVelocityMps,
    scenarioAAnalyticalVelocityAtEvalMps,
    scenarioAAnalyticalAccelerationAtEvalMps2,
    scenarioAMaxStoppingDistanceMeters,
    scenarioBAnalyticalTerminalVelocityMps,
    scenarioCAnalyticalTerminalVelocityMps,
    initialState: trajectory[0],
    evaluatedState,
    finalState: trajectory[trajectory.length - 1],
    trajectory,
    rightHandRuleExplanationVi,
    lenzLawExplanationVi,
    forceBalanceExplanationVi,
  };
}

// ----------------------------------------------------------------------------
// 10 REQUIRED THPTQG EXAM PROBLEM VARIATIONS (PART 9)
// ----------------------------------------------------------------------------

export interface SlidingRodProblemVariation {
  variationNumber: number;
  id: string;
  titleVi: string;
  categoryBadgeVi: string;
  problemStatementVi: string;
  givenParametersSummaryVi: string[];
  presetInput: SlidingRodInductionInput;
  formulaLatex: string;
  substitutionLatex: string;
  exactAnswerValue: number;
  answerUnit: string;
  formattedAnswerVi: string;
  physicalExplanationVi: string;
}

export function generateSlidingRodProblemVariations(): SlidingRodProblemVariation[] {
  // Variation 1: Induced EMF |ε| = B*l*v
  const v1Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_c_external_force',
    magneticFieldTesla: 0.8,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 2.0,
    initialVelocityMps: 5.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0.8, // balances F_B at v = 5 m/s so motion is uniform
    frictionCoefficientMu: 0,
  };
  const v1Out = calculateSlidingRodInductionProblem(v1Input);

  // Variation 2: Induced current I = B*l*v / R
  const v2Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_c_external_force',
    magneticFieldTesla: 0.6,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.4,
    rodMassKg: 0.15,
    totalResistanceOhms: 1.2,
    initialVelocityMps: 6.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0.288,
    frictionCoefficientMu: 0,
  };
  const v2Out = calculateSlidingRodInductionProblem(v2Input);

  // Variation 3: Magnetic force magnitude & direction F_B = B^2*l^2*v / R
  const v3Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_a_horizontal_frictionless',
    magneticFieldTesla: 1.0,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.5,
    rodMassKg: 0.25,
    totalResistanceOhms: 2.5,
    initialVelocityMps: 4.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0,
    frictionCoefficientMu: 0,
  };
  const v3Out = calculateSlidingRodInductionProblem(v3Input);

  // Variation 4: Instantaneous acceleration a = (m*g*sinθ + F_ext - F_B - F_ms) / m
  const v4Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_d_with_friction',
    magneticFieldTesla: 0.8,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.6,
    initialVelocityMps: 3.0,
    inclinationAngleDeg: 30,
    externalForceNewtons: 0.5,
    frictionCoefficientMu: 0.1,
    gravityMps2: 9.8,
  };
  const v4Out = calculateSlidingRodInductionProblem(v4Input);

  // Variation 5: Terminal velocity on inclined rails v_terminal = m*g*sinθ*R / (B^2*l^2)
  const v5Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_b_inclined_frictionless',
    magneticFieldTesla: 0.5,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.4,
    rodMassKg: 0.1,
    totalResistanceOhms: 1.0,
    initialVelocityMps: 0,
    inclinationAngleDeg: 30,
    externalForceNewtons: 0,
    frictionCoefficientMu: 0,
    gravityMps2: 9.8,
    simulationDurationSeconds: 8.0,
  };
  const v5Out = calculateSlidingRodInductionProblem(v5Input);

  // Variation 6: Velocity after time t on horizontal frictionless rails v(t) = v_0 * e^(-t/τ)
  const v6Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_a_horizontal_frictionless',
    magneticFieldTesla: 1.0,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.0,
    initialVelocityMps: 6.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0,
    frictionCoefficientMu: 0,
    evaluationTimeSeconds: 0.8,
    simulationDurationSeconds: 4.0,
  };
  const v6Out = calculateSlidingRodInductionProblem(v6Input);

  // Variation 7: Joule heat generated over time interval [0, t]
  const v7Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_a_horizontal_frictionless',
    magneticFieldTesla: 1.0,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.5,
    rodMassKg: 0.4,
    totalResistanceOhms: 1.0,
    initialVelocityMps: 5.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0,
    frictionCoefficientMu: 0,
    evaluationTimeSeconds: 1.6,
    simulationDurationSeconds: 5.0,
  };
  const v7Out = calculateSlidingRodInductionProblem(v7Input);

  // Variation 8: Total Joule heat when rod comes completely to rest (Energy conservation Q = 1/2 m v_0^2)
  const v8Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_a_horizontal_frictionless',
    magneticFieldTesla: 1.2,
    fieldDirection: 'out_of_screen',
    rodLengthMeters: 0.5,
    rodMassKg: 0.3,
    totalResistanceOhms: 0.9,
    initialVelocityMps: 4.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0,
    frictionCoefficientMu: 0,
    evaluationTimeSeconds: 5.0,
    simulationDurationSeconds: 5.0,
  };
  const v8Out = calculateSlidingRodInductionProblem(v8Input);
  const v8ExactTotalHeat = 0.5 * v8Out.rodMassKg * v8Out.initialVelocityMps * v8Out.initialVelocityMps;

  // Variation 9: Parameter sensitivity — Doubling B from 0.5 T to 1.0 T (F_B quadruples, v_terminal quarters)
  const v9BaseOut = calculateSlidingRodInductionProblem({
    scenarioId: 'scenario_b_inclined_frictionless',
    magneticFieldTesla: 0.5,
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.0,
    inclinationAngleDeg: 30,
    initialVelocityMps: 0,
  });
  const v9Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_b_inclined_frictionless',
    magneticFieldTesla: 1.0,
    fieldDirection: 'into_screen',
    rodLengthMeters: 0.5,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.0,
    inclinationAngleDeg: 30,
    initialVelocityMps: 0,
    simulationDurationSeconds: 5.0,
  };
  const v9Out = calculateSlidingRodInductionProblem(v9Input);

  // Variation 10: Lenz's law & right-hand rule direction analysis when B points out of screen (⊙) and rod moves right (+x)
  const v10Input: SlidingRodInductionInput = {
    scenarioId: 'scenario_c_external_force',
    magneticFieldTesla: 0.75,
    fieldDirection: 'out_of_screen',
    rodLengthMeters: 0.6,
    rodMassKg: 0.2,
    totalResistanceOhms: 1.5,
    initialVelocityMps: 4.0,
    inclinationAngleDeg: 0,
    externalForceNewtons: 0.54,
    frictionCoefficientMu: 0,
  };
  const v10Out = calculateSlidingRodInductionProblem(v10Input);

  return [
    {
      variationNumber: 1,
      id: 'var_01_induced_emf',
      titleVi: 'Dạng 1: Tính suất điện động cảm ứng trong thanh chuyển động',
      categoryBadgeVi: 'Nhận biết • Thông hiểu',
      problemStatementVi:
        'Thanh dẫn điện MN có chiều dài l = 0,50 m trượt vuông góc với hai thanh ray song song nằm ngang với vận tốc tức thời v = 5,0 m/s trong từ trường đều B = 0,80 T vuông góc với mặt phẳng khung ray. Tính độ lớn suất điện động cảm ứng xuất hiện trong thanh MN.',
      givenParametersSummaryVi: [
        'B = 0,80 T (hướng vào ⊗)',
        'l = 0,50 m',
        'v = 5,0 m/s',
        'R = 2,0 Ω',
      ],
      presetInput: v1Input,
      formulaLatex: '|\\varepsilon| = B \\cdot l \\cdot |v|',
      substitutionLatex: '|\\varepsilon| = 0{,}80 \\times 0{,}50 \\times 5{,}0 = 2{,}00\\,\\text{V}',
      exactAnswerValue: v1Out.initialState.inducedEmfMagnitudeVolts,
      answerUnit: 'V',
      formattedAnswerVi: `${v1Out.initialState.inducedEmfMagnitudeVolts.toFixed(2)} V`,
      physicalExplanationVi:
        'Khi thanh MN quét diện tích ΔS = l·v·Δt vuông góc với đường sức từ, tốc độ biến thiên từ thông qua mạch kín là |dΦ/dt| = B·l·|v|, sinh ra suất điện động cảm ứng tỉ lệ bậc nhất với B, l và |v|.',
    },
    {
      variationNumber: 2,
      id: 'var_02_induced_current',
      titleVi: 'Dạng 2: Tính cường độ dòng điện cảm ứng trong mạch kín',
      categoryBadgeVi: 'Thông hiểu',
      problemStatementVi:
        'Thanh dẫn MN dài l = 0,40 m trượt đều với vận tốc v = 6,0 m/s trên hai ray song song nối với điện trở tạo thành mạch kín có tổng điện trở hiệu dụng R = 1,2 Ω trong từ trường đều B = 0,60 T. Xác định cường độ dòng điện cảm ứng chạy trong mạch.',
      givenParametersSummaryVi: [
        'B = 0,60 T',
        'l = 0,40 m',
        'v = 6,0 m/s',
        'R = 1,2 Ω',
      ],
      presetInput: v2Input,
      formulaLatex: 'I = \\frac{|\\varepsilon|}{R} = \\frac{B \\cdot l \\cdot |v|}{R}',
      substitutionLatex: 'I = \\frac{0{,}60 \\times 0{,}40 \\times 6{,}0}{1{,}2} = 1{,}20\\,\\text{A}',
      exactAnswerValue: v2Out.initialState.inducedCurrentMagnitudeAmps,
      answerUnit: 'A',
      formattedAnswerVi: `${v2Out.initialState.inducedCurrentMagnitudeAmps.toFixed(2)} A`,
      physicalExplanationVi:
        'Thanh MN đóng vai trò như một nguồn điện chuyển động có suất điện động |ε| = B·l·|v| = 1,44 V. Áp dụng định luật Ohm cho toàn mạch kín có tổng điện trở R = 1,2 Ω ta thu được dòng cảm ứng I = 1,20 A.',
    },
    {
      variationNumber: 3,
      id: 'var_03_magnetic_braking_force',
      titleVi: 'Dạng 3: Xác định độ lớn và chiều của lực từ hãm thanh dẫn',
      categoryBadgeVi: 'Thông hiểu • Vận dụng',
      problemStatementVi:
        'Thanh dẫn MN dài l = 0,50 m trượt sang phải (+x) với vận tốc tức thời v = 4,0 m/s trên hai ray nằm ngang nối với mạch kín có tổng điện trở R = 2,5 Ω trong từ trường đều B = 1,0 T. Tính độ lớn và xác định dấu (chiều) của lực từ F_B tác dụng lên thanh.',
      givenParametersSummaryVi: [
        'B = 1,0 T',
        'l = 0,50 m',
        'R = 2,5 Ω',
        'v = +4,0 m/s (sang phải)',
      ],
      presetInput: v3Input,
      formulaLatex: 'F_B = -\\frac{B^2 l^2}{R} v,\\quad |F_B| = B I l = \\frac{B^2 l^2 |v|}{R}',
      substitutionLatex: 'F_B = -\\frac{1{,}0^2 \\times 0{,}50^2}{2{,}5} \\times 4{,}0 = -0{,}40\\,\\text{N}',
      exactAnswerValue: v3Out.initialState.signedMagneticForceNewtons,
      answerUnit: 'N',
      formattedAnswerVi: `|F_B| = ${v3Out.initialState.magneticForceMagnitudeNewtons.toFixed(2)} N (F_B = ${v3Out.initialState.signedMagneticForceNewtons.toFixed(2)} N, hướng ngược chiều vận tốc sang trái -x)`,
      physicalExplanationVi:
        'Theo định luật Lenz, lực từ Ampère F_B tác dụng lên dòng điện cảm ứng luôn cản trở chuyển động tương đối gây ra hiện tượng cảm ứng điện từ, do đó F_B luôn ngược chiều vận tốc tức thời v và có độ lớn tỉ lệ với B², l² và |v|.',
    },
    {
      variationNumber: 4,
      id: 'var_04_instantaneous_acceleration',
      titleVi: 'Dạng 4: Tính gia tốc tức thời của thanh khi có trọng lực, ngoại lực và ma sát',
      categoryBadgeVi: 'Vận dụng',
      problemStatementVi:
        'Thanh dẫn MN có khối lượng m = 0,20 kg, dài l = 0,50 m trượt xuống mặt phẳng ray nghiêng góc θ = 30° tại thời điểm có vận tốc v = 3,0 m/s. Biết B = 0,80 T (vuông góc mặt phẳng ray), tổng điện trở mạch R = 1,6 Ω, ngoại lực kéo dọc xuôi chiều ray F_ext = 0,50 N, hệ số ma sát trượt μ = 0,10 và g = 9,8 m/s². Tính gia tốc tức thời a của thanh.',
      givenParametersSummaryVi: [
        'm = 0,20 kg, l = 0,50 m, θ = 30°',
        'B = 0,80 T, R = 1,6 Ω, v = 3,0 m/s',
        'F_ext = 0,50 N, μ = 0,10, g = 9,8 m/s²',
      ],
      presetInput: v4Input,
      formulaLatex:
        'a = \\frac{m g \\sin\\theta + F_{\\text{ext}} - \\frac{B^2 l^2}{R} v - \\mu m g \\cos\\theta}{m}',
      substitutionLatex:
        'a = \\frac{0{,}980 + 0{,}500 - 0{,}300 - 0{,}1697}{0{,}20} \\approx 5{,}05\\,\\text{m/s}^2',
      exactAnswerValue: v4Out.initialState.accelerationMps2,
      answerUnit: 'm/s²',
      formattedAnswerVi: `${v4Out.initialState.accelerationMps2.toFixed(2)} m/s²`,
      physicalExplanationVi:
        'Tổng hợp bốn lực chiếu lên phương ray (+x hướng xuống dốc): thành phần trọng lực m·g·sin30° = 0,98 N, ngoại lực F_ext = 0,50 N, lực từ hãm F_B = -0,30 N và lực ma sát trượt F_ms = -μ·m·g·cos30° ≈ -0,170 N.',
    },
    {
      variationNumber: 5,
      id: 'var_05_inclined_terminal_velocity',
      titleVi: 'Dạng 5: Tìm vận tốc giới hạn (ổn định) trên mặt phẳng ray nghiêng',
      categoryBadgeVi: 'Vận dụng',
      problemStatementVi:
        'Thả nhẹ thanh dẫn MN (v_0 = 0) có khối lượng m = 0,10 kg, chiều dài l = 0,40 m trượt không ma sát trên hai thanh ray đủ dài nghiêng góc θ = 30° so với phương ngang trong từ trường đều B = 0,50 T vuông góc với mặt phẳng ray. Tổng điện trở mạch là R = 1,0 Ω, lấy g = 9,8 m/s². Tính vận tốc cực đại (vận tốc giới hạn v_terminal) mà thanh đạt được.',
      givenParametersSummaryVi: [
        'm = 0,10 kg, l = 0,40 m, θ = 30°',
        'B = 0,50 T, R = 1,0 Ω, μ = 0, F_ext = 0',
        'g = 9,8 m/s²',
      ],
      presetInput: v5Input,
      formulaLatex:
        'v_{\\text{terminal}} = \\frac{m g \\sin\\theta \\cdot R}{B^2 l^2}',
      substitutionLatex:
        'v_{\\text{terminal}} = \\frac{0{,}10 \\times 9{,}8 \\times \\sin 30^\\circ \\times 1{,}0}{0{,}50^2 \\times 0{,}40^2} = 12{,}25\\,\\text{m/s}',
      exactAnswerValue: v5Out.scenarioBAnalyticalTerminalVelocityMps,
      answerUnit: 'm/s',
      formattedAnswerVi: `${v5Out.scenarioBAnalyticalTerminalVelocityMps.toFixed(2)} m/s`,
      physicalExplanationVi:
        'Khi thanh tăng tốc xuống dốc, lực từ hãm F_B = (B²·l²/R)·v tăng dần. Khi F_B cân bằng với thành phần trọng lực m·g·sinθ thì gia tốc a = 0, thanh chuyển động thẳng đều với vận tốc giới hạn v_terminal.',
    },
    {
      variationNumber: 6,
      id: 'var_06_exponential_velocity_decay',
      titleVi: 'Dạng 6: Tính vận tốc v(t) sau thời gian t trên ray ngang không ma sát',
      categoryBadgeVi: 'Vận dụng cao',
      problemStatementVi:
        'Truyền cho thanh dẫn MN (m = 0,20 kg, l = 0,50 m) vận tốc ban đầu v_0 = 6,0 m/s trên hai ray nằm ngang không ma sát trong từ trường đều B = 1,0 T. Tổng điện trở toàn mạch là R = 1,0 Ω. Tính vận tốc tức thời của thanh tại thời điểm t = 0,80 s.',
      givenParametersSummaryVi: [
        'm = 0,20 kg, l = 0,50 m, R = 1,0 Ω',
        'B = 1,0 T, v_0 = 6,0 m/s, t = 0,80 s',
        'θ = 0°, F_ext = 0, μ = 0',
      ],
      presetInput: v6Input,
      formulaLatex:
        'v(t) = v_0 e^{-t/\\tau},\\quad \\tau = \\frac{m R}{B^2 l^2}',
      substitutionLatex:
        '\\tau = \\frac{0{,}20 \\times 1{,}0}{1{,}0^2 \\times 0{,}50^2} = 0{,}80\\,\\text{s} \\Rightarrow v(0{,}80) = 6{,}0 \\times e^{-1} \\approx 2{,}21\\,\\text{m/s}',
      exactAnswerValue: v6Out.evaluatedState.velocityMps,
      answerUnit: 'm/s',
      formattedAnswerVi: `${v6Out.evaluatedState.velocityMps.toFixed(2)} m/s`,
      physicalExplanationVi:
        'Do lực cản từ tỉ lệ bậc nhất với vận tốc (m·dv/dt = -(B²l²/R)·v), vận tốc của thanh giảm theo quy luật hàm mũ với hằng số thời gian đặc trưng τ = mR/(B²l²) = 0,80 s. Sau đúng 1 hằng số thời gian τ, vận tốc giảm còn v_0/e.',
    },
    {
      variationNumber: 7,
      id: 'var_07_joule_heat_interval',
      titleVi: 'Dạng 7: Tính nhiệt lượng Joule tỏa ra trên điện trở trong khoảng thời gian [0, t]',
      categoryBadgeVi: 'Vận dụng cao',
      problemStatementVi:
        'Thanh dẫn MN có khối lượng m = 0,40 kg, dài l = 0,50 m được cấp vận tốc đầu v_0 = 5,0 m/s trên hai ray ngang không ma sát (B = 1,0 T, R = 1,0 Ω). Tính nhiệt lượng Joule Q tỏa ra trên toàn mạch trong khoảng thời gian từ t = 0 đến t = 1,60 s.',
      givenParametersSummaryVi: [
        'm = 0,40 kg, l = 0,50 m, B = 1,0 T, R = 1,0 Ω',
        'v_0 = 5,0 m/s, khoảng thời gian Δt = 1,60 s',
      ],
      presetInput: v7Input,
      formulaLatex:
        'Q(t) = \\int_0^t I^2 R\\,dt = \\frac{1}{2}m v_0^2 - \\frac{1}{2}m v(t)^2 = \\frac{1}{2}m v_0^2 \\left(1 - e^{-2t/\\tau}\\right)',
      substitutionLatex:
        '\\tau = 1{,}60\\,\\text{s},\\; E_{k0} = 5{,}00\\,\\text{J} \\Rightarrow Q(1{,}60) = 5{,}00 \\times (1 - e^{-2}) \\approx 4{,}32\\,\\text{J}',
      exactAnswerValue: v7Out.evaluatedState.accumulatedJouleHeatJoules,
      answerUnit: 'J',
      formattedAnswerVi: `${v7Out.evaluatedState.accumulatedJouleHeatJoules.toFixed(2)} J`,
      physicalExplanationVi:
        'Trên ray ngang không ma sát và không có ngoại lực, toàn bộ độ giảm động năng của thanh trong khoảng thời gian [0, t] chuyển hóa hoàn toàn thành nhiệt lượng Joule tỏa ra trên điện trở mạch kín: Q(t) = E_k0 - E_k(t).',
    },
    {
      variationNumber: 8,
      id: 'var_08_energy_conservation_total_heat',
      titleVi: 'Dạng 8: Bảo toàn năng lượng — Tổng nhiệt lượng tỏa ra đến khi thanh dừng hẳn',
      categoryBadgeVi: 'Vận dụng • Bảo toàn năng lượng',
      problemStatementVi:
        'Thanh dẫn MN có khối lượng m = 0,30 kg, chiều dài l = 0,50 m trượt trên hai ray ngang rất dài không ma sát với vận tốc ban đầu v_0 = 4,0 m/s trong từ trường đều B = 1,2 T, điện trở mạch R = 0,90 Ω. Tính tổng nhiệt lượng Joule Q_max tỏa ra trên mạch từ lúc bắt đầu trượt đến khi thanh dừng lại.',
      givenParametersSummaryVi: [
        'm = 0,30 kg, v_0 = 4,0 m/s',
        'B = 1,2 T, l = 0,50 m, R = 0,90 Ω',
        'θ = 0°, F_ext = 0, μ = 0',
      ],
      presetInput: v8Input,
      formulaLatex:
        'Q_{\\max} = |\\Delta W_{\\text{cơ}}| = \\frac{1}{2} m v_0^2 - 0 = \\frac{1}{2} m v_0^2',
      substitutionLatex:
        'Q_{\\max} = \\frac{1}{2} \\times 0{,}30 \\times 4{,}0^2 = 2{,}40\\,\\text{J}',
      exactAnswerValue: v8ExactTotalHeat,
      answerUnit: 'J',
      formattedAnswerVi: `${v8ExactTotalHeat.toFixed(2)} J (Tại t = 5,0 s đã tỏa ${v8Out.finalState.accumulatedJouleHeatJoules.toFixed(2)} J)`,
      physicalExplanationVi:
        'Theo định luật bảo toàn và chuyển hóa năng lượng, tổng nhiệt lượng tỏa ra đến khi thanh dừng hẳn trên ray ngang không ma sát chỉ phụ thuộc vào động năng ban đầu E_k0 = 1/2·m·v_0² = 2,40 J, không phụ thuộc vào giá trị cụ thể của B hay R (miễn là B > 0 và ray đủ dài).',
    },
    {
      variationNumber: 9,
      id: 'var_09_parameter_sensitivity',
      titleVi: 'Dạng 9: Dự đoán sự thay đổi vận tốc giới hạn khi tăng gấp đôi cảm ứng từ B',
      categoryBadgeVi: 'Tư duy định lượng • Đề chuẩn THPTQG',
      problemStatementVi:
        'Một thanh dẫn có m = 0,20 kg, l = 0,50 m trượt không ma sát trên ray nghiêng θ = 30° nối với điện trở R = 1,0 Ω (g = 9,8 m/s²). Khi B_1 = 0,50 T thì vận tốc giới hạn là v_gh1 = 15,68 m/s. Nếu giữ nguyên các thông số khác nhưng tăng cảm ứng từ lên gấp đôi (B_2 = 1,00 T) thì vận tốc giới hạn mới v_gh2 bằng bao nhiêu?',
      givenParametersSummaryVi: [
        'B_1 = 0,50 T → B_2 = 1,00 T (tăng 2 lần)',
        'm = 0,20 kg, l = 0,50 m, R = 1,0 Ω, θ = 30°',
      ],
      presetInput: v9Input,
      formulaLatex:
        'v_{\\text{terminal}} = \\frac{m g \\sin\\theta \\cdot R}{B^2 l^2} \\propto \\frac{1}{B^2} \\Rightarrow v_{\\text{gh2}} = \\frac{v_{\\text{gh1}}}{4}',
      substitutionLatex:
        'v_{\\text{gh2}} = \\frac{15{,}68}{2^2} = 3{,}92\\,\\text{m/s}',
      exactAnswerValue: v9Out.scenarioBAnalyticalTerminalVelocityMps,
      answerUnit: 'm/s',
      formattedAnswerVi: `${v9Out.scenarioBAnalyticalTerminalVelocityMps.toFixed(2)} m/s (giảm 4 lần so với ${v9BaseOut.scenarioBAnalyticalTerminalVelocityMps.toFixed(2)} m/s)`,
      physicalExplanationVi:
        'Khi B tăng gấp 2 lần thì suất điện động cảm ứng |ε| = B·l·v tăng 2 lần (ở cùng vận tốc), làm dòng cảm ứng I tăng 2 lần, dẫn đến lực từ hãm F_B = B·I·l = (B²·l²/R)·v tăng gấp 4 lần. Do đó vận tốc giới hạn v_terminal tỉ lệ nghịch với B² và giảm đi 4 lần.',
    },
    {
      variationNumber: 10,
      id: 'var_10_lenz_right_hand_rule_direction',
      titleVi: 'Dạng 10: Xác định chiều dòng điện cảm ứng và cực của nguồn điện tương đương',
      categoryBadgeVi: 'Định luật Lenz & Quy tắc bàn tay phải',
      problemStatementVi:
        'Thanh dẫn MN dài l = 0,60 m trượt sang phải (+x) với vận tốc v = 4,0 m/s trên hai ray ngang nối với điện trở R = 1,5 Ω ở đầu bên trái. Từ trường đều B = 0,75 T hướng thẳng góc từ trong ra ngoài mặt phẳng hình vẽ (⊙). Xác định chiều dòng điện cảm ứng qua thanh MN, đầu nào có điện thế cao hơn và cường độ dòng điện có dấu.',
      givenParametersSummaryVi: [
        'B = 0,75 T (hướng ra ngoài ⊙)',
        'v = +4,0 m/s (sang phải +x)',
        'l = 0,60 m, R = 1,5 Ω',
      ],
      presetInput: v10Input,
      formulaLatex:
        'I = \\frac{B l v}{R},\\quad \\vec{E}_{\\text{cảm ứng}} \\uparrow\\uparrow (\\vec{v} \\times \\vec{B})',
      substitutionLatex:
        'I = \\frac{0{,}75 \\times 0{,}60 \\times 4{,}0}{1{,}5} = 1{,}20\\,\\text{A}\\;(\\text{chiều } M \\to N,\\; V_N > V_M)',
      exactAnswerValue: v10Out.initialState.inducedCurrentMagnitudeAmps,
      answerUnit: 'A',
      formattedAnswerVi: `I = ${v10Out.initialState.inducedCurrentMagnitudeAmps.toFixed(2)} A, chạy từ M → N (cùng chiều kim đồng hồ), điện thế V_N > V_M`,
      physicalExplanationVi:
        'Áp dụng quy tắc bàn tay phải với B hướng ra ngoài (⊙) hứng vào lòng bàn tay và ngón cái chỉ sang phải (+x): bốn ngón tay hướng từ M (ray trên) xuống N (ray dưới). Do đó dòng cảm ứng trong thanh chạy từ M → N, đầu N đóng vai trò cực dương của nguồn (V_N > V_M), còn lực từ F_B vẫn hướng sang trái (-x) ngược chiều vận tốc.',
    },
  ];
}

// ----------------------------------------------------------------------------
// THPTQG EXAM PRACTICE MODES A, B, C (PART 10)
// ----------------------------------------------------------------------------

export interface SlidingRodMCQQuestion {
  id: string;
  questionNumber: number;
  promptVi: string;
  options: { id: 'A' | 'B' | 'C' | 'D'; textVi: string }[];
  correctOptionId: 'A' | 'B' | 'C' | 'D';
  explanationVi: string;
  linkedPresetInput: SlidingRodInductionInput;
}

export interface SlidingRodTrueFalseStatement {
  statementId: 'a' | 'b' | 'c' | 'd';
  textVi: string;
  isTrue: boolean;
  explanationVi: string;
}

export interface SlidingRodTrueFalseQuestion {
  id: string;
  questionNumber: number;
  stemVi: string;
  statements: [
    SlidingRodTrueFalseStatement,
    SlidingRodTrueFalseStatement,
    SlidingRodTrueFalseStatement,
    SlidingRodTrueFalseStatement,
  ];
  linkedPresetInput: SlidingRodInductionInput;
}

export interface SlidingRodShortAnswerQuestion {
  id: string;
  questionNumber: number;
  promptVi: string;
  expectedValue: number;
  tolerance: number;
  unit: string;
  formulaHintLatex: string;
  explanationVi: string;
  linkedPresetInput: SlidingRodInductionInput;
}

/**
 * Validates a student's short numerical answer string (supports comma or dot decimals
 * and scientific notation such as 1.25e-2 or 1,25*10^-2).
 */
export function validateSlidingRodShortAnswer(
  rawUserAnswer: string,
  expectedValue: number,
  tolerance: number
): {
  isValidNumber: boolean;
  parsedValue: number | null;
  isCorrect: boolean;
  absoluteError: number | null;
} {
  const trimmed = rawUserAnswer.trim();
  if (!trimmed) {
    return { isValidNumber: false, parsedValue: null, isCorrect: false, absoluteError: null };
  }
  // Normalize Vietnamese comma decimal and *10^ scientific notation
  const normalized = trimmed
    .replace(/,/g, '.')
    .replace(/\s+/g, '')
    .replace(/[×xX\*]10\^?\(?([+-]?\d+)\)?/g, 'e$1');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { isValidNumber: false, parsedValue: null, isCorrect: false, absoluteError: null };
  }
  const absErr = Math.abs(parsed - expectedValue);
  return {
    isValidNumber: true,
    parsedValue: parsed,
    isCorrect: absErr <= tolerance,
    absoluteError: absErr,
  };
}

export function generateSlidingRodPracticeQuestions(): {
  modeA: SlidingRodMCQQuestion[];
  modeB: SlidingRodTrueFalseQuestion[];
  modeC: SlidingRodShortAnswerQuestion[];
} {
  const modeA: SlidingRodMCQQuestion[] = [
    {
      id: 'mcq_01',
      questionNumber: 1,
      promptVi:
        'Một thanh dẫn điện MN có chiều dài $l = 0{,}50\\,\\text{m}$ trượt vuông góc với hai thanh ray song song với vận tốc $v = 4{,}0\\,\\text{m/s}$ trong từ trường đều $B = 0{,}60\\,\\text{T}$ vuông góc với mặt phẳng chứa hai ray. Độ lớn suất điện động cảm ứng xuất hiện trong thanh là:',
      options: [
        { id: 'A', textVi: '$1{,}20\\,\\text{V}$' },
        { id: 'B', textVi: '$0{,}75\\,\\text{V}$' },
        { id: 'C', textVi: '$2{,}40\\,\\text{V}$' },
        { id: 'D', textVi: '$0{,}48\\,\\text{V}$' },
      ],
      correctOptionId: 'A',
      explanationVi:
        'Áp dụng công thức suất điện động cảm ứng trong đoạn dây dẫn chuyển động vuông góc với đường sức từ: $|\\varepsilon| = B \\cdot l \\cdot |v| = 0{,}60 \\times 0{,}50 \\times 4{,}0 = 1{,}20\\,\\text{V}$.',
      linkedPresetInput: {
        scenarioId: 'scenario_c_external_force',
        magneticFieldTesla: 0.6,
        rodLengthMeters: 0.5,
        initialVelocityMps: 4.0,
        totalResistanceOhms: 1.5,
        externalForceNewtons: 0.24,
      },
    },
    {
      id: 'mcq_02',
      questionNumber: 2,
      promptVi:
        'Khi tăng gấp đôi độ lớn cảm ứng từ $B$ (từ $B$ lên $2B$) trong khi giữ nguyên chiều dài thanh $l$, điện trở toàn mạch $R$ và vận tốc tức thời $v$, độ lớn lực từ $F_B$ tác dụng lên thanh dẫn sẽ thay đổi như thế nào?',
      options: [
        { id: 'A', textVi: 'Tăng gấp $4$ lần vì $|F_B| = \\frac{B^2 l^2 |v|}{R} \\propto B^2$' },
        { id: 'B', textVi: 'Tăng gấp $2$ lần vì $|F_B| = B I l \\propto B$' },
        { id: 'C', textVi: 'Giảm đi $2$ lần vì dòng điện cảm ứng giảm' },
        { id: 'D', textVi: 'Không đổi vì điện trở $R$ không đổi' },
      ],
      correctOptionId: 'A',
      explanationVi:
        'Khi $B$ tăng gấp $2$ lần, suất điện động $|\\varepsilon| = B l |v|$ tăng $2$ lần nên dòng điện cảm ứng $I = |\\varepsilon|/R$ cũng tăng $2$ lần. Lực từ $|F_B| = B I l = \\frac{B^2 l^2 |v|}{R}$ phụ thuộc bậc hai vào $B$ nên tăng gấp $4$ lần.',
      linkedPresetInput: {
        scenarioId: 'scenario_a_horizontal_frictionless',
        magneticFieldTesla: 1.0,
        rodLengthMeters: 0.5,
        initialVelocityMps: 4.0,
        totalResistanceOhms: 2.0,
      },
    },
    {
      id: 'mcq_03',
      questionNumber: 3,
      promptVi:
        'Thanh dẫn $MN$ có khối lượng $m = 0{,}20\\,\\text{kg}$, dài $l = 0{,}50\\,\\text{m}$ trượt không ma sát trên hai ray nghiêng góc $\\theta = 30^\\circ$ so với phương ngang trong từ trường đều $B = 1{,}0\\,\\text{T}$ vuông góc với mặt phẳng ray. Tổng điện trở mạch kín là $R = 1{,}0\\,\\Omega$, lấy $g = 9{,}8\\,\\text{m/s}^2$. Vận tốc giới hạn $v_{\\text{terminal}}$ của thanh khi chuyển động ổn định là:',
      options: [
        { id: 'A', textVi: '$3{,}92\\,\\text{m/s}$' },
        { id: 'B', textVi: '$1{,}96\\,\\text{m/s}$' },
        { id: 'C', textVi: '$7{,}84\\,\\text{m/s}$' },
        { id: 'D', textVi: '$6{,}79\\,\\text{m/s}$' },
      ],
      correctOptionId: 'A',
      explanationVi:
        'Khi thanh đạt vận tốc ổn định ($a = 0$), lực từ hãm cân bằng với thành phần trọng lực dọc theo ray: $\\frac{B^2 l^2}{R} v_{\\text{terminal}} = m g \\sin\\theta \\Rightarrow v_{\\text{terminal}} = \\frac{0{,}20 \\times 9{,}8 \\times \\sin 30^\\circ \\times 1{,}0}{1{,}0^2 \\times 0{,}50^2} = 3{,}92\\,\\text{m/s}$.',
      linkedPresetInput: {
        scenarioId: 'scenario_b_inclined_frictionless',
        magneticFieldTesla: 1.0,
        rodLengthMeters: 0.5,
        rodMassKg: 0.2,
        totalResistanceOhms: 1.0,
        inclinationAngleDeg: 30,
        initialVelocityMps: 0,
      },
    },
    {
      id: 'mcq_04',
      questionNumber: 4,
      promptVi:
        'Truyền cho thanh dẫn khối lượng $m = 0{,}40\\,\\text{kg}$ vận tốc đầu $v_0 = 5{,}0\\,\\text{m/s}$ trên hai ray nằm ngang đủ dài, không ma sát và không có ngoại lực kéo ($F_{\\text{ext}} = 0$). Tổng nhiệt lượng Joule tỏa ra trên điện trở toàn mạch từ lúc thanh bắt đầu chuyển động đến khi dừng hẳn là:',
      options: [
        { id: 'A', textVi: '$5{,}00\\,\\text{J}$' },
        { id: 'B', textVi: '$10{,}0\\,\\text{J}$' },
        { id: 'C', textVi: '$2{,}50\\,\\text{J}$' },
        { id: 'D', textVi: 'Phụ thuộc vào giá trị của $B$ và $R$' },
      ],
      correctOptionId: 'A',
      explanationVi:
        'Theo định luật bảo toàn năng lượng, trên ray ngang không ma sát và không có ngoại lực, toàn bộ động năng ban đầu chuyển hóa thành nhiệt lượng Joule trên mạch kín: $Q_{\\text{toàn phần}} = \\frac{1}{2} m v_0^2 = 0{,}5 \\times 0{,}40 \\times 5{,}0^2 = 5{,}00\\,\\text{J}$.',
      linkedPresetInput: {
        scenarioId: 'scenario_a_horizontal_frictionless',
        rodMassKg: 0.4,
        initialVelocityMps: 5.0,
        magneticFieldTesla: 1.0,
        rodLengthMeters: 0.5,
        totalResistanceOhms: 1.0,
      },
    },
  ];

  const modeB: SlidingRodTrueFalseQuestion[] = [
    {
      id: 'tf_01',
      questionNumber: 1,
      stemVi:
        'Cho thanh dẫn $MN$ có khối lượng $m = 0{,}20\\,\\text{kg}$, chiều dài $l = 0{,}50\\,\\text{m}$ trượt trên hai ray song song nằm ngang không ma sát ($\\theta = 0^\\circ, \\mu = 0$) trong từ trường đều $B = 1{,}0\\,\\text{T}$ hướng vuông góc vào mặt phẳng hình vẽ ($\\otimes$). Mạch kín được nối qua điện trở ở đầu trái với tổng điện trở hiệu dụng $R = 1{,}0\\,\\Omega$. Tại thời điểm $t = 0$, thanh được truyền vận tốc đầu $v_0 = 4{,}0\\,\\text{m/s}$ sang phải ($+x$) và không có ngoại lực ($F_{\\text{ext}} = 0$). Xét tính Đúng/Sai của các nhận định sau:',
      statements: [
        {
          statementId: 'a',
          textVi:
            'Tại thời điểm $t = 0$, suất điện động cảm ứng trong thanh có độ lớn $|\\varepsilon_0| = 2{,}0\\,\\text{V}$ và dòng điện cảm ứng chạy qua thanh theo chiều từ $N$ đến $M$ (ngược chiều kim đồng hồ).',
          isTrue: true,
          explanationVi:
            'ĐÚNG: $|\\varepsilon_0| = B l v_0 = 1{,}0 \\times 0{,}50 \\times 4{,}0 = 2{,}0\\,\\text{V}$. Theo quy tắc bàn tay phải với $\\vec{B}$ hướng vào ($\\otimes$) và $\\vec{v}$ sang phải ($+x$), dòng điện cảm ứng hướng từ $N \\to M$ (ngược chiều kim đồng hồ).',
        },
        {
          statementId: 'b',
          textVi:
            'Tại thời điểm $t = 0$, lực từ tác dụng lên thanh có độ lớn $|F_{B0}| = 1{,}0\\,\\text{N}$ hướng sang trái (ngược chiều vận tốc) và gia tốc ban đầu của thanh là $a_0 = -5{,}0\\,\\text{m/s}^2$.',
          isTrue: true,
          explanationVi:
            'ĐÚNG: $I_0 = |\\varepsilon_0|/R = 2{,}0\\,\\text{A} \\Rightarrow F_{B0} = -B I_0 l = -1{,}0 \\times 2{,}0 \\times 0{,}50 = -1{,}0\\,\\text{N}$. Gia tốc $a_0 = F_{B0}/m = -1{,}0 / 0{,}20 = -5{,}0\\,\\text{m/s}^2$.',
        },
        {
          statementId: 'c',
          textVi:
            'Thanh chuyển động chậm dần đều với gia tốc không đổi $a = -5{,}0\\,\\text{m/s}^2$ và dừng lại hoàn toàn tại thời điểm $t = 0{,}80\\,\\text{s}$.',
          isTrue: false,
          explanationVi:
            'SAI: Khi vận tốc $v(t)$ giảm thì độ lớn lực từ $|F_B| = \\frac{B^2 l^2}{R} v(t)$ cũng giảm theo, nên độ lớn gia tốc $|a(t)|$ giảm dần về $0$. Chuyển động là chậm dần theo hàm mũ $v(t) = v_0 e^{-t/\\tau}$ ($\\tau = 0{,}80\\,\\text{s}$), không phải chuyển động chậm dần đều!',
        },
        {
          statementId: 'd',
          textVi:
            'Tổng nhiệt lượng Joule tỏa ra trên điện trở $R$ trong suốt quá trình từ $t = 0$ đến khi thanh dừng lại bằng đúng động năng ban đầu của thanh là $Q = 1{,}60\\,\\text{J}$.',
          isTrue: true,
          explanationVi:
            'ĐÚNG: Do không có ma sát và không có ngoại lực, toàn bộ động năng ban đầu $E_{k0} = \\frac{1}{2} m v_0^2 = 0{,}5 \\times 0{,}20 \\times 4{,}0^2 = 1{,}60\\,\\text{J}$ chuyển hóa thành nhiệt lượng Joule trên mạch.',
        },
      ],
      linkedPresetInput: {
        scenarioId: 'scenario_a_horizontal_frictionless',
        magneticFieldTesla: 1.0,
        fieldDirection: 'into_screen',
        rodLengthMeters: 0.5,
        rodMassKg: 0.2,
        totalResistanceOhms: 1.0,
        initialVelocityMps: 4.0,
        inclinationAngleDeg: 0,
        externalForceNewtons: 0,
        frictionCoefficientMu: 0,
      },
    },
    {
      id: 'tf_02',
      questionNumber: 2,
      stemVi:
        'Đặt hai thanh ray dẫn điện song song nghiêng góc $\\theta = 30^\\circ$ so với mặt phẳng ngang trong từ trường đều $B = 0{,}80\\,\\text{T}$ vuông góc với mặt phẳng chứa hai ray. Thanh dẫn $MN$ có khối lượng $m = 0{,}20\\,\\text{kg}$, dài $l = 0{,}50\\,\\text{m}$ trượt xuống từ trạng thái nghỉ ($v_0 = 0$) với hệ số ma sát trượt $\\mu = 0{,}10$, tổng điện trở mạch $R = 0{,}80\\,\\Omega$ và $g = 9{,}8\\,\\text{m/s}^2$. Xét tính Đúng/Sai của các nhận định sau:',
      statements: [
        {
          statementId: 'a',
          textVi:
            'Thành phần trọng lực kéo thanh trượt xuống dọc theo ray có độ lớn $F_{g\\parallel} = m g \\sin 30^\\circ = 0{,}98\\,\\text{N}$, lớn hơn lực ma sát trượt cực đại $F_{\\text{ms}} = \\mu m g \\cos 30^\\circ \\approx 0{,}17\\,\\text{N}$ nên thanh bắt đầu trượt xuống dốc.',
          isTrue: true,
          explanationVi:
            'ĐÚNG: $m g \\sin 30^\\circ = 0{,}20 \\times 9{,}8 \\times 0{,}5 = 0{,}98\\,\\text{N}$, trong khi $F_{\\text{ms}} = 0{,}10 \\times 0{,}20 \\times 9{,}8 \\times \\cos 30^\\circ \\approx 0{,}1697\\,\\text{N} < 0{,}98\\,\\text{N}$, nên hợp lực ban đầu hướng xuống dốc.',
        },
        {
          statementId: 'b',
          textVi:
            'Tại thời điểm ban đầu $t = 0$ (khi $v_0 = 0$), lực từ tác dụng lên thanh có độ lớn cực đại để giữ thanh lại.',
          isTrue: false,
          explanationVi:
            'SAI: Tại $t = 0$, vận tốc $v_0 = 0$ nên suất điện động cảm ứng $\\varepsilon = 0$, dòng điện cảm ứng $I = 0$ và lực từ $F_B = 0\\,\\text{N}$.',
        },
        {
          statementId: 'c',
          textVi:
            'Khi thanh đạt trạng thái chuyển động thẳng đều (ổn định), vận tốc giới hạn của thanh thỏa mãn $\\frac{B^2 l^2}{R} v_{\\text{terminal}} = m g \\sin 30^\\circ - \\mu m g \\cos 30^\\circ$, suy ra $v_{\\text{terminal}} \\approx 4{,}05\\,\\text{m/s}$.',
          isTrue: true,
          explanationVi:
            'ĐÚNG: Hệ số cản từ $\\frac{B^2 l^2}{R} = \\frac{0{,}80^2 \\times 0{,}50^2}{0{,}80} = 0{,}20\\,\\text{N}\\cdot\\text{s/m}$. Khi $a = 0$, $v_{\\text{terminal}} = \\frac{0{,}98 - 0{,}16974}{0{,}20} \\approx 4{,}051\\,\\text{m/s}$.',
        },
        {
          statementId: 'd',
          textVi:
            'Trong giai đoạn thanh đã đạt vận tốc giới hạn $v_{\\text{terminal}}$, độ giảm thế năng hấp dẫn của thanh hoàn toàn chuyển hóa thành động năng của thanh.',
          isTrue: false,
          explanationVi:
            'SAI: Khi đã đạt vận tốc giới hạn $v_{\\text{terminal}}$, động năng của thanh không đổi ($\\Delta E_k = 0$). Toàn bộ độ giảm thế năng hấp dẫn được chuyển hóa thành nhiệt lượng Joule trên điện trở $R$ và nhiệt do ma sát trượt.',
        },
      ],
      linkedPresetInput: {
        scenarioId: 'scenario_d_with_friction',
        magneticFieldTesla: 0.8,
        rodLengthMeters: 0.5,
        rodMassKg: 0.2,
        totalResistanceOhms: 0.8,
        inclinationAngleDeg: 30,
        frictionCoefficientMu: 0.1,
        initialVelocityMps: 0,
      },
    },
  ];

  const modeC: SlidingRodShortAnswerQuestion[] = [
    {
      id: 'sa_01',
      questionNumber: 1,
      promptVi:
        'Thanh dẫn $MN$ có chiều dài $l = 0{,}50\\,\\text{m}$ trượt trên hai ray ngang không ma sát dưới tác dụng của lực kéo không đổi $F_{\\text{ext}} = 1{,}20\\,\\text{N}$ trong từ trường đều $B = 0{,}80\\,\\text{T}$ vuông góc với mặt phẳng ray. Điện trở toàn mạch là $R = 0{,}80\\,\\Omega$. Tính vận tốc giới hạn $v_{\\text{terminal}}$ của thanh (đơn vị $\\text{m/s}$).',
      expectedValue: 6.0,
      tolerance: 0.05,
      unit: 'm/s',
      formulaHintLatex: 'v_{\\text{terminal}} = \\frac{F_{\\text{ext}} R}{B^2 l^2}',
      explanationVi:
        'Khi thanh đạt vận tốc ổn định ($a = 0$), lực từ cân bằng với lực kéo: $\\frac{B^2 l^2}{R} v_{\\text{terminal}} = F_{\\text{ext}} \\Rightarrow v_{\\text{terminal}} = \\frac{1{,}20 \\times 0{,}80}{0{,}80^2 \\times 0{,}50^2} = \\frac{0{,}96}{0{,}16} = 6{,}00\\,\\text{m/s}$.',
      linkedPresetInput: {
        scenarioId: 'scenario_c_external_force',
        magneticFieldTesla: 0.8,
        rodLengthMeters: 0.5,
        rodMassKg: 0.2,
        totalResistanceOhms: 0.8,
        externalForceNewtons: 1.2,
        initialVelocityMps: 0,
      },
    },
    {
      id: 'sa_02',
      questionNumber: 2,
      promptVi:
        'Trong bài toán Câu 1 ở trên ($B = 0{,}80\\,\\text{T}, l = 0{,}50\\,\\text{m}, R = 0{,}80\\,\\Omega$), khi thanh đang chuyển động đều với vận tốc giới hạn $v_{\\text{terminal}} = 6{,}0\\,\\text{m/s}$, công suất tỏa nhiệt Joule $P_{\\text{Joule}}$ trên toàn mạch bằng bao nhiêu $\\text{W}$?',
      expectedValue: 7.2,
      tolerance: 0.05,
      unit: 'W',
      formulaHintLatex: 'P_{\\text{Joule}} = I^2 R = |F_B| \\cdot v_{\\text{terminal}} = F_{\\text{ext}} \\cdot v_{\\text{terminal}}',
      explanationVi:
        'Ở chế độ chuyển động đều không ma sát trên ray ngang, công suất tỏa nhiệt Joule đúng bằng công suất cơ học của ngoại lực kéo: $P_{\\text{Joule}} = F_{\\text{ext}} \\cdot v_{\\text{terminal}} = 1{,}20 \\times 6{,}0 = 7{,}20\\,\\text{W}$ (hoặc $|\\varepsilon| = 2{,}40\\,\\text{V}, I = 3{,}0\\,\\text{A} \\Rightarrow P = I^2 R = 7{,}20\\,\\text{W}$).',
      linkedPresetInput: {
        scenarioId: 'scenario_c_external_force',
        magneticFieldTesla: 0.8,
        rodLengthMeters: 0.5,
        rodMassKg: 0.2,
        totalResistanceOhms: 0.8,
        externalForceNewtons: 1.2,
        initialVelocityMps: 6.0,
      },
    },
    {
      id: 'sa_03',
      questionNumber: 3,
      promptVi:
        'Thanh dẫn $MN$ có khối lượng $m = 0{,}25\\,\\text{kg}$, dài $l = 0{,}50\\,\\text{m}$ trượt trên ray ngang không ma sát với vận tốc ban đầu $v_0 = 8{,}0\\,\\text{m/s}$ ($F_{\\text{ext}} = 0$). Tính tổng nhiệt lượng Joule $Q$ tỏa ra trên mạch từ lúc bắt đầu trượt đến khi vận tốc của thanh giảm còn $v = 4{,}0\\,\\text{m/s}$ (đơn vị $\\text{J}$).',
      expectedValue: 6.0,
      tolerance: 0.05,
      unit: 'J',
      formulaHintLatex: 'Q = \\frac{1}{2}m v_0^2 - \\frac{1}{2}m v^2',
      explanationVi:
        'Áp dụng định luật bảo toàn năng lượng trên ray ngang không ma sát: $Q = E_{k0} - E_k = \\frac{1}{2} \\times 0{,}25 \\times (8{,}0^2 - 4{,}0^2) = 0{,}125 \\times (64 - 16) = 6{,}00\\,\\text{J}$.',
      linkedPresetInput: {
        scenarioId: 'scenario_a_horizontal_frictionless',
        rodMassKg: 0.25,
        rodLengthMeters: 0.5,
        initialVelocityMps: 8.0,
        magneticFieldTesla: 1.0,
        totalResistanceOhms: 1.0,
      },
    },
  ];

  return { modeA, modeB, modeC };
}

// ----------------------------------------------------------------------------
// 8-STEP GUIDED PROBLEM-SOLVING WORKFLOW & COMMON MISTAKES (PART 11)
// ----------------------------------------------------------------------------

export interface SlidingRodGuidedStep {
  stepNumber: number;
  titleVi: string;
  contentVi: string;
  formulaLatex?: string;
}

export interface SlidingRodCommonMistake {
  id: string;
  mistakeTitleVi: string;
  whyWrongVi: string;
  correctPrincipleVi: string;
}

export interface SlidingRodGuidedSolution {
  evaluatedTimeSeconds: number;
  steps: SlidingRodGuidedStep[];
  commonMistakes: SlidingRodCommonMistake[];
}

export function generateSlidingRodGuidedSolution(
  input: SlidingRodInductionInput,
  targetTimeSeconds?: number
): SlidingRodGuidedSolution {
  const out = calculateSlidingRodInductionProblem({
    ...input,
    evaluationTimeSeconds: targetTimeSeconds ?? input.evaluationTimeSeconds ?? 0,
  });
  const pt = out.evaluatedState;

  const steps: SlidingRodGuidedStep[] = [
    {
      stepNumber: 1,
      titleVi: 'Bước 1 — Nhận diện hiện tượng vật lý (Identify the physical phenomenon)',
      contentVi:
        'Thanh dẫn điện MN trượt cắt các đường sức từ của từ trường đều B làm từ thông Φ qua diện tích mạch kín biến thiên theo thời gian. Theo định luật Faraday và định luật Lenz, trong mạch xuất hiện suất điện động cảm ứng ε, dòng điện cảm ứng I và lực từ Ampère F_B đóng vai trò lực hãm điện từ.',
      formulaLatex: '\\frac{d\\Phi}{dt} = B \\cdot l \\cdot v(t)',
    },
    {
      stepNumber: 2,
      titleVi: 'Bước 2 — Liệt kê các đại lượng đã biết (List given quantities in SI units)',
      contentVi: `Đổi và kiểm tra toàn bộ thông số đầu vào theo hệ SI chuẩn tại thời điểm khảo sát t = ${pt.timeSeconds.toFixed(2)} s:`,
      formulaLatex: `B = ${out.magneticFieldTesla.toFixed(2)}\\,\\text{T},\\; l = ${out.rodLengthMeters.toFixed(2)}\\,\\text{m},\\; m = ${out.rodMassKg.toFixed(2)}\\,\\text{kg},\\; R = ${out.totalResistanceOhms.toFixed(2)}\\,\\Omega,\\; \\theta = ${out.inclinationAngleDeg.toFixed(0)}^\\circ,\\; F_{\\text{ext}} = ${out.externalForceNewtons.toFixed(2)}\\,\\text{N},\\; \\mu = ${out.frictionCoefficientMu.toFixed(2)},\\; v(t) = ${pt.velocityMps.toFixed(3)}\\,\\text{m/s}`,
    },
    {
      stepNumber: 3,
      titleVi: 'Bước 3 — Xác định các ẩn số cần tìm (Identify unknown quantities)',
      contentVi:
        'Các đại lượng mục tiêu cần xác định: (1) Suất điện động cảm ứng |ε|, (2) Cường độ dòng điện cảm ứng I và chiều dòng điện, (3) Lực từ F_B, (4) Gia tốc tức thời a(t), (5) Vận tốc giới hạn v_terminal và (6) Công suất / Nhiệt lượng Joule tỏa ra trên R.',
    },
    {
      stepNumber: 4,
      titleVi: 'Bước 4 — Lựa chọn các định luật vật lý chi phối (Select governing physical laws)',
      contentVi:
        'Kết hợp định luật cảm ứng điện từ Faraday, định luật Ohm cho mạch kín, công thức lực từ Ampère, định luật II Newton chiếu lên phương ray (+x) và định luật bảo toàn năng lượng:',
      formulaLatex:
        '|\\varepsilon| = B l |v|,\\quad I = \\frac{|\\varepsilon|}{R},\\quad F_B = -\\frac{B^2 l^2}{R} v,\\quad m a = m g \\sin\\theta + F_{\\text{ext}} + F_B + F_{\\text{ms}},\\quad P_{\\text{Joule}} = I^2 R',
    },
    {
      stepNumber: 5,
      titleVi: 'Bước 5 — Xác định chiều và dấu các đại lượng (Determine directions and signs)',
      contentVi: `${out.rightHandRuleExplanationVi} ${out.lenzLawExplanationVi}`,
      formulaLatex:
        pt.rodCurrentDirection === 'N_to_M'
          ? '\\text{Chiều } I: N \\to M\\;(\\text{ngược chiều KĐH}),\\quad F_B \\uparrow\\downarrow \\vec{v}'
          : pt.rodCurrentDirection === 'M_to_N'
            ? '\\text{Chiều } I: M \\to N\\;(\\text{cùng chiều KĐH}),\\quad F_B \\uparrow\\downarrow \\vec{v}'
            : 'I = 0\\,\\text{A},\\quad F_B = 0\\,\\text{N}',
    },
    {
      stepNumber: 6,
      titleVi: 'Bước 6 — Thay số vào hệ phương trình (Substitute numerical values)',
      contentVi:
        'Thay các giá trị SI đã chuẩn hóa vào từng biểu thức tại thời điểm đang xét:',
      formulaLatex: `|\\varepsilon| = ${out.magneticFieldTesla.toFixed(2)} \\times ${out.rodLengthMeters.toFixed(2)} \\times |${pt.velocityMps.toFixed(3)}| = ${pt.inducedEmfMagnitudeVolts.toFixed(3)}\\,\\text{V};\\quad I = \\frac{${pt.inducedEmfMagnitudeVolts.toFixed(3)}}{${out.totalResistanceOhms.toFixed(2)}} = ${pt.inducedCurrentMagnitudeAmps.toFixed(3)}\\,\\text{A};\\quad F_B = ${pt.signedMagneticForceNewtons.toFixed(3)}\\,\\text{N}`,
    },
    {
      stepNumber: 7,
      titleVi: 'Bước 7 — Tính toán kết quả cuối cùng (Compute final results)',
      contentVi: `Gia tốc tức thời a = ${pt.accelerationMps2.toFixed(3)} m/s²; Công suất tỏa nhiệt tức thời P_Joule = ${pt.jouleHeatingPowerWatts.toFixed(3)} W; Nhiệt lượng tích lũy Q_Joule(t) = ${pt.accumulatedJouleHeatJoules.toFixed(3)} J; Vận tốc giới hạn lý thuyết v_terminal = ${Number.isFinite(out.terminalVelocityMps) ? `${out.terminalVelocityMps.toFixed(3)} m/s` : '∞'}.`,
      formulaLatex: `a(t) = ${pt.accelerationMps2.toFixed(3)}\\,\\text{m/s}^2,\\quad P_{\\text{Joule}}(t) = ${pt.jouleHeatingPowerWatts.toFixed(3)}\\,\\text{W},\\quad Q_{\\text{Joule}}(t) = ${pt.accumulatedJouleHeatJoules.toFixed(3)}\\,\\text{J}`,
    },
    {
      stepNumber: 8,
      titleVi: 'Bước 8 — Kiểm tra thứ nguyên, đơn vị và tính hợp lý (Verify units & energy balance)',
      contentVi: `Kiểm tra bảo toàn năng lượng toàn phần tại t = ${pt.timeSeconds.toFixed(2)} s: Độ biến thiên cơ năng ΔW_cơ = ${pt.mechanicalEnergyChangeJoules.toFixed(4)} J, công ngoại lực W_ext = ${pt.workByExternalForceJoules.toFixed(4)} J, tổng nhiệt lượng (Q_Joule + Q_ma_sát) = ${(pt.accumulatedJouleHeatJoules + pt.accumulatedFrictionHeatJoules).toFixed(4)} J. Sai số khép kín năng lượng |ΔE_residual| = ${Math.abs(pt.energyBalanceResidualJoules).toExponential(2)} J ≈ 0.`,
      formulaLatex: '\\Delta E_k + \\Delta E_p - W_{\\text{ext}} + Q_{\\text{Joule}} + Q_{\\text{ms}} = 0',
    },
  ];

  const commonMistakes: SlidingRodCommonMistake[] = [
    {
      id: 'mistake_linear_vs_quadratic_B',
      mistakeTitleVi: 'Nhầm lẫn lực từ F_B tỉ lệ bậc nhất với B thay vì B²',
      whyWrongVi:
        'Học sinh nhìn công thức F_B = B·I·l và kết luận khi B tăng 2 lần thì F_B chỉ tăng 2 lần, quên mất rằng bản thân cường độ dòng điện cảm ứng I = B·l·|v|/R cũng phụ thuộc bậc nhất vào B.',
      correctPrincipleVi:
        'Luôn viết F_B dưới dạng tường minh theo vận tốc: |F_B| = (B²·l²/R)·|v|. Khi B hoặc l tăng k lần (với cùng v và R), lực từ hãm tăng k² lần.',
    },
    {
      id: 'mistake_constant_deceleration',
      mistakeTitleVi: 'Áp dụng công thức chuyển động biến đổi đều v = v_0 + a·t và s = v_0·t + 1/2·a·t²',
      whyWrongVi:
        'Vì lực từ F_B = -(B²l²/R)·v phụ thuộc vào vận tốc tức thời v(t), nên khi v(t) thay đổi thì hợp lực và gia tốc a(t) cũng biến thiên liên tục theo thời gian.',
      correctPrincipleVi:
        'Gia tốc chỉ là giá trị tức thời tại một vận tốc xác định. Để tìm quãng đường hoặc nhiệt lượng khi gia tốc biến thiên, phải dùng phương trình vi phân (hàm mũ e^(-t/τ)) hoặc định luật bảo toàn năng lượng.',
    },
    {
      id: 'mistake_lenz_force_direction',
      mistakeTitleVi: 'Xác định sai chiều lực từ F_B cùng chiều vận tốc v',
      whyWrongVi:
        'Áp dụng nhầm quy tắc bàn tay phải cho lực từ hoặc áp dụng quy tắc bàn tay trái cho cả hai bước dẫn đến F_B kéo thanh đi nhanh hơn (vi phạm định luật bảo toàn năng lượng).',
      correctPrincipleVi:
        'Quy tắc bàn tay PHẢI dùng để tìm chiều dòng điện cảm ứng I; Quy tắc bàn tay TRÁI dùng để tìm chiều lực từ F_B. Trong mạch thụ động không có nguồn ngoài, F_B luôn ngược chiều vận tốc tức thời v.',
    },
    {
      id: 'mistake_friction_sign_reversal',
      mistakeTitleVi: 'Giữ nguyên dấu âm cố định cho lực ma sát khi thanh đổi chiều hoặc dừng lại',
      whyWrongVi:
        'Viết cứng F_ms = -μ·m·g·cosθ bất kể dấu của v khiến thanh sau khi dừng lại bị lực ma sát tự đẩy ngược chiều hoặc tính sai khi v < 0.',
      correctPrincipleVi:
        'Khi thanh đang trượt (|v| > 0), F_ms = -sgn(v)·μ·m·g·cosθ luôn ngược chiều vận tốc. Khi v = 0 và |m·g·sinθ + F_ext| ≤ μ·m·g·cosθ, ma sát nghỉ cân bằng với lực gây chuyển động và thanh đứng yên.',
    },
  ];

  return {
    evaluatedTimeSeconds: pt.timeSeconds,
    steps,
    commonMistakes,
  };
}

// ============================================================================
// THPTQG PROBLEM LAB — SHARED 3D VECTOR & LORENTZ-FORCE ENGINE
// MODULES 02–05: CHARGED PARTICLE MOTION IN ELECTRIC AND MAGNETIC FIELDS
// ============================================================================

/**
 * Immutable 3D vector in Cartesian coordinates:
 * - x: horizontal axis (positive right)
 * - y: vertical axis (positive upward)
 * - z: perpendicular to screen (positive out of screen ⊙, negative into screen ⊗)
 */
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return {
    x: x === 0 ? 0 : x,
    y: y === 0 ? 0 : y,
    z: z === 0 ? 0 : z,
  };
}

export function vec3Add(a: Vec3, b: Vec3): Vec3 {
  return vec3(a.x + b.x, a.y + b.y, a.z + b.z);
}

export function vec3Sub(a: Vec3, b: Vec3): Vec3 {
  return vec3(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function vec3Scale(v: Vec3, scalar: number): Vec3 {
  return vec3(v.x * scalar, v.y * scalar, v.z * scalar);
}

export function vec3Dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vec3Cross(a: Vec3, b: Vec3): Vec3 {
  return vec3(
    a.y * b.z - a.z * b.y,
    a.z * b.x - a.x * b.z,
    a.x * b.y - a.y * b.x
  );
}

export function vec3Magnitude(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function vec3Normalize(v: Vec3): Vec3 {
  const mag = vec3Magnitude(v);
  if (mag < 1e-30) return vec3(0, 0, 0);
  return vec3Scale(v, 1 / mag);
}

export interface ProjectVec3Options {
  originX?: number;
  originY?: number;
  scale?: number;
  isoYawDeg?: number;
  isoPitchDeg?: number;
  depthScale?: number;
}

export interface Projected2DPoint {
  screenX: number;
  screenY: number;
  depthZ: number;
}

/**
 * Projects a 3D physical vector/position (x, y, z) onto 2D SVG canvas coordinates
 * using an isometric / oblique 3D projection so circular and helical trajectories
 * can be inspected clearly from both 2D and 3D viewpoints.
 */
export function projectVec3To2D(
  point: Vec3,
  options: ProjectVec3Options = {}
): Projected2DPoint {
  const originX = options.originX ?? 360;
  const originY = options.originY ?? 210;
  const scale = options.scale ?? 100;
  const yawRad = ((options.isoYawDeg ?? 32) * Math.PI) / 180;
  const pitchRad = ((options.isoPitchDeg ?? 22) * Math.PI) / 180;
  const depthScale = options.depthScale ?? 0.65;

  const sx = originX + scale * (point.x - depthScale * point.z * Math.cos(yawRad));
  const sy =
    originY -
    scale * (point.y - depthScale * point.z * Math.sin(pitchRad));
  const depthZ = point.z * Math.cos(pitchRad) + point.x * Math.sin(yawRad);

  return {
    screenX: sx,
    screenY: sy,
    depthZ,
  };
}

export interface LorentzForceEvaluation {
  electricForce: Vec3;
  magneticForce: Vec3;
  netForce: Vec3;
  electricForceMagnitude: number;
  magneticForceMagnitude: number;
  netForceMagnitude: number;
}

/**
 * General Lorentz Force law:
 *   F = q * (E + v × B) = F_E + F_B
 *   F_E = q * E
 *   F_B = q * (v × B)
 */
export function calculateLorentzForceVector(
  chargeCoulombs: number,
  electricField: Vec3,
  velocity: Vec3,
  magneticField: Vec3
): LorentzForceEvaluation {
  const electricForce = vec3Scale(electricField, chargeCoulombs);
  const vCrossB = vec3Cross(velocity, magneticField);
  const magneticForce = vec3Scale(vCrossB, chargeCoulombs);
  const netForce = vec3Add(electricForce, magneticForce);

  return {
    electricForce,
    magneticForce,
    netForce,
    electricForceMagnitude: vec3Magnitude(electricForce),
    magneticForceMagnitude: vec3Magnitude(magneticForce),
    netForceMagnitude: vec3Magnitude(netForce),
  };
}

export interface LorentzParticleState3D {
  timeSeconds: number;
  position: Vec3;
  velocity: Vec3;
  acceleration: Vec3;
  speedMps: number;
  kineticEnergyJoules: number;
  electricForce: Vec3;
  magneticForce: Vec3;
  netForce: Vec3;
}

/**
 * Advances a charged particle by dt in uniform or local fields E and B.
 * - For pure magnetic field (|E| = 0, |B| > 0): uses the exact analytical Rodrigues
 *   cyclotron rotation around b_hat = B/|B|, guaranteeing machine-precision conservation
 *   of speed |v| and kinetic energy K = (1/2)mv^2 as well as exact helical/circular phase.
 * - For pure electric field (|B| = 0): uses exact constant-acceleration kinematics.
 * - For combined E and B fields: uses Strang-split Boris / Exact-Magnetic-Rotation
 *   (half electric impulse -> exact magnetic rotation & displacement -> half electric impulse).
 */
export function integrateLorentzStepExactBoris(
  position: Vec3,
  velocity: Vec3,
  chargeCoulombs: number,
  massKg: number,
  electricField: Vec3,
  magneticField: Vec3,
  dt: number
): { position: Vec3; velocity: Vec3 } {
  const safeMass = Math.max(1e-35, massKg);
  const bMag = vec3Magnitude(magneticField);
  const eMag = vec3Magnitude(electricField);

  if (Math.abs(chargeCoulombs) < 1e-35 || (bMag < 1e-30 && eMag < 1e-30)) {
    return {
      position: vec3Add(position, vec3Scale(velocity, dt)),
      velocity,
    };
  }

  // Case 1: Pure Electric Field (|B| == 0) -> Exact constant acceleration
  if (bMag < 1e-30) {
    const accel = vec3Scale(electricField, chargeCoulombs / safeMass);
    const nextPos = vec3Add(
      vec3Add(position, vec3Scale(velocity, dt)),
      vec3Scale(accel, 0.5 * dt * dt)
    );
    const nextVel = vec3Add(velocity, vec3Scale(accel, dt));
    return { position: nextPos, velocity: nextVel };
  }

  // Case 2: Pure Magnetic Field (|E| == 0) -> Exact Rodrigues Cyclotron Rotation
  if (eMag < 1e-30) {
    const bHat = vec3Scale(magneticField, 1 / bMag);
    const signedOmega = -(chargeCoulombs * bMag) / safeMass; // d(v)/dt = (q/m)(v x B) = signedOmega * (bHat x v_perp)
    const phi = signedOmega * dt;

    const vParallelScalar = vec3Dot(velocity, bHat);
    const vParallel = vec3Scale(bHat, vParallelScalar);
    const vPerp = vec3Sub(velocity, vParallel);
    const bCrossVPerp = vec3Cross(bHat, vPerp);

    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);

    const nextVel = vec3Add(
      vParallel,
      vec3Add(vec3Scale(vPerp, cosPhi), vec3Scale(bCrossVPerp, sinPhi))
    );

    let dispPerp: Vec3;
    if (Math.abs(phi) < 1e-7) {
      dispPerp = vec3Add(
        vec3Scale(vPerp, dt * (1 - (phi * phi) / 6)),
        vec3Scale(bCrossVPerp, dt * (0.5 * phi - (phi * phi * phi) / 24))
      );
    } else {
      dispPerp = vec3Add(
        vec3Scale(vPerp, sinPhi / signedOmega),
        vec3Scale(bCrossVPerp, (1 - cosPhi) / signedOmega)
      );
    }

    const nextPos = vec3Add(
      position,
      vec3Add(vec3Scale(vParallel, dt), dispPerp)
    );
    return { position: nextPos, velocity: nextVel };
  }

  // Case 3: Combined E and B fields -> Classical 4th-order Runge-Kutta (RK4)
  return integrateLorentzStepRK4(
    position,
    velocity,
    chargeCoulombs,
    safeMass,
    electricField,
    magneticField,
    dt
  );
}

/**
 * Classical 4th-Order Runge-Kutta (RK4) step for Lorentz equation:
 *   dr/dt = v
 *   dv/dt = (q/m) * (E + v × B)
 */
export function integrateLorentzStepRK4(
  position: Vec3,
  velocity: Vec3,
  chargeCoulombs: number,
  massKg: number,
  electricField: Vec3,
  magneticField: Vec3,
  dt: number
): { position: Vec3; velocity: Vec3 } {
  const safeMass = Math.max(1e-35, massKg);
  const qOverM = chargeCoulombs / safeMass;
  const accelFn = (v: Vec3): Vec3 =>
    vec3Scale(vec3Add(electricField, vec3Cross(v, magneticField)), qOverM);

  const k1r = velocity;
  const k1v = accelFn(velocity);

  const v2 = vec3Add(velocity, vec3Scale(k1v, 0.5 * dt));
  const k2r = v2;
  const k2v = accelFn(v2);

  const v3 = vec3Add(velocity, vec3Scale(k2v, 0.5 * dt));
  const k3r = v3;
  const k3v = accelFn(v3);

  const v4 = vec3Add(velocity, vec3Scale(k3v, dt));
  const k4r = v4;
  const k4v = accelFn(v4);

  const nextPos = vec3Add(
    position,
    vec3Scale(
      vec3Add(
        vec3Add(k1r, vec3Scale(k2r, 2)),
        vec3Add(vec3Scale(k3r, 2), k4r)
      ),
      dt / 6
    )
  );

  const nextVel = vec3Add(
    velocity,
    vec3Scale(
      vec3Add(
        vec3Add(k1v, vec3Scale(k2v, 2)),
        vec3Add(vec3Scale(k3v, 2), k4v)
      ),
      dt / 6
    )
  );

  return { position: nextPos, velocity: nextVel };
}

export function buildLorentzParticleState3D(
  timeSeconds: number,
  position: Vec3,
  velocity: Vec3,
  chargeCoulombs: number,
  massKg: number,
  electricField: Vec3,
  magneticField: Vec3
): LorentzParticleState3D {
  const safeMass = Math.max(1e-35, massKg);
  const forces = calculateLorentzForceVector(
    chargeCoulombs,
    electricField,
    velocity,
    magneticField
  );
  const acceleration = vec3Scale(forces.netForce, 1 / safeMass);
  const speedMps = vec3Magnitude(velocity);
  const kineticEnergyJoules = 0.5 * safeMass * speedMps * speedMps;

  return {
    timeSeconds,
    position,
    velocity,
    acceleration,
    speedMps,
    kineticEnergyJoules,
    electricForce: forces.electricForce,
    magneticForce: forces.magneticForce,
    netForce: forces.netForce,
  };
}

// ============================================================================
// MODULE 1: CHARGED PARTICLE MOTION IN A UNIFORM ELECTRIC FIELD
// Canonical Problem ID: problem_g11_charged_particle_uniform_electric_field
// ============================================================================

export type ProblemElectricFieldScenarioId =
  | 'scenario_A_rest'
  | 'scenario_B_perpendicular'
  | 'scenario_C_oblique'
  | 'scenario_D_negative'
  | 'scenario_E_exit_drift';

export type UniformPlateFieldDirection = 'downward' | 'upward';

export interface ProblemElectricFieldParticleInput {
  scenarioId?: ProblemElectricFieldScenarioId;
  chargeCoulombs: number;
  massKg: number;
  plateVoltageVolts?: number;
  plateSeparationMeters?: number;
  electricFieldVpm?: number;
  fieldDirection?: UniformPlateFieldDirection;
  plateLengthMeters?: number;
  postFieldDriftLengthMeters?: number;
  initialX?: number;
  initialY?: number;
  initialVelocityX?: number;
  initialVelocityY?: number;
  evaluationTimeSeconds?: number;
  timeStepSeconds?: number;
}

export interface ProblemElectricFieldTrajectoryPoint {
  timeSeconds: number;
  xMeters: number;
  yMeters: number;
  analyticalXMeters: number;
  analyticalYMeters: number;
  vxMps: number;
  vyMps: number;
  speedMps: number;
  axMps2: number;
  ayMps2: number;
  kineticEnergyJoules: number;
  deltaKineticEnergyJoules: number;
  electricWorkJoules: number;
  insideFieldRegion: boolean;
}

export interface ProblemElectricFieldParticleOutput {
  scenarioId: ProblemElectricFieldScenarioId;
  chargeCoulombs: number;
  massKg: number;
  plateVoltageVolts: number;
  plateSeparationMeters: number;
  electricFieldVpm: number;
  fieldDirection: UniformPlateFieldDirection;
  electricFieldVector: Vec3;
  electricForceVector: Vec3;
  electricForceMagnitudeNewtons: number;
  inFieldAccelerationVector: Vec3;
  plateLengthMeters: number;
  postFieldDriftLengthMeters: number;
  timeInFieldSeconds: number;
  totalSimulationTimeSeconds: number;
  exitPositionMeters: { x: number; y: number };
  exitVelocityMps: { vx: number; vy: number; speed: number; angleDeg: number };
  verticalDisplacementAtExitMeters: number;
  initialKineticEnergyJoules: number;
  exitKineticEnergyJoules: number;
  deltaKineticEnergyAtExitJoules: number;
  electricWorkAtExitJoules: number;
  workEnergyResidualJoules: number;
  maxAnalyticalTrajectoryErrorMeters: number;
  hitPlate: boolean;
  hitPlateSide: 'top' | 'bottom' | null;
  evaluatedPoint: ProblemElectricFieldTrajectoryPoint;
  trajectory: ProblemElectricFieldTrajectoryPoint[];
}

export function calculateProblemElectricFieldParticle(
  input: ProblemElectricFieldParticleInput
): ProblemElectricFieldParticleOutput {
  const scenarioId: ProblemElectricFieldScenarioId =
    input.scenarioId ?? 'scenario_B_perpendicular';
  const chargeCoulombs = input.chargeCoulombs;
  const massKg = Math.max(1e-35, input.massKg);
  const plateSeparationMeters = Math.max(1e-4, input.plateSeparationMeters ?? 0.08);
  const plateLengthMeters = Math.max(1e-4, input.plateLengthMeters ?? 0.16);
  const postFieldDriftLengthMeters = Math.max(
    0,
    input.postFieldDriftLengthMeters ??
      (scenarioId === 'scenario_E_exit_drift' ? 0.12 : 0.06)
  );
  const fieldDirection: UniformPlateFieldDirection =
    input.fieldDirection ?? 'downward';

  const electricFieldVpm =
    input.electricFieldVpm !== undefined
      ? Math.max(0, input.electricFieldVpm)
      : Math.max(0, (input.plateVoltageVolts ?? 400) / plateSeparationMeters);
  const plateVoltageVolts = electricFieldVpm * plateSeparationMeters;

  const eySign = fieldDirection === 'downward' ? -1 : 1;
  const electricFieldVector = vec3(0, eySign * electricFieldVpm, 0);
  const electricForceVector = vec3Scale(electricFieldVector, chargeCoulombs);
  const electricForceMagnitudeNewtons = vec3Magnitude(electricForceVector);
  const inFieldAccelerationVector = vec3Scale(electricForceVector, 1 / massKg);

  const x0 = input.initialX ?? 0;
  const y0 = input.initialY ?? 0;
  const vx0 = input.initialVelocityX ?? 0;
  const vy0 = input.initialVelocityY ?? 0;
  const ayIn = inFieldAccelerationVector.y;

  const halfGap = plateSeparationMeters / 2;

  // Determine exact time inside the capacitor plates [0, L] and whether it hits a plate y = ±d/2
  let timeToReachEndOfPlates = Infinity;
  if (vx0 > 1e-12) {
    timeToReachEndOfPlates = Math.max(0, (plateLengthMeters - x0) / vx0);
  } else if (Math.abs(ayIn) > 1e-20) {
    // Released from rest or purely vertical motion inside field
    const targetY = ayIn >= 0 ? halfGap : -halfGap;
    const dyMax = Math.max(0, Math.abs(targetY - y0));
    timeToReachEndOfPlates = Math.sqrt((2 * dyMax) / Math.abs(ayIn));
  } else {
    timeToReachEndOfPlates = 1.0;
  }

  // Solve quadratic y0 + vy0*t + 0.5*ay*t^2 = ±halfGap for positive root t_hit
  let timeToHitPlate = Infinity;
  let detectedHitSide: 'top' | 'bottom' | null = null;

  const solveHitTime = (targetY: number, side: 'top' | 'bottom') => {
    const c = y0 - targetY;
    if (Math.abs(ayIn) < 1e-20) {
      if (Math.abs(vy0) > 1e-15) {
        const tLin = -c / vy0;
        if (tLin > 1e-12 && tLin < timeToHitPlate) {
          timeToHitPlate = tLin;
          detectedHitSide = side;
        }
      }
      return;
    }
    const a = 0.5 * ayIn;
    const b = vy0;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return;
    const sqrtD = Math.sqrt(disc);
    const roots = [(-b - sqrtD) / (2 * a), (-b + sqrtD) / (2 * a)];
    for (const r of roots) {
      if (r > 1e-12 && r < timeToHitPlate) {
        timeToHitPlate = r;
        detectedHitSide = side;
      }
    }
  };

  solveHitTime(halfGap, 'top');
  solveHitTime(-halfGap, 'bottom');

  const hitPlate = timeToHitPlate < timeToReachEndOfPlates;
  const hitPlateSide = hitPlate ? detectedHitSide : null;
  const timeInFieldSeconds = Math.max(
    1e-9,
    hitPlate ? timeToHitPlate : timeToReachEndOfPlates
  );

  const driftTimeSeconds =
    !hitPlate && vx0 > 1e-12 && postFieldDriftLengthMeters > 0
      ? postFieldDriftLengthMeters / vx0
      : 0;

  const totalSimulationTimeSeconds = timeInFieldSeconds + driftTimeSeconds;

  // Analytical state at any time t
  const evaluateAnalyticalAt = (t: number) => {
    const clampedT = Math.max(0, Math.min(totalSimulationTimeSeconds, t));
    if (clampedT <= timeInFieldSeconds) {
      const x = x0 + vx0 * clampedT;
      const y = y0 + vy0 * clampedT + 0.5 * ayIn * clampedT * clampedT;
      const vx = vx0;
      const vy = vy0 + ayIn * clampedT;
      return {
        x,
        y,
        vx,
        vy,
        ax: 0,
        ay: ayIn,
        insideField: true,
        dyInField: y - y0,
      };
    } else {
      const xExit = x0 + vx0 * timeInFieldSeconds;
      const yExit =
        y0 +
        vy0 * timeInFieldSeconds +
        0.5 * ayIn * timeInFieldSeconds * timeInFieldSeconds;
      const vyExit = vy0 + ayIn * timeInFieldSeconds;
      const dtDrift = clampedT - timeInFieldSeconds;
      const x = xExit + vx0 * dtDrift;
      const y = yExit + vyExit * dtDrift;
      return {
        x,
        y,
        vx: vx0,
        vy: vyExit,
        ax: 0,
        ay: 0,
        insideField: false,
        dyInField: yExit - y0,
      };
    }
  };

  const numSteps = 120;
  const dtStep = totalSimulationTimeSeconds / numSteps;

  const initialK = 0.5 * massKg * (vx0 * vx0 + vy0 * vy0);
  const trajectory: ProblemElectricFieldTrajectoryPoint[] = [];

  let numPos = vec3(x0, y0, 0);
  let numVel = vec3(vx0, vy0, 0);
  let maxAnalyticalTrajectoryErrorMeters = 0;

  for (let i = 0; i <= numSteps; i++) {
    const t = i === numSteps ? totalSimulationTimeSeconds : i * dtStep;
    const ana = evaluateAnalyticalAt(t);

    const err = Math.hypot(numPos.x - ana.x, numPos.y - ana.y);
    if (err > maxAnalyticalTrajectoryErrorMeters) {
      maxAnalyticalTrajectoryErrorMeters = err;
    }

    const speed = Math.hypot(numVel.x, numVel.y);
    const kEnergy = 0.5 * massKg * speed * speed;
    const deltaK = kEnergy - initialK;
    const workE = electricForceVector.y * ana.dyInField;

    trajectory.push({
      timeSeconds: t,
      xMeters: numPos.x,
      yMeters: numPos.y,
      analyticalXMeters: ana.x,
      analyticalYMeters: ana.y,
      vxMps: numVel.x,
      vyMps: numVel.y,
      speedMps: speed,
      axMps2: ana.ax,
      ayMps2: ana.ay,
      kineticEnergyJoules: kEnergy,
      deltaKineticEnergyJoules: deltaK,
      electricWorkJoules: workE,
      insideFieldRegion: ana.insideField,
    });

    if (i < numSteps) {
      const nextT = (i + 1) === numSteps ? totalSimulationTimeSeconds : (i + 1) * dtStep;
      const curT = t;
      if (curT < timeInFieldSeconds && nextT > timeInFieldSeconds) {
        // Split step exactly at field boundary x = L
        const dt1 = timeInFieldSeconds - curT;
        const step1 = integrateLorentzStepExactBoris(
          numPos,
          numVel,
          chargeCoulombs,
          massKg,
          electricFieldVector,
          vec3(0, 0, 0),
          dt1
        );
        const dt2 = nextT - timeInFieldSeconds;
        const step2 = integrateLorentzStepExactBoris(
          step1.position,
          step1.velocity,
          chargeCoulombs,
          massKg,
          vec3(0, 0, 0),
          vec3(0, 0, 0),
          dt2
        );
        numPos = step2.position;
        numVel = step2.velocity;
      } else {
        const activeE =
          curT < timeInFieldSeconds - 1e-14 ? electricFieldVector : vec3(0, 0, 0);
        const step = integrateLorentzStepExactBoris(
          numPos,
          numVel,
          chargeCoulombs,
          massKg,
          activeE,
          vec3(0, 0, 0),
          nextT - curT
        );
        numPos = step.position;
        numVel = step.velocity;
      }
    }
  }

  const exitAna = evaluateAnalyticalAt(timeInFieldSeconds);
  const exitSpeed = Math.hypot(exitAna.vx, exitAna.vy);
  const exitAngleDeg = (Math.atan2(exitAna.vy, exitAna.vx) * 180) / Math.PI;
  const exitK = 0.5 * massKg * exitSpeed * exitSpeed;
  const deltaKExit = exitK - initialK;
  const workExit = electricForceVector.y * (exitAna.y - y0);
  const workEnergyResidualJoules = deltaKExit - workExit;

  const evalT =
    input.evaluationTimeSeconds !== undefined
      ? Math.max(0, Math.min(totalSimulationTimeSeconds, input.evaluationTimeSeconds))
      : timeInFieldSeconds;

  const evalAna = evaluateAnalyticalAt(evalT);
  const evalSpeed = Math.hypot(evalAna.vx, evalAna.vy);
  const evalK = 0.5 * massKg * evalSpeed * evalSpeed;
  const evaluatedPoint: ProblemElectricFieldTrajectoryPoint = {
    timeSeconds: evalT,
    xMeters: evalAna.x,
    yMeters: evalAna.y,
    analyticalXMeters: evalAna.x,
    analyticalYMeters: evalAna.y,
    vxMps: evalAna.vx,
    vyMps: evalAna.vy,
    speedMps: evalSpeed,
    axMps2: evalAna.ax,
    ayMps2: evalAna.ay,
    kineticEnergyJoules: evalK,
    deltaKineticEnergyJoules: evalK - initialK,
    electricWorkJoules: electricForceVector.y * evalAna.dyInField,
    insideFieldRegion: evalAna.insideField,
  };

  return {
    scenarioId,
    chargeCoulombs,
    massKg,
    plateVoltageVolts,
    plateSeparationMeters,
    electricFieldVpm,
    fieldDirection,
    electricFieldVector,
    electricForceVector,
    electricForceMagnitudeNewtons,
    inFieldAccelerationVector,
    plateLengthMeters,
    postFieldDriftLengthMeters,
    timeInFieldSeconds,
    totalSimulationTimeSeconds,
    exitPositionMeters: { x: exitAna.x, y: exitAna.y },
    exitVelocityMps: {
      vx: exitAna.vx,
      vy: exitAna.vy,
      speed: exitSpeed,
      angleDeg: exitAngleDeg,
    },
    verticalDisplacementAtExitMeters: exitAna.y - y0,
    initialKineticEnergyJoules: initialK,
    exitKineticEnergyJoules: exitK,
    deltaKineticEnergyAtExitJoules: deltaKExit,
    electricWorkAtExitJoules: workExit,
    workEnergyResidualJoules,
    maxAnalyticalTrajectoryErrorMeters,
    hitPlate,
    hitPlateSide,
    evaluatedPoint,
    trajectory,
  };
}

// ============================================================================
// MODULE 2: VELOCITY SELECTOR — CROSSED ELECTRIC AND MAGNETIC FIELDS
// Canonical Problem ID: problem_g12_velocity_selector
// ============================================================================

export type ProblemVelocitySelectorScenarioId =
  | 'scenario_A_balanced'
  | 'scenario_B_fast'
  | 'scenario_C_slow'
  | 'scenario_D_negative_charge'
  | 'scenario_E_reversed_B'
  | 'scenario_F_high_E'
  | 'scenario_G_high_B';

export type PerpendicularMagneticFieldDirection = 'into_screen' | 'out_of_screen';

export interface ProblemVelocitySelectorInput {
  scenarioId?: ProblemVelocitySelectorScenarioId;
  chargeCoulombs: number;
  massKg: number;
  initialSpeedMps: number;
  electricFieldVpm: number;
  electricFieldDirection?: UniformPlateFieldDirection;
  magneticFieldTesla: number;
  magneticFieldDirection?: PerpendicularMagneticFieldDirection;
  selectorLengthMeters?: number;
  plateSeparationMeters?: number;
  apertureHalfWidthMeters?: number;
  initialY?: number;
  evaluationTimeSeconds?: number;
}

export interface ProblemVelocitySelectorTrajectoryPoint {
  timeSeconds: number;
  xMeters: number;
  yMeters: number;
  vxMps: number;
  vyMps: number;
  speedMps: number;
  fElectricYNewtons: number;
  fMagneticYNewtons: number;
  fNetYNewtons: number;
  ayMps2: number;
  kineticEnergyJoules: number;
}

export interface ProblemVelocitySelectorOutput {
  scenarioId: ProblemVelocitySelectorScenarioId;
  chargeCoulombs: number;
  massKg: number;
  initialSpeedMps: number;
  electricFieldVpm: number;
  electricFieldDirection: UniformPlateFieldDirection;
  magneticFieldTesla: number;
  magneticFieldDirection: PerpendicularMagneticFieldDirection;
  electricFieldVector: Vec3;
  magneticFieldVector: Vec3;
  entryElectricForceVector: Vec3;
  entryMagneticForceVector: Vec3;
  entryNetForceVector: Vec3;
  forcesOppose: boolean;
  selectedSpeedMps: number | null;
  speedToSelectedRatio: number | null;
  isBalancedStraightLine: boolean;
  deflectionDirection: 'straight' | 'upward' | 'downward';
  dominantForce: 'balanced' | 'electric' | 'magnetic' | 'combined_same_direction';
  selectorLengthMeters: number;
  plateSeparationMeters: number;
  apertureHalfWidthMeters: number;
  transitTimeSeconds: number;
  exitPositionMeters: { x: number; y: number };
  exitDeflectionMeters: number;
  passesExitAperture: boolean;
  hitPlate: boolean;
  evaluatedPoint: ProblemVelocitySelectorTrajectoryPoint;
  trajectory: ProblemVelocitySelectorTrajectoryPoint[];
}

export function calculateProblemVelocitySelector(
  input: ProblemVelocitySelectorInput
): ProblemVelocitySelectorOutput {
  const scenarioId: ProblemVelocitySelectorScenarioId =
    input.scenarioId ?? 'scenario_A_balanced';
  const chargeCoulombs = input.chargeCoulombs;
  const massKg = Math.max(1e-35, input.massKg);
  const initialSpeedMps = Math.max(1e-3, input.initialSpeedMps);
  const electricFieldVpm = Math.max(0, input.electricFieldVpm);
  const electricFieldDirection: UniformPlateFieldDirection =
    input.electricFieldDirection ?? 'downward';
  const magneticFieldTesla = Math.max(0, input.magneticFieldTesla);
  const magneticFieldDirection: PerpendicularMagneticFieldDirection =
    input.magneticFieldDirection ?? 'into_screen';

  const selectorLengthMeters = Math.max(1e-3, input.selectorLengthMeters ?? 0.18);
  const plateSeparationMeters = Math.max(1e-3, input.plateSeparationMeters ?? 0.08);
  const apertureHalfWidthMeters = Math.max(
    1e-4,
    input.apertureHalfWidthMeters ?? 0.006
  );
  const y0 = input.initialY ?? 0;

  const eySign = electricFieldDirection === 'downward' ? -1 : 1;
  const bzSign = magneticFieldDirection === 'into_screen' ? -1 : 1;

  const electricFieldVector = vec3(0, eySign * electricFieldVpm, 0);
  const magneticFieldVector = vec3(0, 0, bzSign * magneticFieldTesla);
  const v0Vec = vec3(initialSpeedMps, 0, 0);

  const entryForces = calculateLorentzForceVector(
    chargeCoulombs,
    electricFieldVector,
    v0Vec,
    magneticFieldVector
  );

  // Check if electric and magnetic forces oppose each other along y
  // With v along +x: E_y = eySign * E, (v x B)_y = -v * B_z = -bzSign * v * B
  // Opposing requires eySign and (-bzSign) to have opposite signs -> eySign === bzSign
  const forcesOppose =
    electricFieldVpm > 0 &&
    magneticFieldTesla > 0 &&
    eySign === bzSign;

  const selectedSpeedMps =
    magneticFieldTesla > 1e-15 && forcesOppose
      ? electricFieldVpm / magneticFieldTesla
      : null;

  const speedToSelectedRatio =
    selectedSpeedMps !== null && selectedSpeedMps > 1e-15
      ? initialSpeedMps / selectedSpeedMps
      : null;

  const fEy0 = entryForces.electricForce.y;
  const fBy0 = entryForces.magneticForce.y;
  const fNetY0 = entryForces.netForce.y;

  const forceScaleRef = Math.max(
    1e-30,
    Math.abs(fEy0) + Math.abs(fBy0)
  );
  const isBalancedStraightLine =
    Math.abs(chargeCoulombs) < 1e-30 ||
    Math.abs(fNetY0) <= 1e-6 * forceScaleRef;

  let deflectionDirection: 'straight' | 'upward' | 'downward' = 'straight';
  if (!isBalancedStraightLine) {
    deflectionDirection = fNetY0 > 0 ? 'upward' : 'downward';
  }

  let dominantForce:
    | 'balanced'
    | 'electric'
    | 'magnetic'
    | 'combined_same_direction' = 'balanced';
  if (!isBalancedStraightLine) {
    if (!forcesOppose && Math.abs(fEy0) > 0 && Math.abs(fBy0) > 0) {
      dominantForce = 'combined_same_direction';
    } else if (Math.abs(fBy0) > Math.abs(fEy0)) {
      dominantForce = 'magnetic';
    } else {
      dominantForce = 'electric';
    }
  }

  // Integrate full 2D/3D Lorentz trajectory across selector [0, L]
  const estTransitTime = selectorLengthMeters / initialSpeedMps;
  const maxSteps = 160;
  const dt = estTransitTime / maxSteps;
  const halfPlateGap = plateSeparationMeters / 2;

  const trajectory: ProblemVelocitySelectorTrajectoryPoint[] = [];
  let pos = vec3(0, y0, 0);
  let vel = v0Vec;
  let t = 0;
  let hitPlate = false;

  for (let stepIdx = 0; stepIdx <= maxSteps * 2; stepIdx++) {
    const fNow = calculateLorentzForceVector(
      chargeCoulombs,
      electricFieldVector,
      vel,
      magneticFieldVector
    );
    const speedNow = vec3Magnitude(vel);
    const ayNow = fNow.netForce.y / massKg;
    const kNow = 0.5 * massKg * speedNow * speedNow;

    trajectory.push({
      timeSeconds: t,
      xMeters: pos.x,
      yMeters: pos.y,
      vxMps: vel.x,
      vyMps: vel.y,
      speedMps: speedNow,
      fElectricYNewtons: fNow.electricForce.y,
      fMagneticYNewtons: fNow.magneticForce.y,
      fNetYNewtons: fNow.netForce.y,
      ayMps2: ayNow,
      kineticEnergyJoules: kNow,
    });

    if (pos.x >= selectorLengthMeters - 1e-12) {
      break;
    }
    if (Math.abs(pos.y) >= halfPlateGap) {
      hitPlate = true;
      break;
    }
    if (vel.x <= 1e-9 && stepIdx > 5) {
      break;
    }

    // Clamp step if crossing x = selectorLengthMeters
    let dtUse = dt;
    if (pos.x + vel.x * dtUse > selectorLengthMeters && vel.x > 1e-9) {
      dtUse = (selectorLengthMeters - pos.x) / vel.x;
    }

    const next = integrateLorentzStepExactBoris(
      pos,
      vel,
      chargeCoulombs,
      massKg,
      electricFieldVector,
      magneticFieldVector,
      dtUse
    );
    pos = next.position;
    vel = next.velocity;
    t += dtUse;
  }

  const lastPt = trajectory[trajectory.length - 1];
  const transitTimeSeconds = lastPt.timeSeconds;
  const exitPositionMeters = { x: lastPt.xMeters, y: lastPt.yMeters };
  const exitDeflectionMeters = lastPt.yMeters - y0;
  const passesExitAperture =
    !hitPlate &&
    lastPt.xMeters >= selectorLengthMeters * 0.98 &&
    Math.abs(lastPt.yMeters) <= apertureHalfWidthMeters;

  let evaluatedPoint = lastPt;
  if (input.evaluationTimeSeconds !== undefined) {
    const targetT = Math.max(0, Math.min(transitTimeSeconds, input.evaluationTimeSeconds));
    let bestDiff = Infinity;
    for (const pt of trajectory) {
      const d = Math.abs(pt.timeSeconds - targetT);
      if (d < bestDiff) {
        bestDiff = d;
        evaluatedPoint = pt;
      }
    }
  }

  return {
    scenarioId,
    chargeCoulombs,
    massKg,
    initialSpeedMps,
    electricFieldVpm,
    electricFieldDirection,
    magneticFieldTesla,
    magneticFieldDirection,
    electricFieldVector,
    magneticFieldVector,
    entryElectricForceVector: entryForces.electricForce,
    entryMagneticForceVector: entryForces.magneticForce,
    entryNetForceVector: entryForces.netForce,
    forcesOppose,
    selectedSpeedMps,
    speedToSelectedRatio,
    isBalancedStraightLine,
    deflectionDirection,
    dominantForce,
    selectorLengthMeters,
    plateSeparationMeters,
    apertureHalfWidthMeters,
    transitTimeSeconds,
    exitPositionMeters,
    exitDeflectionMeters,
    passesExitAperture,
    hitPlate,
    evaluatedPoint,
    trajectory,
  };
}

// ============================================================================
// MODULE 3: CYCLOTRON PARTICLE ACCELERATOR
// Canonical Problem ID: problem_g12_cyclotron_accelerator
// ============================================================================

export type CyclotronPhaseMode =
  | 'synchronized'
  | 'reversed_180'
  | 'offset_60'
  | 'wrong_frequency';

export interface ProblemCyclotronInput {
  chargeCoulombs: number;
  massKg: number;
  magneticFieldTesla: number;
  magneticFieldDirection?: PerpendicularMagneticFieldDirection;
  gapVoltageVolts: number;
  deeRadiusMeters: number;
  gapWidthMeters?: number;
  initialKineticEnergyJoules?: number;
  maxHalfTurns?: number;
  phaseMode?: CyclotronPhaseMode;
  initialPhaseDeg?: number;
  oscillatorFrequencyRatio?: number;
  evaluatedHalfTurnIndex?: number;
}

export interface CyclotronHalfTurnRecord {
  halfTurnIndex: number; // 0 = initial state inside Dee 1, 1 = after 1st gap crossing, etc.
  deeIndex: 1 | 2;
  crossingTimeSeconds: number;
  effectivePhaseDeg: number;
  phaseCosFactor: number;
  energyGainJoules: number;
  kineticEnergyJoules: number;
  speedMps: number;
  orbitRadiusMeters: number;
  extractedAtDeeBoundary: boolean;
}

export interface CyclotronSpiralPoint {
  timeSeconds: number;
  halfTurnIndex: number;
  xMeters: number;
  yMeters: number;
  speedMps: number;
  kineticEnergyJoules: number;
  orbitRadiusMeters: number;
}

export interface ProblemCyclotronOutput {
  chargeCoulombs: number;
  massKg: number;
  magneticFieldTesla: number;
  magneticFieldDirection: PerpendicularMagneticFieldDirection;
  gapVoltageVolts: number;
  deeRadiusMeters: number;
  gapWidthMeters: number;
  phaseMode: CyclotronPhaseMode;
  initialPhaseDeg: number;
  oscillatorFrequencyRatio: number;
  cyclotronAngularFrequencyRadps: number;
  cyclotronPeriodSeconds: number;
  halfPeriodSeconds: number;
  cyclotronFrequencyHz: number;
  oscillatorFrequencyHz: number;
  initialKineticEnergyJoules: number;
  initialSpeedMps: number;
  initialRadiusMeters: number;
  theoreticalMaxKineticEnergyJoules: number;
  theoreticalMaxSpeedMps: number;
  finalKineticEnergyJoules: number;
  finalSpeedMps: number;
  finalOrbitRadiusMeters: number;
  completedHalfTurns: number;
  completedFullTurns: number;
  reachedExtractionRadius: boolean;
  halfTurnRecords: CyclotronHalfTurnRecord[];
  evaluatedRecord: CyclotronHalfTurnRecord;
  spiralTrajectory: CyclotronSpiralPoint[];
}

export function calculateProblemCyclotronAccelerator(
  input: ProblemCyclotronInput
): ProblemCyclotronOutput {
  const absQ = Math.max(1e-30, Math.abs(input.chargeCoulombs));
  const chargeCoulombs =
    Math.abs(input.chargeCoulombs) < 1e-30 ? 1.602176634e-19 : input.chargeCoulombs;
  const massKg = Math.max(1e-35, input.massKg);
  const magneticFieldTesla = Math.max(1e-6, input.magneticFieldTesla);
  const magneticFieldDirection: PerpendicularMagneticFieldDirection =
    input.magneticFieldDirection ?? 'out_of_screen';
  const gapVoltageVolts = Math.max(0, input.gapVoltageVolts);
  const deeRadiusMeters = Math.max(0.02, input.deeRadiusMeters);
  const gapWidthMeters = Math.max(0.002, input.gapWidthMeters ?? deeRadiusMeters * 0.06);
  const maxHalfTurns = Math.max(1, Math.min(60, Math.round(input.maxHalfTurns ?? 12)));

  const phaseMode: CyclotronPhaseMode = input.phaseMode ?? 'synchronized';
  let initialPhaseDeg = input.initialPhaseDeg ?? 0;
  let oscillatorFrequencyRatio = input.oscillatorFrequencyRatio ?? 1.0;

  if (phaseMode === 'synchronized') {
    if (input.initialPhaseDeg === undefined) initialPhaseDeg = 0;
    oscillatorFrequencyRatio = 1.0;
  } else if (phaseMode === 'reversed_180') {
    initialPhaseDeg = 180;
    oscillatorFrequencyRatio = 1.0;
  } else if (phaseMode === 'offset_60') {
    if (input.initialPhaseDeg === undefined) initialPhaseDeg = 60;
    oscillatorFrequencyRatio = 1.0;
  } else if (phaseMode === 'wrong_frequency') {
    if (
      input.oscillatorFrequencyRatio === undefined ||
      Math.abs(input.oscillatorFrequencyRatio - 1.0) < 1e-3
    ) {
      oscillatorFrequencyRatio = 1.35;
    }
  }

  // Ideal non-relativistic cyclotron formulas:
  //   omega_c = |q|B / m
  //   T = 2*pi*m / (|q|B)
  //   f_c = |q|B / (2*pi*m)
  const cyclotronAngularFrequencyRadps = (absQ * magneticFieldTesla) / massKg;
  const cyclotronPeriodSeconds = (2 * Math.PI * massKg) / (absQ * magneticFieldTesla);
  const halfPeriodSeconds = cyclotronPeriodSeconds / 2;
  const cyclotronFrequencyHz = 1 / cyclotronPeriodSeconds;
  const oscillatorFrequencyHz = cyclotronFrequencyHz * oscillatorFrequencyRatio;

  // Theoretical maximum kinetic energy at r = R_D:
  //   r = m*v / (|q|*B) => v_max = |q|*B*R_D / m => K_max = q^2 * B^2 * R_D^2 / (2*m)
  const theoreticalMaxSpeedMps =
    (absQ * magneticFieldTesla * deeRadiusMeters) / massKg;
  const theoreticalMaxKineticEnergyJoules =
    0.5 * massKg * theoreticalMaxSpeedMps * theoreticalMaxSpeedMps;

  const defaultK0 = Math.max(
    1e-25,
    Math.min(
      theoreticalMaxKineticEnergyJoules * 0.08,
      absQ * Math.max(100, gapVoltageVolts) * 0.5
    )
  );
  const initialKineticEnergyJoules = Math.max(
    1e-25,
    input.initialKineticEnergyJoules ?? defaultK0
  );
  const initialSpeedMps = Math.sqrt((2 * initialKineticEnergyJoules) / massKg);
  const initialRadiusMeters =
    (massKg * initialSpeedMps) / (absQ * magneticFieldTesla);

  const halfTurnRecords: CyclotronHalfTurnRecord[] = [];
  halfTurnRecords.push({
    halfTurnIndex: 0,
    deeIndex: 1,
    crossingTimeSeconds: 0,
    effectivePhaseDeg: initialPhaseDeg,
    phaseCosFactor: Math.cos((initialPhaseDeg * Math.PI) / 180),
    energyGainJoules: 0,
    kineticEnergyJoules: initialKineticEnergyJoules,
    speedMps: initialSpeedMps,
    orbitRadiusMeters: initialRadiusMeters,
    extractedAtDeeBoundary: initialRadiusMeters >= deeRadiusMeters,
  });

  let currentK = initialKineticEnergyJoules;
  let reachedExtractionRadius = initialRadiusMeters >= deeRadiusMeters;

  for (let n = 1; n <= maxHalfTurns; n++) {
    if (reachedExtractionRadius) break;

    const crossingTimeSeconds = n * halfPeriodSeconds;
    // Phase drift relative to synchronous half-turn alternation:
    // Each half-turn takes T/2; oscillator phase advances by pi * (f_osc / f_c)
    // while gap direction alternates by pi, so net phase shift per crossing is 180° * (f_osc/f_c - 1)
    const effectivePhaseDeg =
      initialPhaseDeg + (n - 1) * 180 * (oscillatorFrequencyRatio - 1);
    const phaseCosFactor = Math.cos((effectivePhaseDeg * Math.PI) / 180);

    // Single gap-crossing energy change: ΔK = |q| * U * cos(phi_eff)
    const rawDeltaK = absQ * gapVoltageVolts * phaseCosFactor;
    const nextK = Math.max(currentK * 0.02, currentK + rawDeltaK);
    const actualDeltaK = nextK - currentK;
    currentK = nextK;

    const speedMps = Math.sqrt((2 * currentK) / massKg);
    const orbitRadiusMeters = (massKg * speedMps) / (absQ * magneticFieldTesla);
    const extracted = orbitRadiusMeters >= deeRadiusMeters - 1e-12;
    if (extracted) {
      reachedExtractionRadius = true;
    }

    const deeIndex: 1 | 2 = n % 2 === 1 ? 2 : 1;

    halfTurnRecords.push({
      halfTurnIndex: n,
      deeIndex,
      crossingTimeSeconds,
      effectivePhaseDeg,
      phaseCosFactor,
      energyGainJoules: actualDeltaK,
      kineticEnergyJoules: currentK,
      speedMps,
      orbitRadiusMeters,
      extractedAtDeeBoundary: extracted,
    });
  }

  // Build connected 2D spiral trajectory (semicircular arcs inside Dee 1 & Dee 2 connected across the gap)
  const spiralTrajectory: CyclotronSpiralPoint[] = [];
  const arcSamples = 18;
  const halfGap = gapWidthMeters / 2;

  let centerY = 0;
  for (let idx = 0; idx < halfTurnRecords.length; idx++) {
    const rec = halfTurnRecords[idx];
    const r = Math.min(rec.orbitRadiusMeters, deeRadiusMeters * 1.04);
    const isRightDee = idx % 2 === 0; // idx=0: right Dee (+x), idx=1: left Dee (-x), etc.
    const tStart = rec.crossingTimeSeconds;

    if (idx > 0) {
      const prevR = Math.min(
        halfTurnRecords[idx - 1].orbitRadiusMeters,
        deeRadiusMeters * 1.04
      );
      // Connect end of previous semicircle smoothly to start of current semicircle:
      // After right Dee (idx-1 even), particle is at y = centerY_prev - prevR;
      // Next left Dee semicircle starts at y = centerY_prev - prevR and goes up to centerY_new + r
      if (isRightDee) {
        // Transitioning from left Dee (bottom->top) into right Dee (top->bottom)
        const yEntry = centerY + prevR;
        centerY = yEntry - r;
      } else {
        // Transitioning from right Dee (top->bottom) into left Dee (bottom->top)
        const yEntry = centerY - prevR;
        centerY = yEntry + r;
      }
    }

    for (let s = 0; s <= arcSamples; s++) {
      const frac = s / arcSamples;
      const tPoint = tStart + frac * halfPeriodSeconds;
      let x: number;
      let y: number;
      if (isRightDee) {
        // Angle from +pi/2 (top gap) down through 0 (+x) to -pi/2 (bottom gap)
        const theta = Math.PI / 2 - frac * Math.PI;
        x = halfGap + r * Math.cos(theta);
        y = centerY + r * Math.sin(theta);
      } else {
        // Angle from -pi/2 (bottom gap) through -pi (-x) to -3pi/2 (top gap)
        const theta = -Math.PI / 2 - frac * Math.PI;
        x = -halfGap + r * Math.cos(theta);
        y = centerY + r * Math.sin(theta);
      }

      spiralTrajectory.push({
        timeSeconds: tPoint,
        halfTurnIndex: rec.halfTurnIndex,
        xMeters: x,
        yMeters: y,
        speedMps: rec.speedMps,
        kineticEnergyJoules: rec.kineticEnergyJoules,
        orbitRadiusMeters: rec.orbitRadiusMeters,
      });
    }
  }

  const lastRec = halfTurnRecords[halfTurnRecords.length - 1];
  const completedHalfTurns = lastRec.halfTurnIndex;
  const completedFullTurns = Math.floor(completedHalfTurns / 2);

  const evalIdx =
    input.evaluatedHalfTurnIndex !== undefined
      ? Math.max(0, Math.min(halfTurnRecords.length - 1, input.evaluatedHalfTurnIndex))
      : halfTurnRecords.length - 1;
  const evaluatedRecord = halfTurnRecords[evalIdx];

  return {
    chargeCoulombs,
    massKg,
    magneticFieldTesla,
    magneticFieldDirection,
    gapVoltageVolts,
    deeRadiusMeters,
    gapWidthMeters,
    phaseMode,
    initialPhaseDeg,
    oscillatorFrequencyRatio,
    cyclotronAngularFrequencyRadps,
    cyclotronPeriodSeconds,
    halfPeriodSeconds,
    cyclotronFrequencyHz,
    oscillatorFrequencyHz,
    initialKineticEnergyJoules,
    initialSpeedMps,
    initialRadiusMeters,
    theoreticalMaxKineticEnergyJoules,
    theoreticalMaxSpeedMps,
    finalKineticEnergyJoules: lastRec.kineticEnergyJoules,
    finalSpeedMps: lastRec.speedMps,
    finalOrbitRadiusMeters: lastRec.orbitRadiusMeters,
    completedHalfTurns,
    completedFullTurns,
    reachedExtractionRadius,
    halfTurnRecords,
    evaluatedRecord,
    spiralTrajectory,
  };
}

// ============================================================================
// MODULE 4: CHARGED PARTICLE MOTION IN A UNIFORM MAGNETIC FIELD — LORENTZ FORCE
// Canonical Problem ID: problem_g12_charged_particle_uniform_magnetic_field
// ============================================================================

export type ProblemMagneticFieldCaseId =
  | 'case_A_perpendicular_circle'
  | 'case_B_parallel_line'
  | 'case_C_oblique_helix'
  | 'case_D_reverse_charge'
  | 'case_E_high_B'
  | 'case_F_high_mass'
  | 'case_G_high_speed';

export type MagneticFieldOrientation3D =
  | 'into_screen'
  | 'out_of_screen'
  | 'along_x';

export interface ProblemMagneticFieldParticleInput {
  caseId?: ProblemMagneticFieldCaseId;
  chargeCoulombs: number;
  massKg: number;
  magneticFieldTesla: number;
  fieldOrientation?: MagneticFieldOrientation3D;
  initialSpeedMps: number;
  pitchAngleDeg?: number; // Angle alpha between v and B (0°..180°)
  initialPosition?: Vec3;
  numPeriodsToSimulate?: number;
  evaluationTimeSeconds?: number;
}

export interface ProblemMagneticFieldTrajectoryPoint {
  timeSeconds: number;
  position: Vec3;
  velocity: Vec3;
  acceleration: Vec3;
  magneticForce: Vec3;
  speedMps: number;
  kineticEnergyJoules: number;
  projected2D: Projected2DPoint;
}

export interface ProblemMagneticFieldParticleOutput {
  caseId: ProblemMagneticFieldCaseId;
  chargeCoulombs: number;
  massKg: number;
  magneticFieldTesla: number;
  fieldOrientation: MagneticFieldOrientation3D;
  magneticFieldVector: Vec3;
  initialSpeedMps: number;
  pitchAngleDeg: number;
  vParallelMps: number;
  vPerpendicularMps: number;
  initialVelocityVector: Vec3;
  initialMagneticForceVector: Vec3;
  magneticForceMagnitudeNewtons: number;
  trajectoryType: 'circular' | 'straight_line' | 'helical' | 'stationary';
  rotationSenseInPerpPlane: 'counterclockwise' | 'clockwise' | 'none';
  gyroradiusMeters: number | null;
  cyclotronPeriodSeconds: number | null;
  cyclotronFrequencyHz: number | null;
  cyclotronAngularFrequencyRadps: number;
  helixPitchMeters: number | null;
  constantKineticEnergyJoules: number;
  magneticWorkJoules: number;
  maxSpeedDriftFraction: number;
  totalSimulationTimeSeconds: number;
  evaluatedPoint: ProblemMagneticFieldTrajectoryPoint;
  trajectory: ProblemMagneticFieldTrajectoryPoint[];
}

export function calculateProblemMagneticFieldParticle(
  input: ProblemMagneticFieldParticleInput
): ProblemMagneticFieldParticleOutput {
  const caseId: ProblemMagneticFieldCaseId =
    input.caseId ?? 'case_A_perpendicular_circle';
  const chargeCoulombs = input.chargeCoulombs;
  const absQ = Math.abs(chargeCoulombs);
  const massKg = Math.max(1e-35, input.massKg);
  const magneticFieldTesla = Math.max(0, input.magneticFieldTesla);
  const initialSpeedMps = Math.max(0, input.initialSpeedMps);
  const pitchAngleDeg = Math.max(0, Math.min(180, input.pitchAngleDeg ?? 90));
  const pitchRad = (pitchAngleDeg * Math.PI) / 180;

  const sinAlpha = Math.abs(Math.sin(pitchRad)) < 1e-12 ? 0 : Math.sin(pitchRad);
  const cosAlpha = Math.abs(Math.cos(pitchRad)) < 1e-12 ? 0 : Math.cos(pitchRad);

  const vParallelMps = initialSpeedMps * cosAlpha;
  const vPerpendicularMps = initialSpeedMps * sinAlpha;

  // Choose default orientation: for oblique/parallel cases, aligning B along +x or +z
  const fieldOrientation: MagneticFieldOrientation3D =
    input.fieldOrientation ??
    (Math.abs(pitchAngleDeg - 90) > 1e-3 ? 'along_x' : 'into_screen');

  let magneticFieldVector: Vec3;
  let initialVelocityVector: Vec3;

  if (fieldOrientation === 'along_x') {
    // B along +x: v_parallel along x, v_perp along +y
    magneticFieldVector = vec3(magneticFieldTesla, 0, 0);
    initialVelocityVector = vec3(vParallelMps, vPerpendicularMps, 0);
  } else if (fieldOrientation === 'out_of_screen') {
    // B along +z: v_parallel along +z, v_perp along +x
    magneticFieldVector = vec3(0, 0, magneticFieldTesla);
    initialVelocityVector = vec3(vPerpendicularMps, 0, vParallelMps);
  } else {
    // 'into_screen': B along -z: v_parallel along -z, v_perp along +x
    magneticFieldVector = vec3(0, 0, -magneticFieldTesla);
    initialVelocityVector = vec3(vPerpendicularMps, 0, -vParallelMps);
  }

  const initialForces = calculateLorentzForceVector(
    chargeCoulombs,
    vec3(0, 0, 0),
    initialVelocityVector,
    magneticFieldVector
  );
  const magneticForceMagnitudeNewtons =
    absQ * initialSpeedMps * magneticFieldTesla * sinAlpha;

  const hasMagneticAction = absQ > 1e-30 && magneticFieldTesla > 1e-15;
  const cyclotronAngularFrequencyRadps = hasMagneticAction
    ? (absQ * magneticFieldTesla) / massKg
    : 0;
  const cyclotronPeriodSeconds = hasMagneticAction
    ? (2 * Math.PI * massKg) / (absQ * magneticFieldTesla)
    : null;
  const cyclotronFrequencyHz =
    cyclotronPeriodSeconds !== null ? 1 / cyclotronPeriodSeconds : null;

  let trajectoryType: 'circular' | 'straight_line' | 'helical' | 'stationary';
  if (initialSpeedMps < 1e-15) {
    trajectoryType = 'stationary';
  } else if (!hasMagneticAction || sinAlpha < 1e-9) {
    trajectoryType = 'straight_line';
  } else if (Math.abs(cosAlpha) < 1e-9) {
    trajectoryType = 'circular';
  } else {
    trajectoryType = 'helical';
  }

  const gyroradiusMeters =
    hasMagneticAction && sinAlpha >= 1e-9
      ? (massKg * vPerpendicularMps) / (absQ * magneticFieldTesla)
      : null;

  const helixPitchMeters =
    cyclotronPeriodSeconds !== null && sinAlpha >= 1e-9
      ? Math.abs(vParallelMps) * cyclotronPeriodSeconds
      : null;

  let rotationSenseInPerpPlane: 'counterclockwise' | 'clockwise' | 'none' =
    'none';
  if (hasMagneticAction && sinAlpha >= 1e-9) {
    // Looking down the B vector (or in the xy plane when B is into/out of screen)
    const qSign = chargeCoulombs >= 0 ? 1 : -1;
    const bSign = fieldOrientation === 'into_screen' ? -1 : 1;
    // In screen xy plane: when v0 = (+v_x, 0) and B_z < 0 (into screen), F_B = (0, +q*v*B, 0) -> curves upward (CCW) for q > 0
    rotationSenseInPerpPlane =
      qSign * bSign < 0 ? 'counterclockwise' : 'clockwise';
  }

  const numPeriods = Math.max(0.5, input.numPeriodsToSimulate ?? 2.0);
  const totalSimulationTimeSeconds =
    cyclotronPeriodSeconds !== null
      ? cyclotronPeriodSeconds * numPeriods
      : initialSpeedMps > 1e-9
        ? 0.2 / initialSpeedMps
        : 1.0;

  const numSteps = 160;
  const dt = totalSimulationTimeSeconds / numSteps;
  const r0 = input.initialPosition ?? vec3(0, 0, 0);

  const scaleForProjection =
    gyroradiusMeters !== null && gyroradiusMeters > 1e-9
      ? 95 / gyroradiusMeters
      : 450;

  const trajectory: ProblemMagneticFieldTrajectoryPoint[] = [];
  let pos = r0;
  let vel = initialVelocityVector;
  let maxSpeedDriftFraction = 0;

  for (let i = 0; i <= numSteps; i++) {
    const t = i === numSteps ? totalSimulationTimeSeconds : i * dt;
    const fEval = calculateLorentzForceVector(
      chargeCoulombs,
      vec3(0, 0, 0),
      vel,
      magneticFieldVector
    );
    const speedNow = vec3Magnitude(vel);
    if (initialSpeedMps > 1e-15) {
      const drift = Math.abs(speedNow - initialSpeedMps) / initialSpeedMps;
      if (drift > maxSpeedDriftFraction) {
        maxSpeedDriftFraction = drift;
      }
    }
    const accelNow = vec3Scale(fEval.netForce, 1 / massKg);
    const kNow = 0.5 * massKg * speedNow * speedNow;

    trajectory.push({
      timeSeconds: t,
      position: pos,
      velocity: vel,
      acceleration: accelNow,
      magneticForce: fEval.magneticForce,
      speedMps: speedNow,
      kineticEnergyJoules: kNow,
      projected2D: projectVec3To2D(pos, {
        scale: scaleForProjection,
        originX: 310,
        originY: 195,
      }),
    });

    if (i < numSteps) {
      const nextT = (i + 1) === numSteps ? totalSimulationTimeSeconds : (i + 1) * dt;
      const step = integrateLorentzStepExactBoris(
        pos,
        vel,
        chargeCoulombs,
        massKg,
        vec3(0, 0, 0),
        magneticFieldVector,
        nextT - t
      );
      pos = step.position;
      vel = step.velocity;
    }
  }

  const constantKineticEnergyJoules =
    0.5 * massKg * initialSpeedMps * initialSpeedMps;

  let evaluatedPoint = trajectory[Math.min(40, trajectory.length - 1)];
  if (input.evaluationTimeSeconds !== undefined) {
    const targetT = Math.max(
      0,
      Math.min(totalSimulationTimeSeconds, input.evaluationTimeSeconds)
    );
    let bestDiff = Infinity;
    for (const pt of trajectory) {
      const d = Math.abs(pt.timeSeconds - targetT);
      if (d < bestDiff) {
        bestDiff = d;
        evaluatedPoint = pt;
      }
    }
  }

  return {
    caseId,
    chargeCoulombs,
    massKg,
    magneticFieldTesla,
    fieldOrientation,
    magneticFieldVector,
    initialSpeedMps,
    pitchAngleDeg,
    vParallelMps,
    vPerpendicularMps,
    initialVelocityVector,
    initialMagneticForceVector: initialForces.magneticForce,
    magneticForceMagnitudeNewtons,
    trajectoryType,
    rotationSenseInPerpPlane,
    gyroradiusMeters,
    cyclotronPeriodSeconds,
    cyclotronFrequencyHz,
    cyclotronAngularFrequencyRadps,
    helixPitchMeters,
    constantKineticEnergyJoules,
    magneticWorkJoules: 0,
    maxSpeedDriftFraction,
    totalSimulationTimeSeconds,
    evaluatedPoint,
    trajectory,
  };
}

// ============================================================================
// PART 8: EXAM PRACTICE QUESTIONS (MODES A, B, C — ≥8 TEMPLATES PER MODULE)
// AND 8-STEP GUIDED SOLUTIONS FOR ALL FOUR CHARGED-PARTICLE MODULES
// ============================================================================

export type ChargedParticleModuleId =
  | 'problem_g11_charged_particle_uniform_electric_field'
  | 'problem_g12_velocity_selector'
  | 'problem_g12_cyclotron_accelerator'
  | 'problem_g12_charged_particle_uniform_magnetic_field';

export interface ChargedParticleMCQQuestion {
  id: string;
  moduleId: ChargedParticleModuleId;
  questionNumber: number;
  promptVi: string;
  options: { id: 'A' | 'B' | 'C' | 'D'; textVi: string }[];
  correctOptionId: 'A' | 'B' | 'C' | 'D';
  explanationVi: string;
}

export interface ChargedParticleTrueFalseQuestion {
  id: string;
  moduleId: ChargedParticleModuleId;
  questionNumber: number;
  stemVi: string;
  statements: {
    statementId: 'a' | 'b' | 'c' | 'd';
    textVi: string;
    isTrue: boolean;
    explanationVi: string;
  }[];
}

export interface ChargedParticleShortAnswerQuestion {
  id: string;
  moduleId: ChargedParticleModuleId;
  questionNumber: number;
  promptVi: string;
  expectedValue: number;
  unit: string;
  tolerance: number;
  explanationVi: string;
}

export interface ChargedParticlePracticeBank {
  moduleId: ChargedParticleModuleId;
  totalQuestionCount: number;
  modeA: ChargedParticleMCQQuestion[];
  modeB: ChargedParticleTrueFalseQuestion[];
  modeC: ChargedParticleShortAnswerQuestion[];
}

/**
 * Generates ≥8 deterministic, solver-verified exam practice questions (3 Mode A MCQ +
 * 2 Mode B 4-statement True/False + 3 Mode C Short Numerical Answer = 8 questions per module)
 * for each of the four charged-particle modules.
 */
export function generateChargedParticlePracticeQuestions(
  moduleId: ChargedParticleModuleId
): ChargedParticlePracticeBank {
  if (moduleId === 'problem_g11_charged_particle_uniform_electric_field') {
    // Solver-backed reference calculation for Electric Field module:
    // Macro/ion test particle: q = +2.0e-6 C, m = 1.0e-6 kg, E = 2000 V/m (U = 160 V, d = 0.08 m),
    // L = 0.20 m, v0x = 100 m/s, v0y = 0 m/s
    const solRef = calculateProblemElectricFieldParticle({
      chargeCoulombs: 2.0e-6,
      massKg: 1.0e-6,
      electricFieldVpm: 2000,
      plateSeparationMeters: 0.08,
      plateLengthMeters: 0.2,
      initialVelocityX: 100,
      initialVelocityY: 0,
      fieldDirection: 'downward',
    });
    // t_in = 0.2 / 100 = 0.002 s = 2 ms
    // |a_y| = qE/m = (2e-6 * 2000) / 1e-6 = 4000 m/s^2
    // |dy_exit| = 0.5 * 4000 * (0.002)^2 = 0.008 m = 8.0 mm
    // |vy_exit| = 4000 * 0.002 = 8.0 m/s
    // W_E = |F_E * dy| = 0.004 * 0.008 = 3.2e-5 J = 32 uJ
    const tInMs = solRef.timeInFieldSeconds * 1000;
    const dyExitMm = Math.abs(solRef.verticalDisplacementAtExitMeters) * 1000;
    const workMicroJ = solRef.electricWorkAtExitJoules * 1e6;

    return {
      moduleId,
      totalQuestionCount: 8,
      modeA: [
        {
          id: 'cp_ef_mcq_1',
          moduleId,
          questionNumber: 1,
          promptVi:
            'Một hạt mang điện tích $q > 0$, khối lượng $m$ bay vào vùng điện trường đều $\\vec{E}$ giữa hai bản phẳng song song với vận tốc ban đầu $\\vec{v}_0$ vuông góc với các đường sức điện (bỏ qua trọng lực). Quỹ đạo của hạt bên trong vùng điện trường là:',
          options: [
            {
              id: 'A',
              textVi:
                'Một nhánh parabol lệch về phía bản âm (cùng chiều $\\vec{E}$).',
            },
            {
              id: 'B',
              textVi: 'Một cung tròn bán kính $R = \\frac{mv_0}{|q|E}$ vì lực điện không đổi.',
            },
            {
              id: 'C',
              textVi:
                'Một nhánh parabol lệch về phía bản dương (ngược chiều $\\vec{E}$).',
            },
            {
              id: 'D',
              textVi: 'Một đường xoắn ốc có bước xoắn không đổi dọc theo trục $Ox$.',
            },
          ],
          correctOptionId: 'A',
          explanationVi:
            'Do $\\vec{F}_E = q\\vec{E}$ không đổi và vuông góc với $\\vec{v}_0$, chuyển động theo phương $Ox$ là thẳng đều ($x = v_0 t$) và theo phương $Oy$ là nhanh dần đều ($y = \\frac{1}{2}\\frac{qE}{m}t^2$). Khử $t$ ta được phương trình parabol $y = \\frac{qE}{2mv_0^2}x^2$ lệch theo chiều $\\vec{F}_E = q\\vec{E}$ (về phía bản âm khi $q > 0$).',
        },
        {
          id: 'cp_ef_mcq_2',
          moduleId,
          questionNumber: 2,
          promptVi:
            'Một hạt điện tích $q$, khối lượng $m$ bay vuông góc vào điện trường đều có cường độ $E$ và chiều dài bản tụ $L$ với tốc độ ban đầu $v_0$. Nếu giữ nguyên $E, L, q, m$ nhưng tăng tốc độ ban đầu lên gấp đôi ($v_0\' = 2v_0$), thì độ lệch theo phương vuông góc $|\\Delta y|$ khi vừa ra khỏi bản tụ sẽ:',
          options: [
            { id: 'A', textVi: 'Giảm đi $4$ lần.' },
            { id: 'B', textVi: 'Giảm đi $2$ lần.' },
            { id: 'C', textVi: 'Tăng lên $2$ lần.' },
            { id: 'D', textVi: 'Không thay đổi vì gia tốc $a = \\frac{|q|E}{m}$ không đổi.' },
          ],
          correctOptionId: 'A',
          explanationVi:
            'Thời gian bay trong bản tụ là $t = \\frac{L}{v_0}$, suy ra $|\\Delta y| = \\frac{1}{2}|a|t^2 = \\frac{|q|EL^2}{2mv_0^2}$. Khi $v_0$ tăng $2$ lần thì $t$ giảm $2$ lần và $|\\Delta y| \\propto \\frac{1}{v_0^2}$ giảm $4$ lần.',
        },
        {
          id: 'cp_ef_mcq_3',
          moduleId,
          questionNumber: 3,
          promptVi:
            'Sau khi hạt mang điện bay ra khỏi vùng điện trường đều giữa hai bản tụ phẳng ($x > L$, vùng ngoài không có điện trường và bỏ qua trọng lực), chuyển động tiếp theo của hạt là:',
          options: [
            {
              id: 'A',
              textVi:
                'Chuyển động thẳng đều theo phương tiếp tuyến với quỹ đạo parabol tại điểm ló ra.',
            },
            {
              id: 'B',
              textVi:
                'Tiếp tục chuyển động theo nhánh parabol với cùng gia tốc $a_y = \\frac{qE}{m}$.',
            },
            {
              id: 'C',
              textVi: 'Quay trở lại phương ngang ban đầu song song với hai bản tụ.',
            },
            {
              id: 'D',
              textVi: 'Chuyển động tròn đều với tốc độ $v_{\\text{exit}}$.',
            },
          ],
          correctOptionId: 'A',
          explanationVi:
            'Khi $x > L$, cường độ điện trường $\\vec{E} = \\vec{0}$ nên hợp lực $\\vec{F} = \\vec{0}$ và gia tốc $\\vec{a} = \\vec{0}$. Theo định luật I Newton, hạt giữ nguyên vectơ vận tốc lúc ló ra $\\vec{v}_{\\text{exit}} = (v_{0x}, v_{y,\\text{exit}})$ và chuyển động thẳng đều.',
        },
      ],
      modeB: [
        {
          id: 'cp_ef_tf_1',
          moduleId,
          questionNumber: 4,
          stemVi:
            'Một hạt mang điện tích dương $q = +2{,}0\\,\\mu\\text{C}$, khối lượng $m = 1{,}0\\,\\text{mg} = 1{,}0 \\times 10^{-6}\\,\\text{kg}$ bay vào chính giữa hai bản phẳng song song dài $L = 0{,}20\\,\\text{m}$, cách nhau $d = 0{,}08\\,\\text{m}$ với vận tốc ban đầu $v_{0x} = 100\\,\\text{m/s}$ dọc theo trục $Ox$. Điện trường đều hướng thẳng đứng từ trên xuống dưới với $E = 2000\\,\\text{V/m}$. Bỏ qua trọng lực.',
          statements: [
            {
              statementId: 'a',
              textVi:
                'Thời gian hạt chuyển động bên trong vùng điện trường giữa hai bản là $t = 2{,}0\\,\\text{ms}$.',
              isTrue: true,
              explanationVi:
                'Theo phương $Ox$ không có lực tác dụng nên $v_x = v_{0x} = 100\\,\\text{m/s}$, thời gian bay trong tụ là $t = \\frac{L}{v_{0x}} = \\frac{0{,}20}{100} = 2{,}0 \\times 10^{-3}\\,\\text{s} = 2{,}0\\,\\text{ms}$.',
            },
            {
              statementId: 'b',
              textVi:
                'Gia tốc của hạt theo phương thẳng đứng có độ lớn $|a_y| = 4000\\,\\text{m/s}^2$ và hướng thẳng đứng xuống dưới.',
              isTrue: true,
              explanationVi:
                'Ta có $|a_y| = \\frac{|q|E}{m} = \\frac{2{,}0 \\times 10^{-6} \\times 2000}{1{,}0 \\times 10^{-6}} = 4000\\,\\text{m/s}^2$, cùng chiều $\\vec{E}$ (hướng xuống).',
            },
            {
              statementId: 'c',
              textVi:
                'Khi vừa ra khỏi bản tụ tại $x = L$, hạt đã bị đập vào bản cực phía dưới.',
              isTrue: false,
              explanationVi:
                'Độ lệch tại $x = L$ là $|\\Delta y| = \\frac{1}{2}|a_y|t^2 = 0{,}5 \\times 4000 \\times (0{,}002)^2 = 0{,}008\\,\\text{m} = 8{,}0\\,\\text{mm} < \\frac{d}{2} = 40\\,\\text{mm}$, nên hạt thoát ra ngoài an toàn mà không chạm bản tụ.',
            },
            {
              statementId: 'd',
              textVi:
                'Độ biến thiên động năng của hạt khi đi hết chiều dài bản tụ đúng bằng công của lực điện $W_E = 32\\,\\mu\\text{J}$.',
              isTrue: true,
              explanationVi:
                'Theo định lý động năng: $\\Delta K = W_E = |q|E|\\Delta y| = 2{,}0 \\times 10^{-6} \\times 2000 \\times 0{,}008 = 3{,}2 \\times 10^{-5}\\,\\text{J} = 32\\,\\mu\\text{J}$.',
            },
          ],
        },
        {
          id: 'cp_ef_tf_2',
          moduleId,
          questionNumber: 5,
          stemVi:
            'Xét hai hạt có cùng khối lượng $m$ và cùng tốc độ ban đầu $v_0$ bay vuông góc vào cùng một điện trường đều $\\vec{E}$ hướng thẳng đứng xuống dưới: Hạt (1) có điện tích $+q$ ($q > 0$) và Hạt (2) có điện tích $-q$.',
          statements: [
            {
              statementId: 'a',
              textVi:
                'Hạt (1) bị lệch xuống dưới còn Hạt (2) bị lệch lên trên với quỹ đạo đối xứng nhau qua trục $Ox$.',
              isTrue: true,
              explanationVi:
                'Vì $\\vec{F}_{E1} = +q\\vec{E}$ hướng xuống và $\\vec{F}_{E2} = -q\\vec{E}$ hướng lên với cùng độ lớn gia tốc $|a_y| = \\frac{qE}{m}$, hai quỹ đạo đối xứng qua trục $Ox$.',
            },
            {
              statementId: 'b',
              textVi:
                'Thời gian bay trong vùng điện trường của hai hạt là bằng nhau (giả sử cả hai đều không chạm bản cực).',
              isTrue: true,
              explanationVi:
                'Cả hai hạt đều có $v_x = v_0$ không đổi nên $t_1 = t_2 = \\frac{L}{v_0}$.',
            },
            {
              statementId: 'c',
              textVi:
                'Lực điện sinh công dương lên Hạt (1) nhưng sinh công âm lên Hạt (2).',
              isTrue: false,
              explanationVi:
                'Cả hai hạt đều dịch chuyển cùng chiều với lực điện tác dụng lên chính nó ($\\Delta y_1 < 0$ cùng chiều $F_{Ey1} < 0$; $\\Delta y_2 > 0$ cùng chiều $F_{Ey2} > 0$), nên công của lực điện đều dương ($W_E > 0$) và cả hai hạt đều tăng động năng.',
            },
            {
              statementId: 'd',
              textVi:
                'Động năng lúc ra khỏi bản tụ của hai hạt là hoàn toàn bằng nhau.',
              isTrue: true,
              explanationVi:
                'Vì $K_0$ như nhau và $W_{E1} = W_{E2} = \\frac{q^2 E^2 L^2}{2mv_0^2} > 0$, nên động năng lúc ló ra của hai hạt bằng nhau.',
            },
          ],
        },
      ],
      modeC: [
        {
          id: 'cp_ef_sa_1',
          moduleId,
          questionNumber: 6,
          promptVi:
            'Với thông số chuẩn ($q = 2{,}0\\,\\mu\\text{C}$, $m = 1{,}0\\,\\text{mg}$, $E = 2000\\,\\text{V/m}$, $L = 0{,}20\\,\\text{m}$, $v_{0x} = 100\\,\\text{m/s}$, $v_{0y} = 0$), hãy tính thời gian hạt chuyển động trong điện trường theo đơn vị mili-giây ($\\text{ms}$).',
          expectedValue: Number(tInMs.toFixed(2)),
          unit: 'ms',
          tolerance: 0.05,
          explanationVi:
            'Thời gian bay trong vùng điện trường là $t = \\frac{L}{v_{0x}} = \\frac{0{,}20}{100} = 0{,}002\\,\\text{s} = 2{,}0\\,\\text{ms}$.',
        },
        {
          id: 'cp_ef_sa_2',
          moduleId,
          questionNumber: 7,
          promptVi:
            'Cùng bộ thông số trên, tính độ lệch theo phương thẳng đứng $|\\Delta y|$ khi hạt vừa bay hết chiều dài bản tụ $L = 0{,}20\\,\\text{m}$ theo đơn vị mili-mét ($\\text{mm}$).',
          expectedValue: Number(dyExitMm.toFixed(2)),
          unit: 'mm',
          tolerance: 0.1,
          explanationVi:
            'Gia tốc $|a_y| = \\frac{|q|E}{m} = 4000\\,\\text{m/s}^2$, suy ra $|\\Delta y| = \\frac{1}{2}|a_y|t^2 = 0{,}5 \\times 4000 \\times (0{,}002)^2 = 0{,}008\\,\\text{m} = 8{,}0\\,\\text{mm}$.',
        },
        {
          id: 'cp_ef_sa_3',
          moduleId,
          questionNumber: 8,
          promptVi:
            'Tính công của lực điện trường $W_E$ (bằng độ tăng động năng $\\Delta K$) khi hạt đi từ đầu đến cuối bản tụ theo đơn vị micro-Joule ($\\mu\\text{J}$).',
          expectedValue: Number(workMicroJ.toFixed(2)),
          unit: 'μJ',
          tolerance: 0.5,
          explanationVi:
            'Công của lực điện: $W_E = |q|E|\\Delta y| = 2{,}0 \\times 10^{-6} \\times 2000 \\times 0{,}008 = 3{,}2 \\times 10^{-5}\\,\\text{J} = 32\\,\\mu\\text{J}$.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g12_velocity_selector') {
    const solSel = calculateProblemVelocitySelector({
      chargeCoulombs: 1.6e-19,
      massKg: 1.67e-27,
      initialSpeedMps: 2.0e5,
      electricFieldVpm: 4.0e4,
      magneticFieldTesla: 0.2,
      electricFieldDirection: 'downward',
      magneticFieldDirection: 'into_screen',
    });
    const vSelKmps = (solSel.selectedSpeedMps ?? 2.0e5) / 1000; // 200 km/s

    return {
      moduleId,
      totalQuestionCount: 8,
      modeA: [
        {
          id: 'cp_vs_mcq_1',
          moduleId,
          questionNumber: 1,
          promptVi:
            'Trong bộ chọn vận tốc (Velocity Selector) gồm điện trường đều $\\vec{E}$ và từ trường đều $\\vec{B}$ vuông góc với nhau sao cho lực điện $\\vec{F}_E$ và lực từ $\\vec{F}_B$ ngược chiều nhau, hạt mang điện bay thẳng đều không bị lệch khi tốc độ $v$ của nó thỏa mãn:',
          options: [
            { id: 'A', textVi: '$v = \\frac{E}{B}$' },
            { id: 'B', textVi: '$v = \\frac{B}{E}$' },
            { id: 'C', textVi: '$v = \\frac{|q|EB}{m}$' },
            { id: 'D', textVi: '$v = \\sqrt{\\frac{2|q|E}{mB}}$' },
          ],
          correctOptionId: 'A',
          explanationVi:
            'Điều kiện cân bằng lực $\\vec{F}_E + \\vec{F}_B = \\vec{0} \\iff |q|E = |q|vB \\iff v = \\frac{E}{B}$ (không phụ thuộc vào khối lượng $m$ hay điện tích $q$).',
        },
        {
          id: 'cp_vs_mcq_2',
          moduleId,
          questionNumber: 2,
          promptVi:
            'Giả sử trong bộ chọn vận tốc có $\\vec{E}$ hướng thẳng đứng xuống dưới ($-y$), $\\vec{B}$ hướng vuông góc vào trong mặt phẳng hình vẽ ($-z$) và hạt mang điện dương $q > 0$ bay vào theo chiều $+x$ với tốc độ $v > \\frac{E}{B}$. Khi vừa vào vùng trường, hạt sẽ bị lệch về phía nào?',
          options: [
            {
              id: 'A',
              textVi: 'Lệch lên trên ($+y$) theo chiều của lực từ $\\vec{F}_B$.',
            },
            {
              id: 'B',
              textVi: 'Lệch xuống dưới ($-y$) theo chiều của lực điện $\\vec{F}_E$.',
            },
            { id: 'C', textVi: 'Đi thẳng vì $q > 0$ luôn cân bằng.' },
            { id: 'D', textVi: 'Lệch ra ngoài mặt phẳng hình vẽ ($+z$).' },
          ],
          correctOptionId: 'A',
          explanationVi:
            'Với $q > 0$, lực điện $F_{Ey} = -qE$ hướng xuống ($-y$) và lực từ $F_{By} = +qvB$ hướng lên ($+y$). Khi $v > \\frac{E}{B}$ thì $|F_B| = qvB > |F_E| = qE$, nên hợp lực hướng lên ($+y$) và hạt lệch lên phía trên.',
        },
        {
          id: 'cp_vs_mcq_3',
          moduleId,
          questionNumber: 3,
          promptVi:
            'Nếu một chùm gồm cả ion dương ($+q$) và ion âm ($-q$) cùng bay vào bộ chọn vận tốc (có $\\vec{F}_E$ và $\\vec{F}_B$ ngược chiều nhau) với cùng vận tốc $\\vec{v}$ có độ lớn $v = \\frac{E}{B}$, thì hiện tượng nào xảy ra?',
          options: [
            {
              id: 'A',
              textVi:
                'Cả ion dương và ion âm có tốc độ $v = \\frac{E}{B}$ đều truyền thẳng qua khe lọc.',
            },
            {
              id: 'B',
              textVi:
                'Chỉ có ion dương truyền thẳng, còn ion âm bị lệch gấp đôi.',
            },
            {
              id: 'C',
              textVi: 'Chỉ có ion âm truyền thẳng, còn ion dương bị lệch.',
            },
            {
              id: 'D',
              textVi: 'Cả hai loại ion đều bị dừng lại giữa hai bản.',
            },
          ],
          correctOptionId: 'A',
          explanationVi:
            'Khi đổi dấu điện tích $q \\to -q$, cả hai vectơ $\\vec{F}_E = q\\vec{E}$ và $\\vec{F}_B = q(\\vec{v} \\times \\vec{B})$ đều đồng thời đổi chiều nhưng vẫn ngược chiều nhau và bằng nhau về độ lớn khi $v = \\frac{E}{B}$. Do đó $\\vec{F}_{\\text{net}} = \\vec{0}$ cho cả hai dấu điện tích.',
        },
      ],
      modeB: [
        {
          id: 'cp_vs_tf_1',
          moduleId,
          questionNumber: 4,
          stemVi:
            'Một bộ chọn vận tốc có cường độ điện trường đều $E = 4{,}0 \\times 10^4\\,\\text{V/m}$ hướng thẳng đứng xuống dưới ($-y$) và cảm ứng từ đều $B = 0{,}20\\,\\text{T}$ hướng vuông góc vào mặt phẳng hình vẽ ($-z$). Một chùm proton ($q = +1{,}6 \\times 10^{-19}\\,\\text{C}$) bay vào dọc theo trục $+x$.',
          statements: [
            {
              statementId: 'a',
              textVi:
                'Tốc độ chọn lọc để proton đi thẳng qua khe hẹp là $v_{\\text{selected}} = 2{,}0 \\times 10^5\\,\\text{m/s}$.',
              isTrue: true,
              explanationVi:
                '$v_{\\text{selected}} = \\frac{E}{B} = \\frac{4{,}0 \\times 10^4}{0{,}20} = 2{,}0 \\times 10^5\\,\\text{m/s}$.',
            },
            {
              statementId: 'b',
              textVi:
                'Các proton có tốc độ $v = 1{,}2 \\times 10^5\\,\\text{m/s}$ sẽ bị lệch xuống dưới về phía bản âm.',
              isTrue: true,
              explanationVi:
                'Khi $v < \\frac{E}{B}$ thì $|F_B| = qvB < |F_E| = qE$, nên lực điện hướng xuống ($-y$) thắng thế và kéo proton lệch xuống dưới.',
            },
            {
              statementId: 'c',
              textVi:
                'Nếu thay chùm proton bằng chùm hạt alpha ($q_\\alpha = +2e, m_\\alpha = 4m_p$), ta phải tăng $E$ lên $2$ lần để chọn được cùng tốc độ $v = 2{,}0 \\times 10^5\\,\\text{m/s}$.',
              isTrue: false,
              explanationVi:
                'Công thức $v_{\\text{selected}} = \\frac{E}{B}$ độc lập hoàn toàn với $q$ và $m$, nên hạt alpha có tốc độ $2{,}0 \\times 10^5\\,\\text{m/s}$ vẫn đi thẳng mà không cần thay đổi $E$ hay $B$.',
            },
            {
              statementId: 'd',
              textVi:
                'Nếu đảo chiều từ trường $\\vec{B}$ sang hướng ra ngoài mặt phẳng ($+z$) mà giữ nguyên chiều $\\vec{E}$ hướng xuống ($-y$), thì cả $\\vec{F}_E$ và $\\vec{F}_B$ đều cùng hướng xuống đối với proton.',
              isTrue: true,
              explanationVi:
                'Khi $\\vec{v}$ theo $+x$ và $\\vec{B}$ theo $+z$, tích có hướng $\\vec{v} \\times \\vec{B}$ hướng theo $-y$. Do đó cả $\\vec{F}_E$ và $\\vec{F}_B$ đều hướng theo $-y$ và cộng hưởng làm hạt lệch mạnh.',
            },
          ],
        },
        {
          id: 'cp_vs_tf_2',
          moduleId,
          questionNumber: 5,
          stemVi:
            'Xét vai trò của bộ chọn vận tốc đặt trước buồng phân tích khối phổ kế (Mass Spectrometer).',
          statements: [
            {
              statementId: 'a',
              textVi:
                'Bộ chọn vận tốc giúp tách riêng các ion có cùng tốc độ $v = \\frac{E}{B}$ trước khi đi vào từ trường phân tích.',
              isTrue: true,
              explanationVi:
                'Chỉ những hạt có $v = \\frac{E}{B}$ mới đi thẳng qua khe lọc để vào buồng từ trường thứ hai.',
            },
            {
              statementId: 'b',
              textVi:
                'Bản thân bộ chọn vận tốc có thể tách riêng các đồng vị có cùng điện tích $q$ và cùng tốc độ $v = \\frac{E}{B}$ nhưng khác khối lượng $m_1 \\neq m_2$.',
              isTrue: false,
              explanationVi:
                'Vì điều kiện $v = \\frac{E}{B}$ không phụ thuộc vào khối lượng $m$, các đồng vị có cùng $v = \\frac{E}{B}$ đều đi thẳng trùng khít nhau trong bộ chọn vận tốc.',
            },
            {
              statementId: 'c',
              textVi:
                'Khi hạt đi thẳng đều qua bộ chọn vận tốc ($v = \\frac{E}{B}$), cả công của lực điện và công của lực từ trên quỹ đạo thẳng đó đều bằng $0$.',
              isTrue: true,
              explanationVi:
                'Khi hạt đi thẳng theo trục $Ox$, độ dịch chuyển theo phương $Oy$ bằng $0$ nên $W_E = F_{Ey}\\Delta y = 0$, và lực từ luôn vuông góc với vận tốc nên $W_B = 0$.',
            },
            {
              statementId: 'd',
              textVi:
                'Nếu giữ nguyên $E$ và tăng cảm ứng từ $B$ lên gấp đôi, thì tốc độ được chọn lọc $v_{\\text{selected}}$ sẽ giảm đi một nửa.',
              isTrue: true,
              explanationVi:
                'Từ $v_{\\text{selected}} = \\frac{E}{B}$, khi $B$ tăng $2$ lần thì $v_{\\text{selected}}$ giảm $2$ lần.',
            },
          ],
        },
      ],
      modeC: [
        {
          id: 'cp_vs_sa_1',
          moduleId,
          questionNumber: 6,
          promptVi:
            'Trong bộ chọn vận tốc có $E = 4{,}0 \\times 10^4\\,\\text{V/m}$ và $B = 0{,}20\\,\\text{T}$ (hai lực điện và từ ngược chiều nhau), hãy tính tốc độ chọn lọc $v_{\\text{selected}}$ theo đơn vị $\\text{km/s}$.',
          expectedValue: Number(vSelKmps.toFixed(1)),
          unit: 'km/s',
          tolerance: 1.0,
          explanationVi:
            '$v_{\\text{selected}} = \\frac{E}{B} = \\frac{4{,}0 \\times 10^4}{0{,}20} = 2{,}0 \\times 10^5\\,\\text{m/s} = 200\\,\\text{km/s}$.',
        },
        {
          id: 'cp_vs_sa_2',
          moduleId,
          questionNumber: 7,
          promptVi:
            'Để chọn được các hạt mang điện có tốc độ $v = 500\\,\\text{km/s} = 5{,}0 \\times 10^5\\,\\text{m/s}$ trong từ trường đều $B = 0{,}15\\,\\text{T}$, cần thiết lập cường độ điện trường $E = vB$ bằng bao nhiêu $\\text{kV/m}$?',
          expectedValue: 75,
          unit: 'kV/m',
          tolerance: 0.5,
          explanationVi:
            'Ta có $E = vB = 5{,}0 \\times 10^5 \\times 0{,}15 = 7{,}5 \\times 10^4\\,\\text{V/m} = 75\\,\\text{kV/m}$.',
        },
        {
          id: 'cp_vs_sa_3',
          moduleId,
          questionNumber: 8,
          promptVi:
            'Một hạt có $q = 2{,}0\\,\\mu\\text{C}$ bay vào bộ chọn vận tốc theo chiều $+x$ với tốc độ $v = 250\\,\\text{m/s}$ trong vùng có $E = 100\\,\\text{V/m}$ (hướng $-y$) và $B = 0{,}40\\,\\text{T}$ (hướng $-z$). Độ lớn hợp lực Lorentz $|F_{\\text{net}}|$ tác dụng lên hạt bằng bao nhiêu Newton ($\\text{N}$)?',
          expectedValue: 0,
          unit: 'N',
          tolerance: 1e-6,
          explanationVi:
            'Ta có $v_{\\text{selected}} = \\frac{E}{B} = \\frac{100}{0{,}40} = 250\\,\\text{m/s}$. Vì $v = v_{\\text{selected}}$, lực điện và lực từ triệt tiêu hoàn toàn nên $|F_{\\text{net}}| = 0\\,\\text{N}$.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g12_cyclotron_accelerator') {
    // Reference cyclotron calculation: q = 1.60e-19 C, m = 1.67e-27 kg (proton),
    // B = 1.0 T, U = 50 kV = 5.0e4 V, R_D = 0.40 m
    const cycRef = calculateProblemCyclotronAccelerator({
      chargeCoulombs: 1.6e-19,
      massKg: 1.67e-27,
      magneticFieldTesla: 1.0,
      gapVoltageVolts: 5.0e4,
      deeRadiusMeters: 0.4,
      initialKineticEnergyJoules: 1.6e-14, // 100 keV
      maxHalfTurns: 10,
      phaseMode: 'synchronized',
    });
    const fcMhz = cycRef.cyclotronFrequencyHz / 1e6;

    return {
      moduleId,
      totalQuestionCount: 8,
      modeA: [
        {
          id: 'cp_cyc_mcq_1',
          moduleId,
          questionNumber: 1,
          promptVi:
            'Trong máy gia tốc hạt Cyclotron (miền phi tương đối tính $v \\ll c$), hạt mang điện được tăng thêm động năng ở vị trí nào và nhờ tác dụng của trường nào?',
          options: [
            {
              id: 'A',
              textVi:
                'Ở khe hẹp giữa hai cực hình chữ D (Dees) nhờ lực của điện trường xoay chiều đồng bộ.',
            },
            {
              id: 'B',
              textVi:
                'Bên trong lòng hai hộp cực chữ D nhờ lực từ Lorentz $\\vec{F}_B = q(\\vec{v} \\times \\vec{B})$.',
            },
            {
              id: 'C',
              textVi:
                'Liên tục trên toàn bộ quỹ đạo nhờ cả lực điện và lực từ cùng sinh công dương.',
            },
            {
              id: 'D',
              textVi:
                'Ở vành ngoài của hộp chữ D nhờ cảm ứng điện từ tự cảm.',
            },
          ],
          correctOptionId: 'A',
          explanationVi:
            'Lực từ Lorentz $\\vec{F}_B \\perp \\vec{v}$ luôn có công bằng $0$ ($W_B = 0$) và chỉ đóng vai trò lực hướng tâm uốn cong quỹ đạo thành các nửa đường tròn bên trong mỗi cực D. Hạt chỉ được tăng động năng $\\Delta K = |q|U\\cos\\phi$ mỗi lần vượt qua khe hẹp có điện trường giữa hai cực D.',
        },
        {
          id: 'cp_cyc_mcq_2',
          moduleId,
          questionNumber: 2,
          promptVi:
            'Nguyên lý hoạt động đồng bộ của máy Cyclotron cổ điển dựa trên tính chất vật lý cốt lõi nào sau đây (khi $v \\ll c$)?',
          options: [
            {
              id: 'A',
              textVi:
                'Chu kỳ quay $T = \\frac{2\\pi m}{|q|B}$ không phụ thuộc vào tốc độ $v$ và bán kính quỹ đạo $r$ của hạt.',
            },
            {
              id: 'B',
              textVi:
                'Bán kính quỹ đạo $r$ luôn giữ không đổi sau mỗi lần hạt qua khe tăng tốc.',
            },
            {
              id: 'C',
              textVi:
                'Tốc độ của hạt tăng theo cấp số nhân sau mỗi nửa vòng quay.',
            },
            {
              id: 'D',
              textVi:
                'Chu kỳ quay $T$ tỉ lệ thuận với bán kính $r$ nên điện áp xoay chiều phải giảm dần tần số.',
            },
          ],
          correctOptionId: 'A',
          explanationVi:
            'Khi tốc độ $v$ tăng sau mỗi lần qua khe, bán kính $r = \\frac{mv}{|q|B}$ tăng tỉ lệ thuận với $v$, nên thời gian đi hết một nửa vòng tròn $T_{1/2} = \\frac{\\pi r}{v} = \\frac{\\pi m}{|q|B}$ hoàn toàn không phụ thuộc vào $v$ hay $r$.',
        },
        {
          id: 'cp_cyc_mcq_3',
          moduleId,
          questionNumber: 3,
          promptVi:
            'Khi hạt được gia tốc đến tốc độ rất lớn tiệm cận tốc độ ánh sáng ($v \\to c$), tại sao máy Cyclotron cổ điển với tần số điện áp cố định $f_{\\text{osc}} = \\text{const}$ lại mất khả năng gia tốc đồng bộ?',
          options: [
            {
              id: 'A',
              textVi:
                'Do hiệu ứng tương đối tính làm hệ số Lorentz $\\gamma = \\frac{1}{\\sqrt{1 - v^2/c^2}}$ tăng, khiến chu kỳ quay thực tế $T = \\frac{2\\pi \\gamma m_0}{|q|B}$ tăng lên và hạt đến khe trễ pha dần so với điện trường xoay chiều.',
            },
            {
              id: 'B',
              textVi: 'Do điện tích $q$ của hạt giảm dần khi tốc độ tăng cao.',
            },
            {
              id: 'C',
              textVi:
                'Do từ trường đều $\\vec{B}$ tự động đổi chiều khi $v$ lớn.',
            },
            {
              id: 'D',
              textVi:
                'Do lực từ bắt đầu sinh công âm làm triệt tiêu công của lực điện.',
            },
          ],
          correctOptionId: 'A',
          explanationVi:
            'Trong miền tương đối tính, tần số cyclotron giảm theo $f_c = \\frac{|q|B}{2\\pi \\gamma m_0}$. Nếu giữ $f_{\\text{osc}}$ cố định, hạt sẽ lệch pha dần qua các vòng và rơi vào nửa chu kỳ cản của điện trường.',
        },
      ],
      modeB: [
        {
          id: 'cp_cyc_tf_1',
          moduleId,
          questionNumber: 4,
          stemVi:
            'Một máy gia tốc Cyclotron dùng để gia tốc hạt proton ($q = 1{,}60 \\times 10^{-19}\\,\\text{C}$, $m = 1{,}67 \\times 10^{-27}\\,\\text{kg}$) trong từ trường đều $B = 1{,}0\\,\\text{T}$. Hiệu điện thế xoay chiều cực đại giữa hai cực chữ D là $U = 50\\,\\text{kV}$ được đồng bộ pha hoàn hảo ($\\phi = 0^\\circ$).',
          statements: [
            {
              statementId: 'a',
              textVi:
                'Mỗi lần vượt qua khe hẹp giữa hai cực D ở trạng thái đồng bộ ($\\phi = 0^\\circ$), động năng của proton tăng thêm đúng $\\Delta K = |q|U = 50\\,\\text{keV} = 8{,}0 \\times 10^{-15}\\,\\text{J}$.',
              isTrue: true,
              explanationVi:
                'Trong một lần qua khe, độ tăng động năng là $\\Delta K = |q|U = 1{,}60 \\times 10^{-19} \\times 5{,}0 \\times 10^4 = 8{,}0 \\times 10^{-15}\\,\\text{J} = 50\\,\\text{keV}$.',
            },
            {
              statementId: 'b',
              textVi:
                'Sau một vòng quay trọn vẹn (gồm $2$ lần vượt qua khe hẹp), động năng của proton tăng thêm $2|q|U = 100\\,\\text{keV}$.',
              isTrue: true,
              explanationVi:
                'Một vòng quay nguyên gồm $2$ nửa vòng (đi từ D1 sang D2 rồi từ D2 về D1), tức là $2$ lần qua khe nên tổng độ tăng động năng mỗi vòng là $2|q|U$.',
            },
            {
              statementId: 'c',
              textVi:
                'Khi động năng của proton tăng gấp $4$ lần, thì bán kính quỹ đạo nửa đường tròn $r$ trong cực D cũng tăng gấp $4$ lần.',
              isTrue: false,
              explanationVi:
                'Ta có $r = \\frac{mv}{|q|B} = \\frac{\\sqrt{2mK}}{|q|B} \\propto \\sqrt{K}$. Khi động năng $K$ tăng $4$ lần thì tốc độ $v$ và bán kính $r$ chỉ tăng $\\sqrt{4} = 2$ lần.',
            },
            {
              statementId: 'd',
              textVi:
                'Nếu cài đặt sai pha ban đầu thành $\\phi = 180^\\circ$ (ngược pha hoàn toàn), điện trường ở khe sẽ sinh công âm ($\\Delta K = -|q|U$) làm hãm hạt thay vì tăng tốc.',
              isTrue: true,
              explanationVi:
                'Khi $\\phi = 180^\\circ$, $\\cos 180^\\circ = -1$ nên $\\Delta K = |q|U\\cos 180^\\circ = -|q|U < 0$, lực điện ngược chiều chuyển động và làm giảm động năng của hạt.',
            },
          ],
        },
        {
          id: 'cp_cyc_tf_2',
          moduleId,
          questionNumber: 5,
          stemVi:
            'Xét mối liên hệ giữa bán kính cực đại $R_D$ của cực chữ D và động năng cực đại $K_{\\max}$ của chùm hạt khi được trích xuất ra ở vành ngoài.',
          statements: [
            {
              statementId: 'a',
              textVi:
                'Động năng cực đại giới hạn bởi bán kính cực D là $K_{\\max} = \\frac{q^2 B^2 R_D^2}{2m}$.',
              isTrue: true,
              explanationVi:
                'Từ $R_D = \\frac{mv_{\\max}}{|q|B} \\implies v_{\\max} = \\frac{|q|BR_D}{m} \\implies K_{\\max} = \\frac{1}{2}mv_{\\max}^2 = \\frac{q^2 B^2 R_D^2}{2m}$.',
            },
            {
              statementId: 'b',
              textVi:
                'Nếu giữ nguyên $B$ và $R_D$ nhưng tăng hiệu điện thế ở khe $U$ lên gấp đôi, thì động năng cực đại $K_{\\max}$ khi chạm vành $r = R_D$ sẽ tăng gấp đôi.',
              isTrue: false,
              explanationVi:
                'Động năng cực đại tại $r = R_D$ chỉ phụ thuộc vào $q, m, B, R_D$ theo $K_{\\max} = \\frac{q^2 B^2 R_D^2}{2m}$. Việc tăng $U$ gấp đôi chỉ giúp hạt đạt tới bán kính $R_D$ sau số lần qua khe ít hơn một nửa.',
            },
            {
              statementId: 'c',
              textVi:
                'Bên trong mỗi cực chữ D, vận tốc dài $v$ của hạt có độ lớn hoàn toàn không đổi trên suốt cung nửa đường tròn đó.',
              isTrue: true,
              explanationVi:
                'Bên trong hộp kim loại chữ D là lồng Faraday (không có điện trường), chỉ có từ trường $\\vec{B}$ vuông góc với $\\vec{v}$ nên tốc độ $v$ giữ nguyên không đổi trên từng nửa vòng tròn.',
            },
            {
              statementId: 'd',
              textVi:
                'Khoảng cách giữa các vòng xoắn ốc liên tiếp ở vùng gần tâm lớn hơn khoảng cách giữa các vòng ở vùng gần rìa ngoài.',
              isTrue: true,
              explanationVi:
                'Vì $r_n \\propto \\sqrt{n}$, độ tăng bán kính $\\Delta r_n = r_n - r_{n-1} \\propto \\sqrt{n} - \\sqrt{n-1} = \\frac{1}{\\sqrt{n} + \\sqrt{n-1}}$ giảm dần khi số lần qua khe $n$ tăng.',
            },
          ],
        },
      ],
      modeC: [
        {
          id: 'cp_cyc_sa_1',
          moduleId,
          questionNumber: 6,
          promptVi:
            'Tính tần số cyclotron $f_c = \\frac{|q|B}{2\\pi m}$ của proton ($q = 1{,}60 \\times 10^{-19}\\,\\text{C}$, $m = 1{,}67 \\times 10^{-27}\\,\\text{kg}$) trong từ trường $B = 1{,}0\\,\\text{T}$ theo đơn vị Mega-Hertz ($\\text{MHz}$).',
          expectedValue: Number(fcMhz.toFixed(2)),
          unit: 'MHz',
          tolerance: 0.15,
          explanationVi:
            '$f_c = \\frac{1{,}60 \\times 10^{-19} \\times 1{,}0}{2\\pi \\times 1{,}67 \\times 10^{-27}} \\approx 15{,}25 \\times 10^6\\,\\text{Hz} = 15{,}25\\,\\text{MHz}$.',
        },
        {
          id: 'cp_cyc_sa_2',
          moduleId,
          questionNumber: 7,
          promptVi:
            'Một hạt có $|q| = 1{,}60 \\times 10^{-19}\\,\\text{C}$ bắt đầu với động năng $K_0 = 100\\,\\text{keV}$ và đi qua khe tăng tốc đồng bộ ($\phi = 0^\\circ$, $U = 50\\,\\text{kV}$) tổng cộng $6$ lần vượt khe (tương ứng $3$ vòng nguyên). Động năng của hạt sau $6$ lần qua khe bằng bao nhiêu $\\text{keV}$?',
          expectedValue: 400,
          unit: 'keV',
          tolerance: 1,
          explanationVi:
            'Mỗi lần qua khe động năng tăng thêm $\\Delta K = |q|U = 50\\,\\text{keV}$. Sau $6$ lần qua khe: $K_6 = K_0 + 6|q|U = 100 + 6 \\times 50 = 400\\,\\text{keV}$.',
        },
        {
          id: 'cp_cyc_sa_3',
          moduleId,
          questionNumber: 8,
          promptVi:
            'Nếu hạt có $|q| = 2{,}0\\,\\text{C}$, $m = 1{,}0\\,\\text{kg}$ chuyển động trong Cyclotron mô hình hóa với $B = 2{,}0\\,\\text{T}$ và tốc độ tức thời $v = 6{,}0\\,\\text{m/s}$, bán kính quỹ đạo nửa đường tròn $r = \\frac{mv}{|q|B}$ bằng bao nhiêu mét ($\\text{m}$)?',
          expectedValue: 1.5,
          unit: 'm',
          tolerance: 0.02,
          explanationVi:
            '$r = \\frac{mv}{|q|B} = \\frac{1{,}0 \\times 6{,}0}{2{,}0 \\times 2{,}0} = 1{,}5\\,\\text{m}$.',
        },
      ],
    };
  }

  // Module 4: problem_g12_charged_particle_uniform_magnetic_field
  const magRef = calculateProblemMagneticFieldParticle({
    chargeCoulombs: 1.6e-19,
    massKg: 1.67e-27,
    magneticFieldTesla: 0.5,
    initialSpeedMps: 4.0e6,
    pitchAngleDeg: 90,
  });
  const rRefCm = (magRef.gyroradiusMeters ?? 0.0835) * 100;

  return {
    moduleId,
    totalQuestionCount: 8,
    modeA: [
      {
        id: 'cp_mf_mcq_1',
        moduleId,
        questionNumber: 1,
        promptVi:
          'Một hạt mang điện tích $q$ chuyển động với vận tốc $\\vec{v}$ hợp với cảm ứng từ $\\vec{B}$ của từ trường đều một góc $\\alpha$. Biểu thức độ lớn lực từ Lorentz tác dụng lên hạt là:',
        options: [
          { id: 'A', textVi: '$|\\vec{F}_B| = |q|vB\\sin\\alpha$' },
          { id: 'B', textVi: '$|\\vec{F}_B| = |q|vB\\cos\\alpha$' },
          { id: 'C', textVi: '$|\\vec{F}_B| = |q|vB\\tan\\alpha$' },
          { id: 'D', textVi: '$|\\vec{F}_B| = \\frac{|q|v}{B\\sin\\alpha}$' },
        ],
        correctOptionId: 'A',
        explanationVi:
          'Từ định nghĩa tích có hướng $\\vec{F}_B = q(\\vec{v} \\times \\vec{B})$, độ lớn của lực Lorentz là $|\\vec{F}_B| = |q|vB\\sin\\alpha$ với $\\alpha = (\\vec{v}, \\vec{B})$.',
      },
      {
        id: 'cp_mf_mcq_2',
        moduleId,
        questionNumber: 2,
        promptVi:
          'Khi một hạt mang điện bay vào từ trường đều $\\vec{B}$ với góc hợp bởi $\\vec{v}$ và $\\vec{B}$ là $\\alpha$ thỏa mãn $0^\\circ < \\alpha < 90^\\circ$ (bỏ qua trọng lực), quỹ đạo của hạt trong không gian 3 chiều là:',
        options: [
          {
            id: 'A',
            textVi:
              'Đường xoắn ốc (Helix) có bán kính $r = \\frac{mv\\sin\\alpha}{|q|B}$ và bước xoắn $p = \\frac{2\\pi mv\\cos\\alpha}{|q|B}$.',
          },
          {
            id: 'B',
            textVi: 'Đường tròn phẳng có bán kính $r = \\frac{mv}{|q|B}$.',
          },
          { id: 'C', textVi: 'Đường parabol nằm trong mặt phẳng chứa $\\vec{v}$ và $\\vec{B}$.' },
          { id: 'D', textVi: 'Đường thẳng đều dọc theo $\\vec{B}$.' },
        ],
        correctOptionId: 'A',
        explanationVi:
          'Phân tích $\\vec{v} = \\vec{v}_\\parallel + \\vec{v}_\\perp$: thành phần $v_\\parallel = v\\cos\\alpha$ dọc theo $\\vec{B}$ không chịu lực từ nên chuyển động thẳng đều; thành phần $v_\\perp = v\\sin\\alpha \\perp \\vec{B}$ gây chuyển động tròn đều bán kính $r = \\frac{mv\\sin\\alpha}{|q|B}$. Tổng hợp hai chuyển động tạo thành đường xoắn ốc bước $p = v_\\parallel T$.',
      },
      {
        id: 'cp_mf_mcq_3',
        moduleId,
        questionNumber: 3,
        promptVi:
          'Tại sao động năng $K$ và tốc độ $v = |\\vec{v}|$ của hạt mang điện chuyển động trong từ trường đều thuần túy ($\\vec{E} = \\vec{0}$) luôn được bảo toàn không đổi theo thời gian?',
        options: [
          {
            id: 'A',
            textVi:
              'Vì lực Lorentz $\\vec{F}_B = q(\\vec{v} \\times \\vec{B})$ luôn vuông góc với vectơ vận tốc tức thời $\\vec{v}$ nên công suất tức thời $P = \\vec{F}_B \\cdot \\vec{v} = 0$.',
          },
          {
            id: 'B',
            textVi: 'Vì độ lớn lực Lorentz luôn bằng $0$ ở mọi góc bắn.',
          },
          {
            id: 'C',
            textVi: 'Vì vectơ vận tốc $\\vec{v}$ không đổi cả về hướng lẫn độ lớn.',
          },
          {
            id: 'D',
            textVi: 'Vì từ trường chỉ tác dụng lên các hạt trung hòa về điện.',
          },
        ],
        correctOptionId: 'A',
        explanationVi:
          'Do tính chất của tích có hướng, $\\vec{F}_B \\perp \\vec{v}$ tại mọi thời điểm. Công suất của lực từ là $P_B = \\vec{F}_B \\cdot \\vec{v} = 0 \\implies dK = 0 \\implies K = \\text{const}$ và $|\\vec{v}| = \\text{const}$.',
      },
    ],
    modeB: [
      {
        id: 'cp_mf_tf_1',
        moduleId,
        questionNumber: 4,
        stemVi:
          'Một hạt proton ($q = +1{,}60 \\times 10^{-19}\\,\\text{C}$, $m = 1{,}67 \\times 10^{-27}\\,\\text{kg}$) bay vào từ trường đều $B = 0{,}50\\,\\text{T}$ với tốc độ $v = 4{,}0 \\times 10^6\\,\\text{m/s}$ theo phương vuông góc với các đường sức từ ($\\alpha = 90^\\circ$).',
        statements: [
          {
            statementId: 'a',
            textVi:
              'Lực Lorentz đóng vai trò là lực hướng tâm làm proton chuyển động tròn đều trong mặt phẳng vuông góc với $\\vec{B}$.',
            isTrue: true,
            explanationVi:
              'Khi $\\alpha = 90^\\circ$, $v_\\parallel = 0$ và $\\vec{F}_B \\perp \\vec{v}, \\vec{F}_B \\perp \\vec{B}$ nên hạt chuyển động tròn đều với $F_B = \\frac{mv^2}{r}$.',
          },
          {
            statementId: 'b',
            textVi:
              'Bán kính quỹ đạo tròn của proton xấp xỉ bằng $r \\approx 8{,}35\\,\\text{cm}$.',
            isTrue: true,
            explanationVi:
              '$r = \\frac{mv}{|q|B} = \\frac{1{,}67 \\times 10^{-27} \\times 4{,}0 \\times 10^6}{1{,}60 \\times 10^{-19} \\times 0{,}50} = 0{,}0835\\,\\text{m} = 8{,}35\\,\\text{cm}$.',
          },
          {
            statementId: 'c',
            textVi:
              'Nếu tăng tốc độ ban đầu của proton lên gấp đôi ($v\' = 8{,}0 \\times 10^6\\,\\text{m/s}$), thì chu kỳ quay một vòng $T$ của nó cũng tăng gấp đôi.',
            isTrue: false,
            explanationVi:
              'Chu kỳ $T = \\frac{2\\pi r}{v} = \\frac{2\\pi m}{|q|B}$ độc lập hoàn toàn với tốc độ $v$. Khi $v$ tăng gấp đôi thì $r$ tăng gấp đôi nhưng $T$ giữ nguyên.',
          },
          {
            statementId: 'd',
            textVi:
              'Nếu thay proton bằng phản hạt có điện tích âm $q\' = -1{,}60 \\times 10^{-19}\\,\\text{C}$ cùng khối lượng và cùng vận tốc đầu, chiều quay của quỹ đạo tròn sẽ đảo ngược.',
            isTrue: true,
            explanationVi:
              'Khi đổi dấu $q \\to -q$, lực hướng tâm $\\vec{F}_B = q(\\vec{v} \\times \\vec{B})$ đổi chiều ngược lại nên tâm quỹ đạo nằm phía đối diện và chiều quay đảo ngược.',
          },
        ],
      },
      {
        id: 'cp_mf_tf_2',
        moduleId,
        questionNumber: 5,
        stemVi:
          'Xét một hạt mang điện tích $q = 1{,}0\\,\\text{C}$, khối lượng $m = 1{,}0\\,\\text{kg}$ bay vào từ trường đều $B = 2{,}0\\,\\text{T}$ với tốc độ $v = 10\\,\\text{m/s}$ dưới góc $\\alpha = 60^\\circ$ so với vectơ $\\vec{B}$.',
        statements: [
          {
            statementId: 'a',
            textVi:
              'Thành phần vận tốc song song với từ trường là $v_\\parallel = v\\cos 60^\\circ = 5{,}0\\,\\text{m/s}$.',
            isTrue: true,
            explanationVi:
              '$v_\\parallel = 10 \\times \\cos 60^\\circ = 10 \\times 0{,}5 = 5{,}0\\,\\text{m/s}$.',
          },
          {
            statementId: 'b',
            textVi:
              'Bán kính mặt trụ của đường xoắn ốc là $r = \\frac{mv\\sin 60^\\circ}{|q|B} = \\frac{5\\sqrt{3}}{2} \\approx 4{,}33\\,\\text{m}$.',
            isTrue: true,
            explanationVi:
              '$r = \\frac{1{,}0 \\times 10 \\times \\sin 60^\\circ}{1{,}0 \\times 2{,}0} = 5 \\times \\frac{\\sqrt{3}}{2} \\approx 4{,}33\\,\\text{m}$.',
          },
          {
            statementId: 'c',
            textVi:
              'Nếu giảm góc bắn xuống $\\alpha = 0^\\circ$ (bay dọc theo đường sức từ), hạt sẽ dừng lại ngay lập tức.',
            isTrue: false,
            explanationVi:
              'Khi $\\alpha = 0^\\circ$, $\\sin 0^\\circ = 0 \\implies \\vec{F}_B = \\vec{0}$, hạt không chịu lực từ và tiếp tục chuyển động thẳng đều với tốc độ $v = 10\\,\\text{m/s}$.',
          },
          {
            statementId: 'd',
            textVi:
              'Bước xoắn ốc (quãng đường dịch chuyển dọc theo $\\vec{B}$ sau một chu kỳ $T = \\pi\\,\\text{s}$) là $p = v_\\parallel T = 5\\pi \\approx 15{,}71\\,\\text{m}$.',
            isTrue: true,
            explanationVi:
              '$T = \\frac{2\\pi m}{|q|B} = \\frac{2\\pi \\times 1}{1 \\times 2} = \\pi\\,\\text{s}$, suy ra $p = v_\\parallel T = 5{,}0 \\times \\pi \\approx 15{,}71\\,\\text{m}$.',
          },
        ],
      },
    ],
    modeC: [
      {
        id: 'cp_mf_sa_1',
        moduleId,
        questionNumber: 6,
        promptVi:
          'Tính bán kính quỹ đạo tròn $r$ của proton ($q = 1{,}60 \\times 10^{-19}\\,\\text{C}$, $m = 1{,}67 \\times 10^{-27}\\,\\text{kg}$) bay vuông góc ($\\alpha = 90^\\circ$) vào từ trường đều $B = 0{,}50\\,\\text{T}$ với tốc độ $v = 4{,}0 \\times 10^6\\,\\text{m/s}$ theo đơn vị centi-mét ($\\text{cm}$).',
        expectedValue: Number(rRefCm.toFixed(2)),
        unit: 'cm',
        tolerance: 0.1,
        explanationVi:
          '$r = \\frac{mv}{|q|B} = \\frac{1{,}67 \\times 10^{-27} \\times 4{,}0 \\times 10^6}{1{,}60 \\times 10^{-19} \\times 0{,}50} = 0{,}0835\\,\\text{m} = 8{,}35\\,\\text{cm}$.',
      },
      {
        id: 'cp_mf_sa_2',
        moduleId,
        questionNumber: 7,
        promptVi:
          'Một hạt có $|q| = 2{,}0\\,\\text{C}$, $m = 1{,}0\\,\\text{kg}$ bay vào từ trường đều $B = 3{,}1416\\,\\text{T} \\approx \\pi\\,\\text{T}$ dưới góc $\\alpha = 60^\\circ$ với tốc độ $v = 8{,}0\\,\\text{m/s}$. Tính bước xoắn ốc $p = v\\cos\\alpha \\cdot \\frac{2\\pi m}{|q|B}$ theo đơn vị mét ($\\text{m}$).',
        expectedValue: 4.0,
        unit: 'm',
        tolerance: 0.05,
        explanationVi:
          'Ta có $T = \\frac{2\\pi m}{|q|B} = \\frac{2\\pi \\times 1{,}0}{2{,}0 \\times \\pi} = 1{,}0\\,\\text{s}$ và $v_\\parallel = v\\cos 60^\\circ = 8{,}0 \\times 0{,}5 = 4{,}0\\,\\text{m/s}$, suy ra bước xoắn $p = v_\\parallel T = 4{,}0\\,\\text{m}$.',
      },
      {
        id: 'cp_mf_sa_3',
        moduleId,
        questionNumber: 8,
        promptVi:
          'Một hạt điện tích $q = 4{,}0\\,\\text{C}$ bay dọc song song theo đường sức từ ($\\alpha = 0^\\circ$) với tốc độ $v = 500\\,\\text{m/s}$ trong từ trường $B = 2{,}5\\,\\text{T}$. Độ lớn lực Lorentz $|\\vec{F}_B|$ tác dụng lên hạt bằng bao nhiêu Newton ($\\text{N}$)?',
        expectedValue: 0,
        unit: 'N',
        tolerance: 1e-6,
        explanationVi:
          'Khi $\\alpha = 0^\\circ$, $\\sin 0^\\circ = 0$ nên $|\\vec{F}_B| = |q|vB\\sin 0^\\circ = 0\\,\\text{N}$.',
      },
    ],
  };
}

export interface ChargedParticleGuidedSolutionData {
  moduleId: ChargedParticleModuleId;
  steps: SlidingRodGuidedStep[];
  commonMistakes: SlidingRodCommonMistake[];
}

export function generateChargedParticleGuidedSolution(
  moduleId: ChargedParticleModuleId,
  params: {
    electricOutput?: ProblemElectricFieldParticleOutput;
    selectorOutput?: ProblemVelocitySelectorOutput;
    cyclotronOutput?: ProblemCyclotronOutput;
    magneticOutput?: ProblemMagneticFieldParticleOutput;
  }
): ChargedParticleGuidedSolutionData {
  if (moduleId === 'problem_g11_charged_particle_uniform_electric_field' && params.electricOutput) {
    const out = params.electricOutput;
    const pt = out.evaluatedPoint;
    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Tóm tắt các đại lượng đã cho (Identify given quantities)',
          contentVi: `Điện tích hạt q = ${out.chargeCoulombs.toExponential(2)} C, khối lượng m = ${out.massKg.toExponential(2)} kg, cường độ điện trường đều E = ${out.electricFieldVpm.toExponential(2)} V/m (${out.fieldDirection === 'downward' ? 'hướng xuống -y' : 'hướng lên +y'}), chiều dài bản tụ L = ${out.plateLengthMeters.toFixed(3)} m, khoảng cách hai bản d = ${out.plateSeparationMeters.toFixed(3)} m.`,
          formulaLatex: `q = ${out.chargeCoulombs.toExponential(2)}\\,\\text{C},\\quad m = ${out.massKg.toExponential(2)}\\,\\text{kg},\\quad E = \\frac{U}{d} = ${out.electricFieldVpm.toFixed(1)}\\,\\text{V/m}`,
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Chọn hệ trục tọa độ Oxy (Choose coordinate axes)',
          contentVi:
            'Chọn gốc tọa độ O tại vị trí hạt bắt đầu vào vùng điện trường, trục Ox nằm ngang dọc theo hai bản tụ (chiều dương sang phải), trục Oy thẳng đứng vuông góc với bản tụ (chiều dương hướng lên trên).',
          formulaLatex: '\\vec{r}_0 = (x_0, y_0, 0),\\quad \\vec{v}_0 = (v_{0x}, v_{0y}, 0)',
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Phân tích các vectơ lực tác dụng (Draw and identify force vectors)',
          contentVi:
            'Trong vùng giữa hai bản tụ, hạt chịu tác dụng của lực điện trường đều F_E = q·E. Khi ra khỏi bản tụ (x > L), E = 0 nên F_E = 0.',
          formulaLatex: `\\vec{F}_E = q\\vec{E} = (0,\\; ${out.electricForceVector.y.toExponential(3)},\\; 0)\\,\\text{N}`,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Viết định luật vật lý chi phối (Write the governing physical law)',
          contentVi:
            'Áp dụng định luật II Newton m·a = F_E kết hợp nguyên lý độc lập của chuyển động theo hai phương vuông góc Ox và Oy:',
          formulaLatex: `a_x = 0,\\qquad a_y = \\frac{qE_y}{m} = ${out.inFieldAccelerationVector.y.toExponential(3)}\\,\\text{m/s}^2`,
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Thiết lập hệ phương trình động học & năng lượng (Set up equations)',
          contentVi:
            'Trong vùng điện trường (0 ≤ t ≤ t_in), chuyển động theo Ox là thẳng đều và theo Oy là biến đổi đều; đồng thời độ biến thiên động năng bằng công của lực điện:',
          formulaLatex:
            'x(t) = x_0 + v_{0x}t,\\quad y(t) = y_0 + v_{0y}t + \\frac{1}{2}a_y t^2,\\quad \\Delta K = W_E = qE_y\\Delta y',
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Thay số chuẩn SI tại thời điểm khảo sát (Substitute numerical values)',
          contentVi: `Thời gian hạt ở trong vùng điện trường là t_in = ${out.timeInFieldSeconds.toExponential(3)} s. Tại thời điểm đang xét t = ${pt.timeSeconds.toExponential(3)} s:`,
          formulaLatex: `v_x(t) = ${pt.vxMps.toExponential(3)}\\,\\text{m/s},\\quad v_y(t) = ${pt.vyMps.toExponential(3)}\\,\\text{m/s},\\quad y(t) = ${pt.yMeters.toExponential(3)}\\,\\text{m}`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Tính toán kết quả cuối cùng khi ra khỏi tụ (Compute final results)',
          contentVi: `Tại mép ra của bản tụ: độ lệch thẳng đứng Δy_exit = ${out.verticalDisplacementAtExitMeters.toExponential(3)} m, tốc độ ló ra v_exit = ${out.exitVelocityMps.speed.toExponential(3)} m/s, góc lệch α_exit = ${out.exitVelocityMps.angleDeg.toFixed(2)}°.`,
          formulaLatex: `\\Delta y_{\\text{exit}} = ${out.verticalDisplacementAtExitMeters.toExponential(3)}\\,\\text{m},\\quad v_{\\text{exit}} = ${out.exitVelocityMps.speed.toExponential(3)}\\,\\text{m/s}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kiểm tra định lý động năng & đơn vị (Verify units & work-energy theorem)',
          contentVi: `Độ biến thiên động năng ΔK = ${out.deltaKineticEnergyAtExitJoules.toExponential(4)} J, công của lực điện W_E = ${out.electricWorkAtExitJoules.toExponential(4)} J. Sai số |ΔK - W_E| = ${Math.abs(out.workEnergyResidualJoules).toExponential(2)} J ≈ 0, nghiệm số và nghiệm giải tích trùng khít.`,
          formulaLatex: '\\Delta K - W_E = 0',
        },
      ],
      commonMistakes: [
        {
          id: 'ef_mistake_sign',
          mistakeTitleVi: 'Xác định sai chiều lệch của hạt mang điện âm (q < 0)',
          whyWrongVi:
            'Học sinh mặc định mọi hạt đều lệch theo chiều đường sức điện E mà quên dấu của điện tích q trong công thức vectơ F_E = q·E.',
          correctPrincipleVi:
            'Hạt dương (q > 0) chịu lực F_E cùng chiều E (lệch về bản âm); hạt âm (q < 0, như electron) chịu lực F_E ngược chiều E (lệch về bản dương).',
        },
        {
          id: 'ef_mistake_circular',
          mistakeTitleVi: 'Nhầm lẫn quỹ đạo trong điện trường đều là cung tròn giống như trong từ trường đều',
          whyWrongVi:
            'Lực điện F_E = q·E có phương chiều cố định trong không gian (không xoay theo vận tốc v như lực Lorentz F_B), nên không phải là lực hướng tâm của chuyển động tròn.',
          correctPrincipleVi:
            'Trong điện trường đều, gia tốc a = qE/m không đổi nên quỹ đạo là nhánh Parabol (tương tự chuyển động ném ngang/ném xiên trong trọng trường).',
        },
      ],
    };
  }

  if (moduleId === 'problem_g12_velocity_selector' && params.selectorOutput) {
    const out = params.selectorOutput;
    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Tóm tắt các đại lượng đã cho (Identify given quantities)',
          contentVi: `Điện tích q = ${out.chargeCoulombs.toExponential(2)} C, khối lượng m = ${out.massKg.toExponential(2)} kg, tốc độ bắn vào v = ${out.initialSpeedMps.toExponential(3)} m/s, điện trường E = ${out.electricFieldVpm.toExponential(2)} V/m, từ trường B = ${out.magneticFieldTesla.toFixed(3)} T.`,
          formulaLatex: `E = ${out.electricFieldVpm.toExponential(2)}\\,\\text{V/m},\\quad B = ${out.magneticFieldTesla.toFixed(3)}\\,\\text{T},\\quad v = ${out.initialSpeedMps.toExponential(3)}\\,\\text{m/s}`,
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Chọn hệ trục tọa độ trực giao Oxyz (Choose 3D coordinate axes)',
          contentVi:
            'Chọn trục +x dọc theo chùm hạt bay vào, trục +y thẳng đứng hướng lên trên, trục +z vuông góc hướng ra ngoài mặt phẳng hình vẽ (⊙).',
          formulaLatex: '\\vec{v}_0 = (v, 0, 0),\\quad \\vec{E} = (0, E_y, 0),\\quad \\vec{B} = (0, 0, B_z)',
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Xác định vectơ lực điện và lực từ (Identify electric & magnetic forces)',
          contentVi:
            'Tại cửa vào, hạt chịu đồng thời lực điện F_E = q·E và lực từ Lorentz F_B = q·(v × B) cùng nằm trên trục Oy:',
          formulaLatex: `F_{Ey} = ${out.entryElectricForceVector.y.toExponential(3)}\\,\\text{N},\\quad F_{By} = ${out.entryMagneticForceVector.y.toExponential(3)}\\,\\text{N}`,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Viết phương trình tổng hợp lực Lorentz (Write total Lorentz force law)',
          contentVi:
            'Hợp lực Lorentz toàn phần tác dụng lên hạt mang điện chuyển động trong trường điện từ vuông góc:',
          formulaLatex: '\\vec{F} = q(\\vec{E} + \\vec{v} \\times \\vec{B}) = \\vec{F}_E + \\vec{F}_B',
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Thiết lập điều kiện cân bằng truyền thẳng (Set up straight-line condition)',
          contentVi:
            'Khi F_E và F_B ngược chiều nhau, điều kiện để hợp lực triệt tiêu F_net = 0 (hạt đi thẳng qua khe lọc) là:',
          formulaLatex: `|q|E = |q|v_{\\text{selected}}B \\implies v_{\\text{selected}} = \\frac{E}{B} = ${out.selectedSpeedMps !== null ? `${out.selectedSpeedMps.toExponential(3)}\\,\\text{m/s}` : '\\text{Không đối kháng}'}`,
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — So sánh tốc độ thực tế v với E/B (Compare v with selected speed)',
          contentVi: `Tại cửa vào, hợp lực theo phương Oy là F_net,y = ${out.entryNetForceVector.y.toExponential(3)} N. Tỉ số v / (E/B) = ${out.speedToSelectedRatio !== null ? out.speedToSelectedRatio.toFixed(3) : 'N/A'}.`,
          formulaLatex: `F_{\\text{net},y} = F_{Ey} + F_{By} = ${out.entryNetForceVector.y.toExponential(3)}\\,\\text{N}`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Tính độ lệch tại khe ra x = L (Compute exit deflection)',
          contentVi: `Sau thời gian bay t = ${out.transitTimeSeconds.toExponential(3)} s, độ lệch tại vị trí khe chắn là Δy_exit = ${out.exitDeflectionMeters.toExponential(3)} m (${out.passesExitAperture ? 'ĐI QUA KHE LỌC THÀNH CÔNG' : 'BỊ CHẮN LẠI HOẶC LỆCH KHỎI KHE'}).`,
          formulaLatex: `\\Delta y_{\\text{exit}} = ${out.exitDeflectionMeters.toExponential(3)}\\,\\text{m}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kiểm tra tính độc lập với q và m (Verify independence of q and m)',
          contentVi:
            'Kiểm tra thứ nguyên: [E]/[B] = (V/m) / (N/(A·m)) = (J/(C·m)) / (N/(C·m/s)) = m/s. Khi hai lực ngược chiều, v = E/B độc lập hoàn toàn với dấu và độ lớn của q cũng như khối lượng m.',
          formulaLatex: '\\left[\\frac{E}{B}\\right] = \\frac{\\text{V/m}}{\\text{T}} = \\text{m/s}',
        },
      ],
      commonMistakes: [
        {
          id: 'vs_mistake_charge_sign',
          mistakeTitleVi: 'Cho rằng đổi dấu điện tích q → -q sẽ làm hạt không còn đi thẳng ở tốc độ v = E/B',
          whyWrongVi:
            'Học sinh chỉ đổi chiều một trong hai lực mà quên rằng cả F_E = q·E và F_B = q·(v × B) đều tỉ lệ bậc nhất với q.',
          correctPrincipleVi:
            'Khi đổi dấu q → -q, cả F_E và F_B đồng thời đảo ngược chiều nên nếu ban đầu chúng cân nhau thì sau khi đổi dấu điện tích chúng vẫn triệt tiêu nhau tại v = E/B.',
        },
        {
          id: 'vs_mistake_same_dir_B',
          mistakeTitleVi: 'Áp dụng máy móc v = E/B ngay cả khi chiều E và B làm hai lực cùng chiều',
          whyWrongVi:
            'Nếu cấu hình chiều E và B khiến F_E và F_B cùng hướng (ví dụ E hướng -y và B hướng +z với v hướng +x), hai lực cộng hưởng chứ không triệt tiêu.',
          correctPrincipleVi:
            'Luôn kiểm tra dấu tích có hướng v × B trước: điều kiện chọn vận tốc chỉ tồn tại khi E và (v × B) ngược chiều nhau.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g12_cyclotron_accelerator' && params.cyclotronOutput) {
    const out = params.cyclotronOutput;
    const rec = out.evaluatedRecord;
    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Tóm tắt các đại lượng đã cho (Identify given quantities)',
          contentVi: `Điện tích hạt q = ${out.chargeCoulombs.toExponential(2)} C, khối lượng m = ${out.massKg.toExponential(2)} kg, cảm ứng từ B = ${out.magneticFieldTesla.toFixed(3)} T, hiệu điện thế khe U = ${out.gapVoltageVolts.toExponential(2)} V, bán kính cực D là R_D = ${out.deeRadiusMeters.toFixed(3)} m.`,
          formulaLatex: `|q| = ${Math.abs(out.chargeCoulombs).toExponential(2)}\\,\\text{C},\\quad m = ${out.massKg.toExponential(2)}\\,\\text{kg},\\quad B = ${out.magneticFieldTesla.toFixed(3)}\\,\\text{T},\\quad U = ${out.gapVoltageVolts.toExponential(2)}\\,\\text{V}`,
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Phân biệt hai miền chuyển động (Separate gap vs. Dee interior)',
          contentVi:
            'Trong Cyclotron có hai vùng vật lý tách biệt: (1) Bên trong hai hộp cực chữ D chỉ có từ trường đều B vuông góc mặt phẳng quỹ đạo; (2) Tại khe hẹp giữa hai cực D có điện trường xoay chiều.',
          formulaLatex: '\\text{Trong cực D: } \\vec{E} = \\vec{0},\\; \\vec{B} = \\text{const};\\qquad \\text{Tại khe: } \\Delta K = |q|U\\cos\\phi',
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Phân tích lực hướng tâm bên trong cực D (Centripetal magnetic force)',
          contentVi:
            'Bên trong mỗi cực D, lực Lorentz F_B = |q|vB đóng vai trò lực hướng tâm giữ hạt chuyển động tròn đều trên nửa đường tròn:',
          formulaLatex: '|q|vB = \\frac{mv^2}{r} \\implies r = \\frac{mv}{|q|B}',
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Thiết lập chu kỳ và tần số đồng bộ Cyclotron (Cyclotron period & frequency)',
          contentVi:
            'Thời gian đi hết một vòng tròn T và tần số cyclotron f_c hoàn toàn không phụ thuộc vào tốc độ v hay bán kính r (trong giới hạn phi tương đối tính v ≪ c):',
          formulaLatex: `T = \\frac{2\\pi m}{|q|B} = ${out.cyclotronPeriodSeconds.toExponential(3)}\\,\\text{s},\\qquad f_c = \\frac{|q|B}{2\\pi m} = ${out.cyclotronFrequencyHz.toExponential(3)}\\,\\text{Hz}`,
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Phương trình tăng động năng qua từng lần vượt khe (Energy gain per gap crossing)',
          contentVi:
            'Mỗi lần hạt vượt qua khe hẹp giữa hai cực D (mỗi nửa chu kỳ T/2), công của lực điện làm động năng biến thiên một lượng:',
          formulaLatex: '\\Delta K_n = |q|U\\cos\\phi_n,\\qquad K_n = K_0 + \\sum_{k=1}^{n} \\Delta K_k',
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Thay số tại lần vượt khe đang khảo sát (Substitute numerical values)',
          contentVi: `Tại nửa vòng thứ n = ${rec.halfTurnIndex} (thời điểm t = ${rec.crossingTimeSeconds.toExponential(3)} s, pha hiệu dụng φ = ${rec.effectivePhaseDeg.toFixed(1)}°):`,
          formulaLatex: `K_{${rec.halfTurnIndex}} = ${rec.kineticEnergyJoules.toExponential(3)}\\,\\text{J},\\quad v_{${rec.halfTurnIndex}} = \\sqrt{\\frac{2K_{${rec.halfTurnIndex}}}{m}} = ${rec.speedMps.toExponential(3)}\\,\\text{m/s}`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Tính bán kính quỹ đạo và động năng cực đại (Compute radius & max energy)',
          contentVi: `Bán kính nửa vòng tròn hiện tại là r = ${rec.orbitRadiusMeters.toFixed(4)} m. Động năng cực đại lý thuyết khi chạm vành R_D = ${out.deeRadiusMeters.toFixed(2)} m là K_max = ${out.theoreticalMaxKineticEnergyJoules.toExponential(3)} J.`,
          formulaLatex: `r_{${rec.halfTurnIndex}} = ${rec.orbitRadiusMeters.toFixed(4)}\\,\\text{m},\\qquad K_{\\max} = \\frac{q^2 B^2 R_D^2}{2m} = ${out.theoreticalMaxKineticEnergyJoules.toExponential(3)}\\,\\text{J}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kiểm tra điều kiện giới hạn phi tương đối tính (Verify non-relativistic regime)',
          contentVi:
            'Kiểm tra v_max ≪ c = 3.0×10^8 m/s. Nếu hạt đạt tốc độ tương đối tính, khối lượng tương đối tính γm tăng làm chu kỳ T tăng và mất đồng bộ với tần số cố định f_osc (khi đó phải chuyển sang Synchrocyclotron hoặc Synchrotron).',
          formulaLatex: 'v \\ll c \\implies \\gamma = \\frac{1}{\\sqrt{1 - v^2/c^2}} \\approx 1',
        },
      ],
      commonMistakes: [
        {
          id: 'cyc_mistake_double_count',
          mistakeTitleVi: 'Nhầm lẫn giữa 1 lần qua khe (ΔK = |q|U) và 1 vòng quay trọn vẹn (2 lần qua khe, ΔK = 2|q|U)',
          whyWrongVi:
            'Học sinh thường nhân nhầm số vòng quay N với |q|U thay vì 2N|q|U, hoặc ngược lại tính 2|q|U cho một lần vượt khe đơn lẻ.',
          correctPrincipleVi:
            'Mỗi lần vượt khe đơn lẻ cung cấp tối đa ΔK_1_khe = |q|U. Một chu kỳ/vòng quay đầy đủ gồm 2 nửa vòng nên hạt đi qua khe 2 lần, nhận ΔK_1_vòng = 2|q|U.',
        },
        {
          id: 'cyc_mistake_magnetic_work',
          mistakeTitleVi: 'Cho rằng từ trường B trực tiếp làm tăng tốc độ của hạt bên trong cực D',
          whyWrongVi:
            'Thấy tốc độ cực đại v_max = |q|B·R_D/m phụ thuộc vào B nên tưởng lực từ sinh công tăng tốc hạt.',
          correctPrincipleVi:
            'Lực từ luôn vuông góc với vận tốc nên công bằng 0. Từ trường B lớn hơn chỉ giúp giữ hạt ở bán kính nhỏ hơn để hạt có thể đi qua khe điện trường nhiều lần hơn trước khi chạm vành R_D.',
        },
      ],
    };
  }

  // Default / Module 4: problem_g12_charged_particle_uniform_magnetic_field
  const out =
    params.magneticOutput ??
    calculateProblemMagneticFieldParticle({
      chargeCoulombs: 1.6e-19,
      massKg: 1.67e-27,
      magneticFieldTesla: 0.5,
      initialSpeedMps: 4.0e6,
      pitchAngleDeg: 90,
    });
  return {
    moduleId: 'problem_g12_charged_particle_uniform_magnetic_field',
    steps: [
      {
        stepNumber: 1,
        titleVi: 'Bước 1 — Tóm tắt các đại lượng đã cho (Identify given quantities)',
        contentVi: `Điện tích q = ${out.chargeCoulombs.toExponential(2)} C, khối lượng m = ${out.massKg.toExponential(2)} kg, cảm ứng từ B = ${out.magneticFieldTesla.toFixed(3)} T, tốc độ ban đầu v = ${out.initialSpeedMps.toExponential(3)} m/s, góc bắn α = (v, B) = ${out.pitchAngleDeg.toFixed(1)}°.`,
        formulaLatex: `q = ${out.chargeCoulombs.toExponential(2)}\\,\\text{C},\\quad m = ${out.massKg.toExponential(2)}\\,\\text{kg},\\quad B = ${out.magneticFieldTesla.toFixed(3)}\\,\\text{T},\\quad \\alpha = ${out.pitchAngleDeg.toFixed(1)}^\\circ`,
      },
      {
        stepNumber: 2,
        titleVi: 'Bước 2 — Phân tích vận tốc theo phương song song và vuông góc với B (Decompose velocity)',
        contentVi:
          'Tách vectơ vận tốc v thành hai thành phần trực giao: thành phần song song v_∥ dọc theo đường sức từ B và thành phần vuông góc v_⊥ trong mặt phẳng trực giao với B:',
        formulaLatex: `v_\\parallel = v\\cos\\alpha = ${out.vParallelMps.toExponential(3)}\\,\\text{m/s},\\qquad v_\\perp = v\\sin\\alpha = ${out.vPerpendicularMps.toExponential(3)}\\,\\text{m/s}`,
      },
      {
        stepNumber: 3,
        titleVi: 'Bước 3 — Xác định vectơ lực từ Lorentz (Determine Lorentz force vector)',
        contentVi:
          'Áp dụng công thức vectơ F_B = q·(v × B) (quy tắc bàn tay trái hoặc quy tắc tam diện thuận có xét dấu q):',
        formulaLatex: `|\\vec{F}_B| = |q|vB\\sin\\alpha = ${out.magneticForceMagnitudeNewtons.toExponential(3)}\\,\\text{N}`,
      },
      {
        stepNumber: 4,
        titleVi: 'Bước 4 — Viết phương trình động lực học trong mặt phẳng vuông góc với B (Governing law)',
        contentVi:
          'Thành phần v_∥ không chịu lực từ nên giữ nguyên không đổi. Trong mặt phẳng vuông góc với B, lực Lorentz đóng vai trò lực hướng tâm:',
        formulaLatex: '|q|v_\\perp B = \\frac{mv_\\perp^2}{r} \\implies r = \\frac{mv\\sin\\alpha}{|q|B}',
      },
      {
        stepNumber: 5,
        titleVi: 'Bước 5 — Thiết lập công thức chu kỳ, tần số và bước xoắn (Period, frequency & pitch)',
        contentVi:
          'Chu kỳ quay một vòng T và bước xoắn ốc p dọc theo đường sức từ được xác định bởi:',
        formulaLatex: 'T = \\frac{2\\pi m}{|q|B},\\qquad f = \\frac{|q|B}{2\\pi m},\\qquad p = v_\\parallel T = \\frac{2\\pi m v\\cos\\alpha}{|q|B}',
      },
      {
        stepNumber: 6,
        titleVi: 'Bước 6 — Thay số chuẩn SI (Substitute numerical values)',
        contentVi: `Với bộ thông số đang chạy, dạng quỹ đạo là: ${out.trajectoryType === 'circular' ? 'Đường tròn phẳng (α = 90°)' : out.trajectoryType === 'helical' ? 'Đường xoắn ốc 3D (0° < α < 90°)' : 'Đường thẳng đều (sin α = 0)'}.`,
        formulaLatex: `r = ${out.gyroradiusMeters !== null ? `${out.gyroradiusMeters.toExponential(3)}\\,\\text{m}` : '\\infty'},\\quad T = ${out.cyclotronPeriodSeconds !== null ? `${out.cyclotronPeriodSeconds.toExponential(3)}\\,\\text{s}` : '\\infty'},\\quad p = ${out.helixPitchMeters !== null ? `${out.helixPitchMeters.toExponential(3)}\\,\\text{m}` : '0'}`,
      },
      {
        stepNumber: 7,
        titleVi: 'Bước 7 — Kết quả động năng và công của lực từ (Compute kinetic energy & magnetic work)',
        contentVi: `Vì F_B ⊥ v tại mọi điểm nên công của lực từ W_B = 0 J, động năng của hạt hoàn toàn không đổi K = ${out.constantKineticEnergyJoules.toExponential(3)} J.`,
        formulaLatex: `W_B = 0\\,\\text{J},\\qquad K(t) = \\frac{1}{2}mv^2 = ${out.constantKineticEnergyJoules.toExponential(3)}\\,\\text{J} = \\text{const}`,
      },
      {
        stepNumber: 8,
        titleVi: 'Bước 8 — Kiểm tra tính bảo toàn tốc độ của bộ giải số (Verify numerical speed conservation)',
        contentVi: `Độ lệch tốc độ tương đối cực đại trên toàn bộ quỹ đạo tích phân là Δv/v = ${out.maxSpeedDriftFraction.toExponential(2)} ≈ 0 (bảo toàn chính xác đến cấp máy tính).`,
        formulaLatex: '\\frac{|\\vec{v}(t)| - v_0}{v_0} \\approx 0',
      },
    ],
    commonMistakes: [
      {
        id: 'mf_mistake_period_velocity',
        mistakeTitleVi: 'Tưởng rằng chu kỳ quay T phụ thuộc vào tốc độ v của hạt',
        whyWrongVi:
          'Học sinh nhìn T = 2πr/v và kết luận khi v thay đổi thì T thay đổi mà quên rằng bán kính r = mv/(|q|B) cũng tỉ lệ thuận với v.',
        correctPrincipleVi:
          'Sau khi rút gọn v, chu kỳ T = 2πm/(|q|B) chỉ phụ thuộc vào tỉ số khối lượng - điện tích (m/|q|) và cảm ứng từ B, hoàn toàn độc lập với tốc độ v.',
      },
      {
        id: 'mf_mistake_angle_helix',
        mistakeTitleVi: 'Hoán đổi nhầm sin α và cos α giữa công thức bán kính r và bước xoắn p',
        whyWrongVi:
          'Không tách rõ thành phần nào vuông góc với B (gây lực Lorentz) và thành phần nào song song với B (gây chuyển động tịnh tiến dọc trục).',
        correctPrincipleVi:
          'Với α là góc giữa v và B: v_⊥ = v·sin α quyết định bán kính r = mv·sin α/(|q|B); còn v_∥ = v·cos α quyết định bước xoắn p = v·cos α · T.',
      },
    ],
  };
}

// ============================================================================
// THPTQG PROBLEM LAB — SHARED AC CIRCUITS & ELECTROMAGNETIC APPLICATIONS ENGINE
// Modules:
//   1. problem_g12_series_rlc_circuit
//   2. problem_g12_electrical_resonance
//   3. problem_g12_ac_power_power_factor
//   4. problem_g12_transformer_power_transmission
//   5. problem_g12_ac_generator
// ============================================================================

export type ACProblemModuleId =
  | 'problem_g12_series_rlc_circuit'
  | 'problem_g12_electrical_resonance'
  | 'problem_g12_ac_power_power_factor'
  | 'problem_g12_transformer_power_transmission'
  | 'problem_g12_ac_generator';

/**
 * Shared Utility 1: Angular frequency ω = 2πf (rad/s)
 * Guards against zero, negative, or non-finite frequency f.
 */
export function calculateAngularFrequency(frequencyHz: number): number {
  const safeF =
    Number.isFinite(frequencyHz) && frequencyHz > 0
      ? clampValue(frequencyHz, 1e-4, 1e7)
      : 50;
  return 2 * Math.PI * safeF;
}

/**
 * Shared Utility 2: Inductive reactance X_L = ωL (Ω)
 * Supports L >= 0 (L = 0 represents no inductor in series, X_L = 0 Ω).
 */
export function calculateInductiveReactance(
  inductanceHenries: number,
  omegaRadPerSec: number
): number {
  if (!Number.isFinite(inductanceHenries) || inductanceHenries <= 0) {
    return 0;
  }
  const safeL = clampValue(inductanceHenries, 0, 1e4);
  const safeOmega =
    Number.isFinite(omegaRadPerSec) && omegaRadPerSec > 0
      ? clampValue(omegaRadPerSec, 1e-4, 2 * Math.PI * 1e7)
      : 2 * Math.PI * 50;
  return safeOmega * safeL;
}

/**
 * Shared Utility 3: Capacitive reactance X_C = 1 / (ωC) (Ω)
 * When C <= 0 or non-finite, clamps C to a safe positive value (or returns 0 if bypassCapacitor = true).
 */
export function calculateCapacitiveReactance(
  capacitanceFarads: number,
  omegaRadPerSec: number,
  bypassWhenZero = false
): number {
  if (bypassWhenZero && (!Number.isFinite(capacitanceFarads) || capacitanceFarads <= 0)) {
    return 0;
  }
  const safeC =
    Number.isFinite(capacitanceFarads) && capacitanceFarads > 0
      ? clampValue(capacitanceFarads, 1e-12, 10)
      : 100e-6 / Math.PI;
  const safeOmega =
    Number.isFinite(omegaRadPerSec) && omegaRadPerSec > 0
      ? clampValue(omegaRadPerSec, 1e-4, 2 * Math.PI * 1e7)
      : 2 * Math.PI * 50;
  return 1 / (safeOmega * safeC);
}

/**
 * Shared Utility 4: Series RLC Impedance Z = sqrt(R² + (X_L - X_C)²) (Ω)
 */
export function calculateSeriesRLCImpedance(
  resistanceOhms: number,
  inductiveReactanceOhms: number,
  capacitiveReactanceOhms: number
): number {
  const safeR =
    Number.isFinite(resistanceOhms) && resistanceOhms >= 0
      ? clampValue(resistanceOhms, 0, 1e7)
      : 100;
  const safeXL =
    Number.isFinite(inductiveReactanceOhms) && inductiveReactanceOhms >= 0
      ? inductiveReactanceOhms
      : 0;
  const safeXC =
    Number.isFinite(capacitiveReactanceOhms) && capacitiveReactanceOhms >= 0
      ? capacitiveReactanceOhms
      : 0;
  const zRaw = Math.hypot(safeR, safeXL - safeXC);
  return Math.max(1e-6, zRaw);
}

/**
 * Shared Utility 5: Phase angle φ = φ_u - φ_i = atan2(X_L - X_C, R)
 * Sign convention:
 *   u(t) = U_max * cos(ωt + φ_u)
 *   i(t) = I_max * cos(ωt + φ_u - φ)
 *   + φ > 0 (X_L > X_C, inductive): voltage leads current by φ (current lags voltage).
 *   + φ < 0 (X_L < X_C, capacitive): voltage lags current by |φ| (current leads voltage).
 *   + φ = 0 (X_L = X_C, resonant / pure resistive): voltage and current are in phase.
 */
export interface ACPhaseAngleResult {
  phaseRad: number;
  phaseDeg: number;
  tanPhi: number;
  cosPhi: number;
  sinPhi: number;
  regime: 'inductive' | 'capacitive' | 'resonant';
}

export function calculatePhaseAngle(
  resistanceOhms: number,
  inductiveReactanceOhms: number,
  capacitiveReactanceOhms: number
): ACPhaseAngleResult {
  const safeR =
    Number.isFinite(resistanceOhms) && resistanceOhms >= 0
      ? clampValue(resistanceOhms, 0, 1e7)
      : 100;
  const safeXL = Number.isFinite(inductiveReactanceOhms) ? Math.max(0, inductiveReactanceOhms) : 0;
  const safeXC = Number.isFinite(capacitiveReactanceOhms) ? Math.max(0, capacitiveReactanceOhms) : 0;
  const netX = safeXL - safeXC;
  const Z = calculateSeriesRLCImpedance(safeR, safeXL, safeXC);
  const phaseRad = Math.atan2(netX, safeR);
  const phaseDeg = (phaseRad * 180) / Math.PI;
  const tanPhi = safeR > 1e-9 ? netX / safeR : netX >= 0 ? 1e9 : -1e9;
  const cosPhi = clampValue(safeR / Z, 0, 1);
  const sinPhi = clampValue(netX / Z, -1, 1);
  const regime: ACPhaseAngleResult['regime'] =
    Math.abs(netX) <= Math.max(1e-6, 1e-3 * safeR)
      ? 'resonant'
      : netX > 0
        ? 'inductive'
        : 'capacitive';
  return {
    phaseRad,
    phaseDeg,
    tanPhi,
    cosPhi,
    sinPhi,
    regime,
  };
}

/**
 * Shared Utility 6: RMS current I = U / Z (A)
 */
export function calculateRMSCurrent(rmsVoltageV: number, impedanceOhms: number): number {
  const safeU =
    Number.isFinite(rmsVoltageV) && rmsVoltageV >= 0
      ? clampValue(rmsVoltageV, 0, 1e7)
      : 220;
  const safeZ =
    Number.isFinite(impedanceOhms) && impedanceOhms > 0
      ? Math.max(1e-6, impedanceOhms)
      : 100;
  return safeU / safeZ;
}

/**
 * Shared Utility 7: AC Power (Active P, Signed Reactive Q, Apparent S)
 * Convention:
 *   P = U * I * cos(φ)  (W)
 *   Q = U * I * sin(φ)  (var) -> Q > 0 for inductive (φ > 0), Q < 0 for capacitive (φ < 0), Q = 0 for resistive (φ = 0)
 *   S = U * I           (VA)
 *   Identity verified: S² = P² + Q²
 */
export interface ACPowerSummary {
  activePowerWatts: number;
  reactivePowerVar: number;
  apparentPowerVA: number;
  powerFactorCosPhi: number;
  sinPhi: number;
  powerTriangleResidual: number; // |S - sqrt(P² + Q²)|
}

export function calculateACPower(
  rmsVoltageV: number,
  rmsCurrentAmps: number,
  cosPhiInput: number,
  signedSinPhiOptional?: number
): ACPowerSummary {
  const U =
    Number.isFinite(rmsVoltageV) && rmsVoltageV >= 0
      ? clampValue(rmsVoltageV, 0, 1e7)
      : 0;
  const I =
    Number.isFinite(rmsCurrentAmps) && rmsCurrentAmps >= 0
      ? clampValue(rmsCurrentAmps, 0, 1e7)
      : 0;
  const cosPhi = Number.isFinite(cosPhiInput)
    ? clampValue(cosPhiInput, 0, 1)
    : 1;
  const sinPhiMag = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
  const sinPhi =
    signedSinPhiOptional !== undefined && Number.isFinite(signedSinPhiOptional)
      ? clampValue(signedSinPhiOptional, -1, 1)
      : sinPhiMag;

  const S = U * I;
  const P = S * cosPhi;
  const Q = S * sinPhi;
  const powerTriangleResidual = Math.abs(S - Math.hypot(P, Q));

  return {
    activePowerWatts: P,
    reactivePowerVar: Q,
    apparentPowerVA: S,
    powerFactorCosPhi: cosPhi,
    sinPhi,
    powerTriangleResidual,
  };
}

// ============================================================================
// MODULE 1 SOLVER: SERIES RLC CIRCUIT (problem_g12_series_rlc_circuit)
// ============================================================================

export type SeriesRLCScenarioId =
  | 'rlc_inductive_standard'
  | 'rlc_capacitive_dominant'
  | 'rlc_resonance_matched'
  | 'rlc_pure_resistive'
  | 'rlc_high_q_overvoltage';

export interface ProblemSeriesRLCInput {
  scenarioId?: SeriesRLCScenarioId;
  rmsVoltageV?: number; // U (V)
  frequencyHz?: number; // f (Hz)
  resistanceOhms: number; // R (Ω)
  inductanceHenries: number; // L (H, >= 0)
  capacitanceFarads: number; // C (F, >= 0; 0 means capacitor bypassed)
  bypassCapacitor?: boolean;
  voltagePhaseRad?: number; // φ_u (rad, default 0)
  evaluatedTimeSeconds?: number; // t (s)
  timeScaleMultiplier?: number; // 0.25 .. 2.0
}

export interface SeriesRLCWaveformPoint {
  timeSeconds: number;
  timeMs: number;
  angleDeg: number;
  uSourceV: number;
  iCircuitAmps: number;
  uResistorV: number;
  uInductorV: number;
  uCapacitorV: number;
  instantaneousPowerW: number;
}

export interface ProblemSeriesRLCOutput {
  isInputValid: boolean;
  scenarioId: SeriesRLCScenarioId;
  rmsVoltageV: number;
  peakVoltageV: number;
  frequencyHz: number;
  periodSeconds: number;
  angularFrequencyRadPerSec: number;
  resistanceOhms: number;
  inductanceHenries: number;
  capacitanceFarads: number;
  inductiveReactanceOhms: number;
  capacitiveReactanceOhms: number;
  netReactanceOhms: number;
  impedanceOhms: number;
  rmsCurrentAmps: number;
  peakCurrentAmps: number;
  phaseRad: number;
  phaseDeg: number;
  tanPhi: number;
  powerFactorCosPhi: number;
  sinPhi: number;
  regime: 'inductive' | 'capacitive' | 'resonant';
  rmsVoltageResistorV: number;
  rmsVoltageInductorV: number;
  rmsVoltageCapacitorV: number;
  peakVoltageResistorV: number;
  peakVoltageInductorV: number;
  peakVoltageCapacitorV: number;
  phasorVoltageSumV: number; // sqrt(U_R² + (U_L - U_C)²)
  phasorVoltageResidualV: number; // |U - sqrt(U_R² + (U_L - U_C)²)|
  activePowerWatts: number;
  reactivePowerVar: number;
  apparentPowerVA: number;
  evaluatedPoint: SeriesRLCWaveformPoint;
  waveform: SeriesRLCWaveformPoint[];
}

export function calculateProblemSeriesRLCCircuit(
  input: ProblemSeriesRLCInput
): ProblemSeriesRLCOutput {
  const isRValid = Number.isFinite(input.resistanceOhms) && input.resistanceOhms > 0;
  const isLValid = Number.isFinite(input.inductanceHenries) && input.inductanceHenries >= 0;
  const isCValid = Number.isFinite(input.capacitanceFarads) && input.capacitanceFarads >= 0;
  const isUValid =
    input.rmsVoltageV === undefined ||
    (Number.isFinite(input.rmsVoltageV) && input.rmsVoltageV > 0);
  const isFValid =
    input.frequencyHz === undefined ||
    (Number.isFinite(input.frequencyHz) && input.frequencyHz > 0);

  const isInputValid = isRValid && isLValid && isCValid && isUValid && isFValid;

  const scenarioId = input.scenarioId ?? 'rlc_inductive_standard';
  const U =
    input.rmsVoltageV !== undefined && isUValid
      ? clampValue(input.rmsVoltageV, 1, 10000)
      : 200;
  const f =
    input.frequencyHz !== undefined && isFValid
      ? clampValue(input.frequencyHz, 1, 10000)
      : 50;
  const R = isRValid ? clampValue(input.resistanceOhms, 0.5, 100000) : 100;
  const L = isLValid ? clampValue(input.inductanceHenries, 0, 100) : 0.63661977; // ~200 Ω at 50 Hz
  const bypassC = Boolean(input.bypassCapacitor) || input.capacitanceFarads === 0;
  const C = bypassC
    ? 0
    : isCValid && input.capacitanceFarads > 0
      ? clampValue(input.capacitanceFarads, 1e-12, 1)
      : 31.8309886e-6; // ~100 Ω at 50 Hz

  const omega = calculateAngularFrequency(f);
  const periodSeconds = 1 / f;
  const XL = calculateInductiveReactance(L, omega);
  const XC = calculateCapacitiveReactance(C, omega, bypassC);
  const netReactanceOhms = XL - XC;
  const Z = calculateSeriesRLCImpedance(R, XL, XC);
  const phase = calculatePhaseAngle(R, XL, XC);
  const I = calculateRMSCurrent(U, Z);

  const U0 = U * Math.SQRT2;
  const I0 = I * Math.SQRT2;

  const UR = I * R;
  const UL = I * XL;
  const UC = I * XC;

  const phasorVoltageSumV = Math.hypot(UR, UL - UC);
  const phasorVoltageResidualV = Math.abs(U - phasorVoltageSumV);
  const power = calculateACPower(U, I, phase.cosPhi, phase.sinPhi);

  const phiU = Number.isFinite(input.voltagePhaseRad) ? (input.voltagePhaseRad as number) : 0;
  const phiI = phiU - phase.phaseRad;

  const evalPointAt = (tSec: number): SeriesRLCWaveformPoint => {
    const wt = omega * tSec;
    const uSourceV = U0 * Math.cos(wt + phiU);
    const iCircuitAmps = I0 * Math.cos(wt + phiI);
    const uResistorV = UR * Math.SQRT2 * Math.cos(wt + phiI);
    const uInductorV = UL * Math.SQRT2 * Math.cos(wt + phiI + Math.PI / 2);
    const uCapacitorV = UC * Math.SQRT2 * Math.cos(wt + phiI - Math.PI / 2);
    return {
      timeSeconds: tSec,
      timeMs: tSec * 1000,
      angleDeg: ((wt * 180) / Math.PI) % 720,
      uSourceV,
      iCircuitAmps,
      uResistorV,
      uInductorV,
      uCapacitorV,
      instantaneousPowerW: uSourceV * iCircuitAmps,
    };
  };

  // Sample 2 full periods (80 points)
  const totalTime = 2 * periodSeconds;
  const steps = 80;
  const waveform: SeriesRLCWaveformPoint[] = [];
  for (let k = 0; k <= steps; k++) {
    const tSec = (k / steps) * totalTime;
    waveform.push(evalPointAt(tSec));
  }

  const evalT =
    input.evaluatedTimeSeconds !== undefined && Number.isFinite(input.evaluatedTimeSeconds)
      ? clampValue(input.evaluatedTimeSeconds, 0, totalTime)
      : 0;
  const evaluatedPoint = evalPointAt(evalT);

  return {
    isInputValid,
    scenarioId,
    rmsVoltageV: U,
    peakVoltageV: U0,
    frequencyHz: f,
    periodSeconds,
    angularFrequencyRadPerSec: omega,
    resistanceOhms: R,
    inductanceHenries: L,
    capacitanceFarads: C,
    inductiveReactanceOhms: XL,
    capacitiveReactanceOhms: XC,
    netReactanceOhms,
    impedanceOhms: Z,
    rmsCurrentAmps: I,
    peakCurrentAmps: I0,
    phaseRad: phase.phaseRad,
    phaseDeg: phase.phaseDeg,
    tanPhi: phase.tanPhi,
    powerFactorCosPhi: phase.cosPhi,
    sinPhi: phase.sinPhi,
    regime: phase.regime,
    rmsVoltageResistorV: UR,
    rmsVoltageInductorV: UL,
    rmsVoltageCapacitorV: UC,
    peakVoltageResistorV: UR * Math.SQRT2,
    peakVoltageInductorV: UL * Math.SQRT2,
    peakVoltageCapacitorV: UC * Math.SQRT2,
    phasorVoltageSumV,
    phasorVoltageResidualV,
    activePowerWatts: power.activePowerWatts,
    reactivePowerVar: power.reactivePowerVar,
    apparentPowerVA: power.apparentPowerVA,
    evaluatedPoint,
    waveform,
  };
}

// ============================================================================
// MODULE 2 SOLVER: ELECTRICAL RESONANCE (problem_g12_electrical_resonance)
// ============================================================================

export interface ElectricalResonanceSweepPoint {
  frequencyHz: number;
  omegaRadPerSec: number;
  inductiveReactanceOhms: number;
  capacitiveReactanceOhms: number;
  impedanceOhms: number;
  rmsCurrentAmps: number;
  rmsCurrentLowROhmsAmps: number; // comparison curve with R_half = R / 2 for sharpness comparison
  rmsCurrentHighROhmsAmps: number; // comparison curve with R_double = 2R
  phaseDeg: number;
  activePowerWatts: number;
  rmsVoltageResistorV: number;
  rmsVoltageInductorV: number;
  rmsVoltageCapacitorV: number;
}

export interface ProblemElectricalResonanceInput {
  rmsVoltageV?: number;
  frequencyHz?: number;
  resistanceOhms: number;
  inductanceHenries: number;
  capacitanceFarads: number;
  evaluatedTimeSeconds?: number;
}

export interface ProblemElectricalResonanceOutput {
  isInputValid: boolean;
  circuitAtCurrentFrequency: ProblemSeriesRLCOutput;
  resonanceAngularFrequencyRadPerSec: number; // ω_0 = 1 / sqrt(LC)
  resonanceFrequencyHz: number; // f_0 = 1 / (2π sqrt(LC))
  isAtResonance: boolean; // |f - f_0| / f_0 < 0.015 or |X_L - X_C| / R < 0.02
  frequencyRatioToResonance: number; // f / f_0
  characteristicReactanceAtResonanceOhms: number; // X_0 = sqrt(L / C)
  qualityFactorQ: number; // Q = X_0 / R = (1/R)*sqrt(L/C)
  minImpedanceAtResonanceOhms: number; // Z_min = R
  maxRmsCurrentAtResonanceAmps: number; // I_max = U / R
  maxActivePowerAtResonanceWatts: number; // P_max = U² / R
  resonantVoltageResistorV: number; // U_R(f_0) = U
  resonantVoltageInductorV: number; // U_L(f_0) = Q * U
  resonantVoltageCapacitorV: number; // U_C(f_0) = Q * U
  exceedsSourceVoltageAtResonance: boolean; // true when Q > 1 (U_L = U_C > U while cancelling in phase)
  frequencySweep: ElectricalResonanceSweepPoint[];
}

export function calculateProblemElectricalResonance(
  input: ProblemElectricalResonanceInput
): ProblemElectricalResonanceOutput {
  const baseCircuit = calculateProblemSeriesRLCCircuit({
    rmsVoltageV: input.rmsVoltageV ?? 200,
    frequencyHz: input.frequencyHz ?? 50,
    resistanceOhms: input.resistanceOhms,
    inductanceHenries: Math.max(1e-5, input.inductanceHenries || 0.318309886),
    capacitanceFarads: Math.max(1e-11, input.capacitanceFarads || 31.8309886e-6),
    evaluatedTimeSeconds: input.evaluatedTimeSeconds ?? 0,
  });

  const L = baseCircuit.inductanceHenries;
  const C = baseCircuit.capacitanceFarads;
  const R = baseCircuit.resistanceOhms;
  const U = baseCircuit.rmsVoltageV;

  const omega0 = 1 / Math.sqrt(L * C);
  const f0 = omega0 / (2 * Math.PI);
  const X0 = Math.sqrt(L / C);
  const Q = X0 / R;
  const Zmin = R;
  const Imax = U / R;
  const Pmax = (U * U) / R;
  const UL_res = Imax * X0;
  const UC_res = Imax * X0;

  const freqRatio = baseCircuit.frequencyHz / f0;
  const isAtResonance =
    Math.abs(baseCircuit.inductiveReactanceOhms - baseCircuit.capacitiveReactanceOhms) <=
      0.025 * R || Math.abs(freqRatio - 1) <= 0.015;

  // Sweep from 0.2 * f0 to 2.2 * f0 (81 points, guaranteed to include exact f0)
  const fMin = Math.max(2, 0.2 * f0);
  const fMax = Math.max(fMin + 20, 2.2 * f0);
  const numPts = 80;
  const rawFreqs: number[] = [f0, baseCircuit.frequencyHz];
  for (let i = 0; i <= numPts; i++) {
    rawFreqs.push(fMin + (i / numPts) * (fMax - fMin));
  }
  const uniqueFreqs = Array.from(
    new Set(rawFreqs.map(v => Number(v.toFixed(4))))
  ).sort((a, b) => a - b);

  const frequencySweep: ElectricalResonanceSweepPoint[] = uniqueFreqs.map(freq => {
    const w = calculateAngularFrequency(freq);
    const xl = calculateInductiveReactance(L, w);
    const xc = calculateCapacitiveReactance(C, w);
    const z = calculateSeriesRLCImpedance(R, xl, xc);
    const zLowR = calculateSeriesRLCImpedance(Math.max(0.5, R * 0.5), xl, xc);
    const zHighR = calculateSeriesRLCImpedance(R * 2, xl, xc);
    const ph = calculatePhaseAngle(R, xl, xc);
    const iRms = calculateRMSCurrent(U, z);
    return {
      frequencyHz: freq,
      omegaRadPerSec: w,
      inductiveReactanceOhms: xl,
      capacitiveReactanceOhms: xc,
      impedanceOhms: z,
      rmsCurrentAmps: iRms,
      rmsCurrentLowROhmsAmps: calculateRMSCurrent(U, zLowR),
      rmsCurrentHighROhmsAmps: calculateRMSCurrent(U, zHighR),
      phaseDeg: ph.phaseDeg,
      activePowerWatts: U * iRms * ph.cosPhi,
      rmsVoltageResistorV: iRms * R,
      rmsVoltageInductorV: iRms * xl,
      rmsVoltageCapacitorV: iRms * xc,
    };
  });

  return {
    isInputValid: baseCircuit.isInputValid,
    circuitAtCurrentFrequency: baseCircuit,
    resonanceAngularFrequencyRadPerSec: omega0,
    resonanceFrequencyHz: f0,
    isAtResonance,
    frequencyRatioToResonance: freqRatio,
    characteristicReactanceAtResonanceOhms: X0,
    qualityFactorQ: Q,
    minImpedanceAtResonanceOhms: Zmin,
    maxRmsCurrentAtResonanceAmps: Imax,
    maxActivePowerAtResonanceWatts: Pmax,
    resonantVoltageResistorV: U,
    resonantVoltageInductorV: UL_res,
    resonantVoltageCapacitorV: UC_res,
    exceedsSourceVoltageAtResonance: Q > 1.0,
    frequencySweep,
  };
}

// ============================================================================
// MODULE 3 SOLVER: AC POWER & POWER FACTOR (problem_g12_ac_power_power_factor)
// ============================================================================

export interface PowerPhaseSweepPoint {
  phaseDeg: number;
  powerFactorCosPhi: number;
  activePowerWatts: number;
  reactivePowerVar: number;
  apparentPowerVA: number;
}

export interface ProblemACPowerInput {
  rmsVoltageV: number; // U (V)
  frequencyHz: number; // f (Hz)
  resistanceOhms: number; // R (Ω)
  inductanceHenries: number; // L (H, >= 0)
  capacitanceFarads: number; // C (F, >= 0; 0 means no series capacitor in load)
  bypassSeriesCapacitor?: boolean;
  targetPowerFactorCosPhi?: number; // cos(φ_target) in [0.70, 1.00]
}

export interface ProblemACPowerOutput {
  isInputValid: boolean;
  rmsVoltageV: number;
  frequencyHz: number;
  angularFrequencyRadPerSec: number;
  resistanceOhms: number;
  inductanceHenries: number;
  capacitanceFarads: number;
  inductiveReactanceOhms: number;
  capacitiveReactanceOhms: number;
  netReactanceOhms: number;
  impedanceOhms: number;
  initialRmsCurrentAmps: number;
  initialPhaseRad: number;
  initialPhaseDeg: number;
  initialPowerFactorCosPhi: number;
  initialSinPhi: number;
  loadType: 'pure_resistive' | 'inductive' | 'capacitive';
  activePowerWatts: number; // P = U * I * cos(φ)
  reactivePowerVar: number; // Q = U * I * sin(φ) (signed: + for inductive, - for capacitive, 0 for resistive)
  apparentPowerVA: number; // S = U * I
  powerTriangleResidualVA: number; // |S - sqrt(P² + Q²)|
  // Parallel capacitor power-factor correction analysis
  targetPowerFactorCosPhi: number;
  isCompensationFeasible: boolean;
  compensationStatusMessageVi: string;
  requiredCompensationReactivePowerVar: number; // Q_c = P * (tan φ_initial - tan φ_target) (>= 0 when feasible)
  requiredParallelCapacitanceFarads: number | null; // C_comp = Q_c / (ω U²), null if not feasible/not needed
  requiredParallelCapacitanceMicroFarads: number | null;
  correctedPhaseDeg: number;
  correctedPowerFactorCosPhi: number;
  correctedReactivePowerVar: number;
  correctedApparentPowerVA: number;
  correctedLineRmsCurrentAmps: number;
  currentReductionPercent: number;
  phaseAngleSweep: PowerPhaseSweepPoint[];
}

export function calculateProblemACPowerAndFactor(
  input: ProblemACPowerInput
): ProblemACPowerOutput {
  const isUValid = Number.isFinite(input.rmsVoltageV) && input.rmsVoltageV > 0;
  const isFValid = Number.isFinite(input.frequencyHz) && input.frequencyHz > 0;
  const isRValid = Number.isFinite(input.resistanceOhms) && input.resistanceOhms > 0;
  const isLValid = Number.isFinite(input.inductanceHenries) && input.inductanceHenries >= 0;
  const isCValid = Number.isFinite(input.capacitanceFarads) && input.capacitanceFarads >= 0;

  const isInputValid = isUValid && isFValid && isRValid && isLValid && isCValid;

  const U = isUValid ? clampValue(input.rmsVoltageV, 1, 100000) : 220;
  const f = isFValid ? clampValue(input.frequencyHz, 1, 10000) : 50;
  const R = isRValid ? clampValue(input.resistanceOhms, 0.5, 100000) : 60;
  const L = isLValid ? clampValue(input.inductanceHenries, 0, 100) : 0.2546479; // X_L = 80 Ω at 50 Hz
  const bypassC = Boolean(input.bypassSeriesCapacitor) || input.capacitanceFarads === 0;
  const C = bypassC
    ? 0
    : isCValid && input.capacitanceFarads > 0
      ? clampValue(input.capacitanceFarads, 1e-12, 1)
      : 0;

  const omega = calculateAngularFrequency(f);
  const XL = calculateInductiveReactance(L, omega);
  const XC = calculateCapacitiveReactance(C, omega, bypassC);
  const netX = XL - XC;
  const Z = calculateSeriesRLCImpedance(R, XL, XC);
  const ph = calculatePhaseAngle(R, XL, XC);
  const I_init = calculateRMSCurrent(U, Z);
  const pwr = calculateACPower(U, I_init, ph.cosPhi, ph.sinPhi);

  const loadType: ProblemACPowerOutput['loadType'] =
    ph.regime === 'resonant'
      ? 'pure_resistive'
      : ph.regime === 'inductive'
        ? 'inductive'
        : 'capacitive';

  const targetCosPhi = clampValue(input.targetPowerFactorCosPhi ?? 0.95, 0.5, 1.0);

  // Parallel capacitor compensation is only physically valid for an inductive load (Q > 0, φ_initial > 0)
  // where target cos(φ_target) > cos(φ_initial) (i.e., tan(φ_initial) > tan(φ_target) >= 0).
  let isCompensationFeasible = false;
  let compensationStatusMessageVi = '';
  let Qc = 0;
  let CcompFarads: number | null = null;
  let correctedPhaseDeg = ph.phaseDeg;
  let correctedCosPhi = ph.cosPhi;
  let correctedQ = pwr.reactivePowerVar;
  let correctedS = pwr.apparentPowerVA;
  let correctedI = I_init;

  if (loadType !== 'inductive') {
    isCompensationFeasible = false;
    compensationStatusMessageVi =
      loadType === 'pure_resistive'
        ? 'Tải thuần trở (cos φ = 1, Q = 0 var): Hệ số công suất đã đạt tối ưu 1.00, không cần mắc thêm tụ bù.'
        : 'Tải có tính dung kháng (Q < 0 var): Mắc thêm tụ điện song song sẽ làm tăng thêm dung kháng, không dùng tụ điện để bù tải dung kháng.';
  } else if (targetCosPhi <= ph.cosPhi + 1e-5) {
    isCompensationFeasible = false;
    compensationStatusMessageVi = `Hệ số công suất hiện tại (cos φ = ${ph.cosPhi.toFixed(3)}) đã lớn hơn hoặc bằng mục tiêu (${targetCosPhi.toFixed(3)}), không cần tụ bù âm.`;
  } else {
    isCompensationFeasible = true;
    const phiTargetRad = Math.acos(clampValue(targetCosPhi, 0, 1));
    const tanPhiInit = Math.tan(ph.phaseRad);
    const tanPhiTarget = Math.tan(phiTargetRad);
    Qc = pwr.activePowerWatts * (tanPhiInit - tanPhiTarget);
    CcompFarads = Qc / (omega * U * U);
    correctedPhaseDeg = (phiTargetRad * 180) / Math.PI;
    correctedCosPhi = targetCosPhi;
    correctedQ = pwr.activePowerWatts * tanPhiTarget;
    correctedS = Math.hypot(pwr.activePowerWatts, correctedQ);
    correctedI = correctedS / U;
    compensationStatusMessageVi = `Bù công suất phản kháng khả thi: Mắc tụ C_bù = ${(CcompFarads * 1e6).toFixed(2)} μF song song với tải để nâng cos φ từ ${ph.cosPhi.toFixed(3)} lên ${targetCosPhi.toFixed(3)}.`;
  }

  const currentReductionPercent =
    I_init > 1e-9 ? Math.max(0, ((I_init - correctedI) / I_init) * 100) : 0;

  // Sweep phase angle φ from -85° to +85° at constant U and impedance magnitude Z
  const phaseAngleSweep: PowerPhaseSweepPoint[] = [];
  for (let deg = -85; deg <= 85; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const cPhi = Math.cos(rad);
    const sPhi = Math.sin(rad);
    const sVA = U * I_init;
    phaseAngleSweep.push({
      phaseDeg: deg,
      powerFactorCosPhi: cPhi,
      activePowerWatts: sVA * cPhi,
      reactivePowerVar: sVA * sPhi,
      apparentPowerVA: sVA,
    });
  }

  return {
    isInputValid,
    rmsVoltageV: U,
    frequencyHz: f,
    angularFrequencyRadPerSec: omega,
    resistanceOhms: R,
    inductanceHenries: L,
    capacitanceFarads: C,
    inductiveReactanceOhms: XL,
    capacitiveReactanceOhms: XC,
    netReactanceOhms: netX,
    impedanceOhms: Z,
    initialRmsCurrentAmps: I_init,
    initialPhaseRad: ph.phaseRad,
    initialPhaseDeg: ph.phaseDeg,
    initialPowerFactorCosPhi: ph.cosPhi,
    initialSinPhi: ph.sinPhi,
    loadType,
    activePowerWatts: pwr.activePowerWatts,
    reactivePowerVar: pwr.reactivePowerVar,
    apparentPowerVA: pwr.apparentPowerVA,
    powerTriangleResidualVA: pwr.powerTriangleResidual,
    targetPowerFactorCosPhi: targetCosPhi,
    isCompensationFeasible,
    compensationStatusMessageVi,
    requiredCompensationReactivePowerVar: Qc,
    requiredParallelCapacitanceFarads: CcompFarads,
    requiredParallelCapacitanceMicroFarads:
      CcompFarads !== null ? CcompFarads * 1e6 : null,
    correctedPhaseDeg,
    correctedPowerFactorCosPhi: correctedCosPhi,
    correctedReactivePowerVar: correctedQ,
    correctedApparentPowerVA: correctedS,
    correctedLineRmsCurrentAmps: correctedI,
    currentReductionPercent,
    phaseAngleSweep,
  };
}

// ============================================================================
// MODULE 4 SOLVER: TRANSFORMER & POWER TRANSMISSION
// (problem_g12_transformer_power_transmission)
// ============================================================================

export interface TransformerRatioSweepPoint {
  turnsRatioK: number; // k = N2 / N1
  secondaryVoltageV: number;
  secondaryCurrentAmps: number;
  primaryCurrentIdealAmps: number;
  primaryCurrentActualAmps: number;
}

export interface TransmissionVoltageSweepPoint {
  transmissionVoltageKv: number;
  lineCurrentAmps: number;
  powerLossKw: number;
  efficiencyDeliveredOverSentPercent: number; // (P_tx - P_loss) / P_tx * 100
  efficiencyFormulaPoverPplusPlossPercent: number; // P / (P + P_loss) * 100
}

export interface ProblemTransformerTransmissionInput {
  // Transformer parameters
  primaryTurnsN1: number;
  secondaryTurnsN2: number;
  primaryRmsVoltageV: number;
  loadResistanceOhms: number;
  loadPowerFactorCosPhi?: number;
  isIdealTransformer?: boolean;
  transformerEfficiencyPercent?: number; // 50..100%
  // Power transmission parameters
  transmittedActivePowerKw: number; // P (kW, sending-end / reference transmitted active power)
  transmissionRmsVoltageKv: number; // U (kV, transmission-side RMS voltage)
  transmissionPowerFactorCosPhi: number; // cos(φ)
  totalLineResistanceOhms: number; // R_line (Ω)
}

export interface ProblemTransformerTransmissionOutput {
  isInputValid: boolean;
  // Transformer results
  primaryTurnsN1: number;
  secondaryTurnsN2: number;
  turnsRatioN2OverN1: number; // k = N2 / N1
  transformerMode: 'step_up' | 'step_down' | 'isolation';
  isIdealTransformer: boolean;
  transformerEfficiencyFraction: number; // η = P2 / P1
  transformerEfficiencyPercent: number;
  primaryRmsVoltageV: number;
  secondaryRmsVoltageV: number; // U2 = U1 * (N2 / N1)
  loadResistanceOhms: number;
  loadPowerFactorCosPhi: number;
  secondaryRmsCurrentAmps: number; // I2 = U2 / R_load
  idealPrimaryRmsCurrentAmps: number; // I1_ideal = I2 * (N2 / N1)
  actualPrimaryRmsCurrentAmps: number; // I1 = P1 / (U1 * cos φ) = I1_ideal / η
  secondaryActivePowerWatts: number; // P2 = U2 * I2 * cos(φ)
  primaryActivePowerWatts: number; // P1 = P2 / η
  transformerCoreAndCopperLossWatts: number; // ΔP_tr = P1 - P2
  // Transmission results (U is explicitly the transmission-side RMS voltage)
  transmittedActivePowerWatts: number;
  transmittedActivePowerKw: number;
  transmissionRmsVoltageVolts: number;
  transmissionRmsVoltageKv: number;
  transmissionPowerFactorCosPhi: number;
  totalLineResistanceOhms: number;
  lineRmsCurrentAmps: number; // I = P / (U * cos φ)
  lineVoltageDropVolts: number; // ΔU = I * R_line
  linePowerLossWatts: number; // P_loss = I² * R_line
  linePowerLossKw: number;
  efficiencyPoverPplusPlossFraction: number; // η = P / (P + P_loss) per Part 7 specification
  efficiencyPoverPplusPlossPercent: number;
  efficiencyDeliveredOverSentPercent: number; // max(0, P - P_loss) / P * 100
  ratioSweep: TransformerRatioSweepPoint[];
  transmissionVoltageSweep: TransmissionVoltageSweepPoint[];
}

export function calculateTransformerOutput(
  input: ProblemTransformerTransmissionInput
): ProblemTransformerTransmissionOutput {
  const isN1Valid = Number.isFinite(input.primaryTurnsN1) && input.primaryTurnsN1 >= 1;
  const isN2Valid = Number.isFinite(input.secondaryTurnsN2) && input.secondaryTurnsN2 >= 1;
  const isU1Valid = Number.isFinite(input.primaryRmsVoltageV) && input.primaryRmsVoltageV > 0;
  const isRloadValid =
    Number.isFinite(input.loadResistanceOhms) && input.loadResistanceOhms > 0;
  const isPtxValid =
    Number.isFinite(input.transmittedActivePowerKw) && input.transmittedActivePowerKw > 0;
  const isUtxValid =
    Number.isFinite(input.transmissionRmsVoltageKv) && input.transmissionRmsVoltageKv > 0;
  const isRlineValid =
    Number.isFinite(input.totalLineResistanceOhms) && input.totalLineResistanceOhms >= 0;

  const isInputValid =
    isN1Valid &&
    isN2Valid &&
    isU1Valid &&
    isRloadValid &&
    isPtxValid &&
    isUtxValid &&
    isRlineValid;

  const N1 = isN1Valid ? Math.round(clampValue(input.primaryTurnsN1, 1, 1e6)) : 500;
  const N2 = isN2Valid ? Math.round(clampValue(input.secondaryTurnsN2, 1, 1e6)) : 2000;
  const U1 = isU1Valid ? clampValue(input.primaryRmsVoltageV, 1, 1e6) : 220;
  const Rload = isRloadValid ? clampValue(input.loadResistanceOhms, 0.5, 1e6) : 100;
  const loadCosPhi = clampValue(input.loadPowerFactorCosPhi ?? 1.0, 0.1, 1.0);

  const isIdeal =
    input.isIdealTransformer !== undefined
      ? input.isIdealTransformer
      : (input.transformerEfficiencyPercent ?? 100) >= 99.999;
  const etaPercent = isIdeal
    ? 100
    : clampValue(input.transformerEfficiencyPercent ?? 95, 50, 100);
  const eta = etaPercent / 100;

  const k = N2 / N1;
  const transformerMode: ProblemTransformerTransmissionOutput['transformerMode'] =
    N2 === N1 ? 'isolation' : N2 > N1 ? 'step_up' : 'step_down';

  const U2 = U1 * k;
  const I2 = U2 / Rload;
  const P2 = U2 * I2 * loadCosPhi;
  const P1 = P2 / eta;
  const dPtr = P1 - P2;
  const I1_ideal = I2 * k;
  const I1_actual = I1_ideal / eta;

  // Transmission calculations
  const P_kw = isPtxValid ? clampValue(input.transmittedActivePowerKw, 1, 1e7) : 1000;
  const P_w = P_kw * 1000;
  const U_kv = isUtxValid ? clampValue(input.transmissionRmsVoltageKv, 0.22, 1000) : 22;
  const U_v = U_kv * 1000;
  const txCosPhi = clampValue(input.transmissionPowerFactorCosPhi || 0.9, 0.1, 1.0);
  const Rline = isRlineValid ? clampValue(input.totalLineResistanceOhms, 0, 10000) : 10;

  const I_line = P_w / (U_v * txCosPhi);
  const dU_line = I_line * Rline;
  const P_loss_w = I_line * I_line * Rline;
  const P_loss_kw = P_loss_w / 1000;

  const etaFormula = P_w / (P_w + P_loss_w);
  const etaDeliveredPct = Math.max(0, ((P_w - P_loss_w) / P_w) * 100);

  // Ratio sweep k from 0.2 to 5.0
  const ratioSweep: TransformerRatioSweepPoint[] = [];
  for (let step = 1; step <= 25; step++) {
    const ratioK = Number((step * 0.2).toFixed(2));
    const u2Step = U1 * ratioK;
    const i2Step = u2Step / Rload;
    const i1IdealStep = i2Step * ratioK;
    ratioSweep.push({
      turnsRatioK: ratioK,
      secondaryVoltageV: u2Step,
      secondaryCurrentAmps: i2Step,
      primaryCurrentIdealAmps: i1IdealStep,
      primaryCurrentActualAmps: i1IdealStep / eta,
    });
  }

  // Transmission voltage sweep from 6 kV to 220 kV
  const voltageKvList = [6, 10, 15, 22, 35, 50, 66, 110, 150, 220];
  if (!voltageKvList.includes(Number(U_kv.toFixed(2)))) {
    voltageKvList.push(Number(U_kv.toFixed(2)));
    voltageKvList.sort((a, b) => a - b);
  }
  const transmissionVoltageSweep: TransmissionVoltageSweepPoint[] = voltageKvList.map(
    kv => {
      const uv = kv * 1000;
      const iL = P_w / (uv * txCosPhi);
      const pLossW = iL * iL * Rline;
      return {
        transmissionVoltageKv: kv,
        lineCurrentAmps: iL,
        powerLossKw: pLossW / 1000,
        efficiencyDeliveredOverSentPercent: Math.max(0, ((P_w - pLossW) / P_w) * 100),
        efficiencyFormulaPoverPplusPlossPercent: (P_w / (P_w + pLossW)) * 100,
      };
    }
  );

  return {
    isInputValid,
    primaryTurnsN1: N1,
    secondaryTurnsN2: N2,
    turnsRatioN2OverN1: k,
    transformerMode,
    isIdealTransformer: isIdeal,
    transformerEfficiencyFraction: eta,
    transformerEfficiencyPercent: etaPercent,
    primaryRmsVoltageV: U1,
    secondaryRmsVoltageV: U2,
    loadResistanceOhms: Rload,
    loadPowerFactorCosPhi: loadCosPhi,
    secondaryRmsCurrentAmps: I2,
    idealPrimaryRmsCurrentAmps: I1_ideal,
    actualPrimaryRmsCurrentAmps: I1_actual,
    secondaryActivePowerWatts: P2,
    primaryActivePowerWatts: P1,
    transformerCoreAndCopperLossWatts: dPtr,
    transmittedActivePowerWatts: P_w,
    transmittedActivePowerKw: P_kw,
    transmissionRmsVoltageVolts: U_v,
    transmissionRmsVoltageKv: U_kv,
    transmissionPowerFactorCosPhi: txCosPhi,
    totalLineResistanceOhms: Rline,
    lineRmsCurrentAmps: I_line,
    lineVoltageDropVolts: dU_line,
    linePowerLossWatts: P_loss_w,
    linePowerLossKw: P_loss_kw,
    efficiencyPoverPplusPlossFraction: etaFormula,
    efficiencyPoverPplusPlossPercent: etaFormula * 100,
    efficiencyDeliveredOverSentPercent: etaDeliveredPct,
    ratioSweep,
    transmissionVoltageSweep,
  };
}

// ============================================================================
// MODULE 5 SOLVER: AC GENERATOR (problem_g12_ac_generator)
// ============================================================================

export type GeneratorRotationDirection = 'counter_clockwise' | 'clockwise';

export interface GeneratorTimePoint {
  timeSeconds: number;
  timeMs: number;
  angleRad: number;
  angleDeg: number;
  magneticFluxWb: number; // Φ(t) = N * B * A * cos(θ(t))
  inducedEmfVolts: number; // e(t) = -dΦ/dt = dir * N * B * A * ω * sin(θ(t))
  numericalMinusDPhiDtVolts: number; // centered finite difference -ΔΦ/Δt
  faradayResidualVolts: number; // |e(t) - (-dΦ/dt)|
  inducedCurrentAmps: number; // i(t) = e(t) / R_load
}

export interface GeneratorOmegaSweepPoint {
  omegaRadPerSec: number;
  rpm: number;
  frequencyHz: number;
  peakEmfVolts: number;
  rmsEmfVolts: number;
}

export interface GeneratorTurnsSweepPoint {
  turnsN: number;
  peakEmfVolts: number;
  rmsEmfVolts: number;
}

export interface ProblemACGeneratorInput {
  turnsN: number; // N (>= 1)
  magneticFieldTesla: number; // B (T, > 0)
  coilAreaM2: number; // A (m², > 0)
  angularVelocityRadPerSec?: number; // ω (rad/s, > 0)
  rotationalSpeedRpm?: number; // n (rev/min; if provided without ω, ω = 2πn/60)
  rotationDirection?: GeneratorRotationDirection; // +1 for counter_clockwise, -1 for clockwise
  initialPhaseRad?: number; // θ_0 (rad)
  loadResistanceOhms?: number; // R_load (Ω)
  evaluatedTimeSeconds?: number; // t (s)
}

export interface ProblemACGeneratorOutput {
  isInputValid: boolean;
  turnsN: number;
  magneticFieldTesla: number;
  coilAreaM2: number;
  angularVelocityRadPerSec: number; // ω (rad/s)
  rotationalSpeedRpm: number; // n = 60 * f (rpm)
  electricalFrequencyHz: number; // f = ω / (2π) (Hz)
  periodSeconds: number; // T = 1 / f (s)
  rotationDirection: GeneratorRotationDirection;
  directionSign: 1 | -1;
  initialPhaseRad: number;
  initialPhaseDeg: number;
  loadResistanceOhms: number;
  peakSingleTurnFluxWb: number; // Φ_1max = B * A (Wb)
  peakTotalFluxLinkageWb: number; // Φ_max = N * B * A (Wb)
  peakEmfVolts: number; // E_max = N * B * A * ω (V)
  rmsEmfVolts: number; // E_rms = E_max / sqrt(2) (V)
  peakCurrentAmps: number; // I_max = E_max / R_load (A)
  rmsCurrentAmps: number; // I_rms = E_rms / R_load (A)
  averageThermalPowerWatts: number; // P = E_rms * I_rms = E_rms² / R_load (W)
  maxFaradayLawNumericalErrorVolts: number; // max |e(t) - (-dΦ/dt)|
  evaluatedPoint: GeneratorTimePoint;
  waveform: GeneratorTimePoint[];
  omegaSweep: GeneratorOmegaSweepPoint[];
  turnsSweep: GeneratorTurnsSweepPoint[];
}

export function calculateACGeneratorOutput(
  input: ProblemACGeneratorInput
): ProblemACGeneratorOutput {
  const isNValid = Number.isFinite(input.turnsN) && input.turnsN >= 1;
  const isBValid = Number.isFinite(input.magneticFieldTesla) && input.magneticFieldTesla > 0;
  const isAValid = Number.isFinite(input.coilAreaM2) && input.coilAreaM2 > 0;
  const hasValidSpeed =
    (input.angularVelocityRadPerSec !== undefined &&
      Number.isFinite(input.angularVelocityRadPerSec) &&
      input.angularVelocityRadPerSec > 0) ||
    (input.rotationalSpeedRpm !== undefined &&
      Number.isFinite(input.rotationalSpeedRpm) &&
      input.rotationalSpeedRpm > 0);

  const isInputValid = isNValid && isBValid && isAValid && hasValidSpeed;

  const N = isNValid ? Math.round(clampValue(input.turnsN, 1, 100000)) : 200;
  const B = isBValid ? clampValue(input.magneticFieldTesla, 0.01, 50) : 0.5;
  const A = isAValid ? clampValue(input.coilAreaM2, 1e-4, 100) : 0.02;

  let omega = 100 * Math.PI; // default 50 Hz
  if (
    input.angularVelocityRadPerSec !== undefined &&
    Number.isFinite(input.angularVelocityRadPerSec) &&
    input.angularVelocityRadPerSec > 0
  ) {
    omega = clampValue(input.angularVelocityRadPerSec, 0.1, 1e5);
  } else if (
    input.rotationalSpeedRpm !== undefined &&
    Number.isFinite(input.rotationalSpeedRpm) &&
    input.rotationalSpeedRpm > 0
  ) {
    const safeRpm = clampValue(input.rotationalSpeedRpm, 1, 1e6);
    omega = (2 * Math.PI * safeRpm) / 60;
  }

  const f = omega / (2 * Math.PI);
  const rpm = f * 60;
  const periodSeconds = 1 / f;

  const rotationDirection: GeneratorRotationDirection =
    input.rotationDirection ?? 'counter_clockwise';
  const dirSign: 1 | -1 = rotationDirection === 'counter_clockwise' ? 1 : -1;

  const theta0 = Number.isFinite(input.initialPhaseRad) ? (input.initialPhaseRad as number) : 0;
  const Rload =
    input.loadResistanceOhms !== undefined &&
    Number.isFinite(input.loadResistanceOhms) &&
    input.loadResistanceOhms > 0
      ? clampValue(input.loadResistanceOhms, 0.1, 1e6)
      : 50;

  const peakSingleTurnFluxWb = B * A;
  const peakTotalFluxLinkageWb = N * B * A;
  const Emax = N * B * A * omega;
  const Erms = Emax / Math.SQRT2;
  const Imax = Emax / Rload;
  const Irms = Erms / Rload;
  const Pavg = Erms * Irms;

  // Φ(t) = N * B * A * cos(θ(t)), where θ(t) = dirSign * ω * t + θ_0
  // By Faraday's law: e(t) = -dΦ/dt = dirSign * N * B * A * ω * sin(θ(t))
  const fluxAt = (tSec: number): number => {
    const theta = dirSign * omega * tSec + theta0;
    return peakTotalFluxLinkageWb * Math.cos(theta);
  };

  const dtDiff = Math.min(1e-7, periodSeconds * 1e-6);
  const evalAt = (tSec: number): GeneratorTimePoint => {
    const theta = dirSign * omega * tSec + theta0;
    const phiWb = peakTotalFluxLinkageWb * Math.cos(theta);
    const emfV = dirSign * Emax * Math.sin(theta);
    const numEmfV = -(fluxAt(tSec + dtDiff) - fluxAt(tSec - dtDiff)) / (2 * dtDiff);
    const residual = Math.abs(emfV - numEmfV);
    return {
      timeSeconds: tSec,
      timeMs: tSec * 1000,
      angleRad: theta,
      angleDeg: (theta * 180) / Math.PI,
      magneticFluxWb: phiWb,
      inducedEmfVolts: emfV,
      numericalMinusDPhiDtVolts: numEmfV,
      faradayResidualVolts: residual,
      inducedCurrentAmps: emfV / Rload,
    };
  };

  const totalTime = 2 * periodSeconds;
  const steps = 80;
  const waveform: GeneratorTimePoint[] = [];
  let maxFaradayError = 0;
  for (let k = 0; k <= steps; k++) {
    const tSec = (k / steps) * totalTime;
    const pt = evalAt(tSec);
    if (pt.faradayResidualVolts > maxFaradayError) {
      maxFaradayError = pt.faradayResidualVolts;
    }
    waveform.push(pt);
  }

  const evalT =
    input.evaluatedTimeSeconds !== undefined && Number.isFinite(input.evaluatedTimeSeconds)
      ? clampValue(input.evaluatedTimeSeconds, 0, totalTime)
      : 0;
  const evaluatedPoint = evalAt(evalT);

  const omegaSweep: GeneratorOmegaSweepPoint[] = [];
  for (let rpmStep = 300; rpmStep <= 3600; rpmStep += 300) {
    const wStep = (2 * Math.PI * rpmStep) / 60;
    const eMaxStep = N * B * A * wStep;
    omegaSweep.push({
      omegaRadPerSec: wStep,
      rpm: rpmStep,
      frequencyHz: rpmStep / 60,
      peakEmfVolts: eMaxStep,
      rmsEmfVolts: eMaxStep / Math.SQRT2,
    });
  }

  const turnsSweep: GeneratorTurnsSweepPoint[] = [];
  for (let nStep = 50; nStep <= 500; nStep += 50) {
    const eMaxStep = nStep * B * A * omega;
    turnsSweep.push({
      turnsN: nStep,
      peakEmfVolts: eMaxStep,
      rmsEmfVolts: eMaxStep / Math.SQRT2,
    });
  }

  return {
    isInputValid,
    turnsN: N,
    magneticFieldTesla: B,
    coilAreaM2: A,
    angularVelocityRadPerSec: omega,
    rotationalSpeedRpm: rpm,
    electricalFrequencyHz: f,
    periodSeconds,
    rotationDirection,
    directionSign: dirSign,
    initialPhaseRad: theta0,
    initialPhaseDeg: (theta0 * 180) / Math.PI,
    loadResistanceOhms: Rload,
    peakSingleTurnFluxWb,
    peakTotalFluxLinkageWb,
    peakEmfVolts: Emax,
    rmsEmfVolts: Erms,
    peakCurrentAmps: Imax,
    rmsCurrentAmps: Irms,
    averageThermalPowerWatts: Pavg,
    maxFaradayLawNumericalErrorVolts: maxFaradayError,
    evaluatedPoint,
    waveform,
    omegaSweep,
    turnsSweep,
  };
}

// ============================================================================
// PART 9: EXAM PRACTICE QUESTION BANKS FOR ALL FIVE AC MODULES
// (8 Questions per Module: 3 Mode A MCQ + 2 Mode B True/False + 3 Mode C Short)
// All numerical keys are computed directly from the shared AC physics engine.
// ============================================================================

export interface ACMultipleChoiceQuestion {
  id: string;
  questionNumber: number;
  promptVi: string;
  options: Array<{
    id: 'A' | 'B' | 'C' | 'D';
    textVi: string;
  }>;
  correctOptionId: 'A' | 'B' | 'C' | 'D';
  explanationVi: string;
}

export interface ACTrueFalseQuestion {
  id: string;
  questionNumber: number;
  stemVi: string;
  statements: Array<{
    statementId: 'a' | 'b' | 'c' | 'd';
    textVi: string;
    isTrue: boolean;
    explanationVi: string;
  }>;
}

export interface ACShortAnswerQuestion {
  id: string;
  questionNumber: number;
  promptVi: string;
  expectedValue: number;
  unit: string;
  tolerance: number;
  explanationVi: string;
}

export interface ACProblemPracticeBank {
  moduleId: ACProblemModuleId;
  modeA: ACMultipleChoiceQuestion[];
  modeB: ACTrueFalseQuestion[];
  modeC: ACShortAnswerQuestion[];
  totalQuestionCount: number;
}

export function generateACProblemPracticeQuestions(
  moduleId: ACProblemModuleId
): ACProblemPracticeBank {
  if (moduleId === 'problem_g12_series_rlc_circuit') {
    // Verified solver reference: R = 60 Ω, X_L = 120 Ω, X_C = 40 Ω, U = 200 V, f = 50 Hz
    const refRLC = calculateProblemSeriesRLCCircuit({
      rmsVoltageV: 200,
      frequencyHz: 50,
      resistanceOhms: 60,
      inductanceHenries: 1.2 / Math.PI, // X_L = 120 Ω
      capacitanceFarads: 1 / (4000 * Math.PI), // X_C = 40 Ω
    });
    // Z = sqrt(60² + 80²) = 100 Ω, I = 200 / 100 = 2.0 A, U_R = 120 V, U_L = 240 V, U_C = 80 V

    const modeA: ACMultipleChoiceQuestion[] = [
      {
        id: 'rlc_mcq_1',
        questionNumber: 1,
        promptVi:
          'Đặt điện áp xoay chiều có giá trị hiệu dụng $U = 200\\,\\text{V}$, tần số $f = 50\\,\\text{Hz}$ vào hai đầu đoạn mạch nối tiếp gồm điện trở $R = 60\\,\\Omega$, cuộn cảm thuần có $X_L = 120\\,\\Omega$ và tụ điện có $X_C = 40\\,\\Omega$. Tổng trở $Z$ và cường độ dòng điện hiệu dụng $I$ trong mạch lần lượt là:',
        options: [
          { id: 'A', textVi: '$Z = 100\\,\\Omega$ và $I = 2{,}0\\,\\text{A}$' },
          { id: 'B', textVi: '$Z = 220\\,\\Omega$ và $I = 0{,}91\\,\\text{A}$' },
          { id: 'C', textVi: '$Z = 140\\,\\Omega$ và $I = 1{,}43\\,\\text{A}$' },
          { id: 'D', textVi: '$Z = 100\\,\\Omega$ và $I = 2\\sqrt{2}\\,\\text{A}$' },
        ],
        correctOptionId: 'A',
        explanationVi: `Theo công thức tổng trở mạch RLC nối tiếp: $Z = \\sqrt{R^2 + (X_L - X_C)^2} = \\sqrt{60^2 + (120 - 40)^2} = ${refRLC.impedanceOhms.toFixed(0)}\\,\\Omega$. Cường độ dòng điện hiệu dụng $I = \\frac{U}{Z} = \\frac{200}{100} = ${refRLC.rmsCurrentAmps.toFixed(1)}\\,\\text{A}$.`,
      },
      {
        id: 'rlc_mcq_2',
        questionNumber: 2,
        promptVi:
          'Trong đoạn mạch RLC mắc nối tiếp đang có cảm kháng lớn hơn dung kháng ($X_L > X_C$), kết luận nào sau đây về quan hệ pha giữa điện áp hai đầu mạch $u(t)$ và dòng điện $i(t)$ là **đúng**?',
        options: [
          { id: 'A', textVi: 'Điện áp hai đầu mạch sớm pha hơn cường độ dòng điện một góc $0 < \\varphi < \\frac{\\pi}{2}$.' },
          { id: 'B', textVi: 'Điện áp hai đầu mạch trễ pha hơn cường độ dòng điện một góc $0 < |\\varphi| < \\frac{\\pi}{2}$.' },
          { id: 'C', textVi: 'Điện áp hai đầu mạch luôn vuông pha với cường độ dòng điện.' },
          { id: 'D', textVi: 'Điện áp hai đầu mạch luôn cùng pha với cường độ dòng điện.' },
        ],
        correctOptionId: 'A',
        explanationVi:
          'Vì $\\tan\\varphi = \\frac{X_L - X_C}{R}$, khi $X_L > X_C$ và $R > 0$ thì $\\tan\\varphi > 0 \\implies 0 < \\varphi < \\frac{\\pi}{2}$: mạch có tính cảm kháng, điện áp $u(t)$ sớm pha hơn dòng điện $i(t)$.',
      },
      {
        id: 'rlc_mcq_3',
        questionNumber: 3,
        promptVi:
          'Cho biết điện áp hiệu dụng trên các phần tử của mạch RLC nối tiếp lần lượt là $U_R = 120\\,\\text{V}$, $U_L = 240\\,\\text{V}$ và $U_C = 80\\,\\text{V}$. Điện áp hiệu dụng $U$ giữa hai đầu cả đoạn mạch bằng:',
        options: [
          { id: 'A', textVi: '$440\\,\\text{V}$' },
          { id: 'B', textVi: '$200\\,\\text{V}$' },
          { id: 'C', textVi: '$280\\,\\text{V}$' },
          { id: 'D', textVi: '$160\\,\\text{V}$' },
        ],
        correctOptionId: 'B',
        explanationVi: `Trên giản đồ vectơ Fresnel, $\\vec{U}_L$ và $\\vec{U}_C$ ngược pha nhau và cùng vuông pha với $\\vec{U}_R$, nên $U = \\sqrt{U_R^2 + (U_L - U_C)^2} = \\sqrt{120^2 + (240 - 80)^2} = ${refRLC.phasorVoltageSumV.toFixed(0)}\\,\\text{V}$. Tuyệt đối không cộng đại số $U_R + U_L + U_C = 440\\,\\text{V}$.`,
      },
    ];

    const modeB: ACTrueFalseQuestion[] = [
      {
        id: 'rlc_tf_1',
        questionNumber: 4,
        stemVi:
          'Xét đoạn mạch RLC nối tiếp có $R = 60\\,\\Omega$, $X_L = 120\\,\\Omega$, $X_C = 40\\,\\Omega$ mắc vào điện áp xoay chiều $u = 200\\sqrt{2}\\cos(100\\pi t)\\,(\\text{V})$. Xét tính đúng/sai của các mệnh đề sau:',
        statements: [
          {
            statementId: 'a',
            textVi: 'Tổng trở của đoạn mạch là $Z = 100\\,\\Omega$ và biên độ dòng điện cực đại là $I_0 = 2\\sqrt{2}\\,\\text{A}$.',
            isTrue: true,
            explanationVi: `Đúng. $Z = 100\\,\\Omega \\implies I = 2\\,\\text{A} \\implies I_0 = I\\sqrt{2} = 2\\sqrt{2}\\,\\text{A} \\approx ${refRLC.peakCurrentAmps.toFixed(2)}\\,\\text{A}$.`,
          },
          {
            statementId: 'b',
            textVi: 'Điện áp hiệu dụng giữa hai đầu cuộn cảm bằng $U_L = 240\\,\\text{V}$, lớn hơn cả điện áp hiệu dụng hai đầu mạch $U = 200\\,\\text{V}$.',
            isTrue: true,
            explanationVi: `Đúng. $U_L = I \\cdot X_L = 2 \\times 120 = ${refRLC.rmsVoltageInductorV.toFixed(0)}\\,\\text{V} > 200\\,\\text{V}$ do $\\vec{U}_L$ và $\\vec{U}_C$ ngược pha triệt tiêu bớt nhau.`,
          },
          {
            statementId: 'c',
            textVi: 'Tại mọi thời điểm $t$, điện áp tức thời thỏa mãn $u(t) = u_R(t) + u_L(t) - u_C(t)$.',
            isTrue: false,
            explanationVi:
              'Sai. Với các giá trị tức thời theo định luật Kirchhoff 2, ta luôn có tổng đại số $u(t) = u_R(t) + u_L(t) + u_C(t)$. Dấu trừ $(U_L - U_C)$ chỉ xuất hiện trong công thức độ lớn hiệu dụng/cực đại do hai vectơ ngược chiều.',
          },
          {
            statementId: 'd',
            textVi: 'Điện áp tức thời trên tụ điện $u_C(t)$ luôn trễ pha $\\frac{\\pi}{2}$ so với dòng điện $i(t)$ và ngược pha với $u_L(t)$.',
            isTrue: true,
            explanationVi:
              'Đúng. $\\vec{U}_C$ trễ pha $90^\\circ$ so với $\\vec{I}$, còn $\\vec{U}_L$ sớm pha $90^\\circ$ so với $\\vec{I}$, nên $u_C(t)$ và $u_L(t)$ luôn ngược pha nhau ($180^\\circ$).',
          },
        ],
      },
      {
        id: 'rlc_tf_2',
        questionNumber: 5,
        stemVi:
          'Khi giữ nguyên $R, L, C$ và biên độ điện áp nguồn nhưng tăng tần số $f$ của dòng điện xoay chiều từ giá trị rất nhỏ lên rất lớn:',
        statements: [
          {
            statementId: 'a',
            textVi: 'Cảm kháng $X_L = 2\\pi f L$ tăng tỉ lệ thuận với tần số $f$.',
            isTrue: true,
            explanationVi: 'Đúng. $X_L = \\omega L = 2\\pi f L$ tỉ lệ thuận bậc nhất với $f$.',
          },
          {
            statementId: 'b',
            textVi: 'Dung kháng $X_C = \\frac{1}{2\\pi f C}$ giảm tỉ lệ nghịch với tần số $f$.',
            isTrue: true,
            explanationVi: 'Đúng. Khi $f$ tăng thì tụ dẫn điện xoay chiều tốt hơn nên dung kháng $X_C$ giảm.',
          },
          {
            statementId: 'c',
            textVi: 'Điện trở thuần $R$ tăng tuyến tính theo tần số $f$.',
            isTrue: false,
            explanationVi: 'Sai. Trong mô hình mạch RLC lý tưởng cấp THPT, điện trở thuần $R$ độc lập với tần số $f$.',
          },
          {
            statementId: 'd',
            textVi: 'Khi $f$ vượt qua tần số cộng hưởng $f_0$, mạch chuyển từ tính dung kháng ($X_L < X_C$) sang tính cảm kháng ($X_L > X_C$).',
            isTrue: true,
            explanationVi: 'Đúng. Với $f < f_0$ thì $X_L < X_C$ (dung kháng); với $f > f_0$ thì $X_L > X_C$ (cảm kháng).',
          },
        ],
      },
    ];

    const modeC: ACShortAnswerQuestion[] = [
      {
        id: 'rlc_sa_1',
        questionNumber: 6,
        promptVi:
          'Một đoạn mạch RLC nối tiếp có $R = 60\\,\\Omega$, $X_L = 120\\,\\Omega$, $X_C = 40\\,\\Omega$. Tính tổng trở $Z$ của đoạn mạch (đơn vị $\\Omega$, làm tròn đến hàng đơn vị).',
        expectedValue: refRLC.impedanceOhms,
        unit: 'Ω',
        tolerance: 0.5,
        explanationVi: `$Z = \\sqrt{R^2 + (X_L - X_C)^2} = \\sqrt{60^2 + 80^2} = ${refRLC.impedanceOhms.toFixed(0)}\\,\\Omega$.`,
      },
      {
        id: 'rlc_sa_2',
        questionNumber: 7,
        promptVi:
          'Với đoạn mạch ở câu trên ($Z = 100\\,\\Omega$) mắc vào nguồn có điện áp hiệu dụng $U = 200\\,\\text{V}$, tính cường độ dòng điện hiệu dụng $I$ chạy trong mạch (đơn vị $\\text{A}$).',
        expectedValue: refRLC.rmsCurrentAmps,
        unit: 'A',
        tolerance: 0.05,
        explanationVi: `$I = \\frac{U}{Z} = \\frac{200}{100} = ${refRLC.rmsCurrentAmps.toFixed(2)}\\,\\text{A}$.`,
      },
      {
        id: 'rlc_sa_3',
        questionNumber: 8,
        promptVi:
          'Tính hệ số $\\tan\\varphi = \\frac{X_L - X_C}{R}$ của đoạn mạch khi $R = 80\\,\\Omega$, $X_L = 140\\,\\Omega$ và $X_C = 80\\,\\Omega$ (làm tròn đến 2 chữ số thập phân).',
        expectedValue: calculatePhaseAngle(80, 140, 80).tanPhi,
        unit: '',
        tolerance: 0.02,
        explanationVi: `$\\tan\\varphi = \\frac{140 - 80}{80} = \\frac{60}{80} = 0{,}75$.`,
      },
    ];

    return {
      moduleId,
      modeA,
      modeB,
      modeC,
      totalQuestionCount: modeA.length + modeB.length + modeC.length,
    };
  }

  if (moduleId === 'problem_g12_electrical_resonance') {
    const refRes = calculateProblemElectricalResonance({
      rmsVoltageV: 120,
      frequencyHz: 50,
      resistanceOhms: 30,
      inductanceHenries: 1 / Math.PI, // X_L(50Hz) = 100 Ω
      capacitanceFarads: 1e-4 / Math.PI, // X_C(50Hz) = 100 Ω -> f_0 = 50 Hz
    });
    // At resonance: f_0 = 50 Hz, Z_min = 30 Ω, I_max = 120 / 30 = 4.0 A, U_L = U_C = 4 * 100 = 400 V

    const modeA: ACMultipleChoiceQuestion[] = [
      {
        id: 'res_mcq_1',
        questionNumber: 1,
        promptVi:
          'Cho mạch RLC nối tiếp có $L = \\frac{1}{\\pi}\\,\\text{H}$ và $C = \\frac{10^{-4}}{\\pi}\\,\\text{F}$. Tần số dòng điện xoay chiều $f_0$ để xảy ra hiện tượng cộng hưởng điện trong mạch là:',
        options: [
          { id: 'A', textVi: '$f_0 = 50\\,\\text{Hz}$' },
          { id: 'B', textVi: '$f_0 = 100\\,\\text{Hz}$' },
          { id: 'C', textVi: '$f_0 = 100\\pi\\,\\text{Hz}$' },
          { id: 'D', textVi: '$f_0 = 25\\,\\text{Hz}$' },
        ],
        correctOptionId: 'A',
        explanationVi: `Điều kiện cộng hưởng $X_L = X_C \\iff f_0 = \\frac{1}{2\\pi\\sqrt{LC}} = \\frac{1}{2\\pi\\sqrt{\\frac{1}{\\pi}\\cdot\\frac{10^{-4}}{\\pi}}} = ${refRes.resonanceFrequencyHz.toFixed(0)}\\,\\text{Hz}$.`,
      },
      {
        id: 'res_mcq_2',
        questionNumber: 2,
        promptVi:
          'Khi mạch RLC nối tiếp đang có cộng hưởng điện với điện áp hiệu dụng nguồn $U$ không đổi, đại lượng nào sau đây đạt giá trị **cực tiểu**?',
        options: [
          { id: 'A', textVi: 'Cường độ dòng điện hiệu dụng $I$.' },
          { id: 'B', textVi: 'Hệ số công suất $\\cos\\varphi$.' },
          { id: 'C', textVi: 'Tổng trở $Z$ của đoạn mạch ($Z_{\\min} = R$).' },
          { id: 'D', textVi: 'Công suất tiêu thụ $P$ của mạch.' },
        ],
        correctOptionId: 'C',
        explanationVi:
          'Tại cộng hưởng $X_L = X_C \\implies Z = \\sqrt{R^2 + (X_L - X_C)^2} = R = Z_{\\min}$ đạt cực tiểu, từ đó $I_{\\max} = U/R$, $\\cos\\varphi = 1$ và $P_{\\max} = U^2/R$ đều đạt cực đại.',
      },
      {
        id: 'res_mcq_3',
        questionNumber: 3,
        promptVi:
          'Mạch RLC nối tiếp có $R = 30\\,\\Omega$, tại tần số cộng hưởng $f_0 = 50\\,\\text{Hz}$ thì $X_L = X_C = 100\\,\\Omega$. Đặt vào mạch điện áp hiệu dụng $U = 120\\,\\text{V}$ có tần số đúng bằng $f_0$. Phát biểu nào sau đây **đúng**?',
        options: [
          { id: 'A', textVi: '$U_R = U_L = U_C = 120\\,\\text{V}$.' },
          { id: 'B', textVi: '$U_R = 120\\,\\text{V}$ và $U_L = U_C = 400\\,\\text{V}$ (quá áp cộng hưởng trên $L$ và $C$).' },
          { id: 'C', textVi: '$U_L = U_C = 0\\,\\text{V}$ vì cảm kháng và dung kháng triệt tiêu nhau.' },
          { id: 'D', textVi: '$U_R = 40\\,\\text{V}$ và $U_L = U_C = 40\\,\\text{V}$.' },
        ],
        correctOptionId: 'B',
        explanationVi: `Tại cộng hưởng: $I_{\\max} = \\frac{U}{R} = \\frac{120}{30} = 4\\,\\text{A}$. Khi đó $U_R = I_{\\max}R = 120\\,\\text{V} = U$, còn $U_L = U_C = I_{\\max}X_L = 4 \\times 100 = ${refRes.resonantVoltageInductorV.toFixed(0)}\\,\\text{V} > U$. Hai điện áp $\\vec{U}_L$ và $\\vec{U}_C$ lớn gấp $Q = \\frac{100}{30} \\approx 3{,}33$ lần điện áp nguồn nhưng ngược pha nhau nên triệt tiêu nhau hoàn toàn.`,
      },
    ];

    const modeB: ACTrueFalseQuestion[] = [
      {
        id: 'res_tf_1',
        questionNumber: 4,
        stemVi:
          'Xét hiện tượng cộng hưởng điện trong mạch RLC mắc nối tiếp. Đánh giá tính đúng/sai của các nhận định sau:',
        statements: [
          {
            statementId: 'a',
            textVi: 'Tại cộng hưởng, độ lệch pha $\\varphi$ giữa điện áp hai đầu mạch và dòng điện bằng $0$ ($u$ và $i$ cùng pha).',
            isTrue: true,
            explanationVi: 'Đúng. Khi $X_L = X_C$ thì $\\tan\\varphi = \\frac{X_L - X_C}{R} = 0 \\implies \\varphi = 0$.',
          },
          {
            statementId: 'b',
            textVi: 'Khi điện trở thuần $R$ của mạch càng nhỏ thì đỉnh cộng hưởng trên đồ thị $I(f)$ càng nhọn (hệ số phẩm chất $Q$ càng lớn).',
            isTrue: true,
            explanationVi: 'Đúng. Hệ số phẩm chất $Q = \\frac{1}{R}\\sqrt{\\frac{L}{C}}$ tỉ lệ nghịch với $R$; $R$ càng nhỏ thì chọn lọc tần số càng sắc nét.',
          },
          {
            statementId: 'c',
            textVi: 'Khi tăng đồng thời độ tự cảm $L$ lên $4$ lần và giữ nguyên điện dung $C$, tần số cộng hưởng $f_0$ tăng lên $2$ lần.',
            isTrue: false,
            explanationVi: 'Sai. Vì $f_0 = \\frac{1}{2\\pi\\sqrt{LC}}$, khi $L$ tăng $4$ lần thì $\\sqrt{LC}$ tăng $2$ lần, do đó $f_0$ giảm đi $2$ lần.',
          },
          {
            statementId: 'd',
            textVi: 'Tại cộng hưởng, điện áp hiệu dụng hai đầu đoạn mạch chứa $(L, C)$ nối tiếp lý tưởng bằng $U_{LC} = |U_L - U_C| = 0\\,\\text{V}$.',
            isTrue: true,
            explanationVi: 'Đúng. Dù $U_L = U_C > 0$ nhưng do hai điện áp ngược pha $180^\\circ$ nên điện áp tổng hợp trên cụm $(L, C)$ bằng $0$.',
          },
        ],
      },
      {
        id: 'res_tf_2',
        questionNumber: 5,
        stemVi:
          'Một mạch chọn sóng cộng hưởng RLC nối tiếp đang hoạt động ở tần số $f$. Xét các trạng thái tần số khác nhau so với tần số cộng hưởng $f_0$:',
        statements: [
          {
            statementId: 'a',
            textVi: 'Ở miền tần số thấp hơn cộng hưởng ($f < f_0$), ta luôn có $X_L < X_C$ và dòng điện sớm pha hơn điện áp nguồn.',
            isTrue: true,
            explanationVi: 'Đúng. Khi $f < f_0$ thì $X_L < X_C \\implies \\varphi = \\varphi_u - \\varphi_i < 0 \\implies$ dòng điện $i$ sớm pha hơn $u$.',
          },
          {
            statementId: 'b',
            textVi: 'Ở miền tần số cao hơn cộng hưởng ($f > f_0$), ta luôn có $X_L > X_C$ và dòng điện trễ pha hơn điện áp nguồn.',
            isTrue: true,
            explanationVi: 'Đúng. Khi $f > f_0$ thì $X_L > X_C \\implies \\varphi > 0 \\implies$ dòng điện $i$ trễ pha hơn $u$.',
          },
          {
            statementId: 'c',
            textVi: 'Tần số cộng hưởng $f_0$ phụ thuộc vào giá trị điện trở thuần $R$ của mạch.',
            isTrue: false,
            explanationVi: 'Sai. Trong mạch RLC nối tiếp, $f_0 = \\frac{1}{2\\pi\\sqrt{LC}}$ chỉ phụ thuộc vào $L$ và $C$, hoàn toàn độc lập với $R$.',
          },
          {
            statementId: 'd',
            textVi: 'Công suất tiêu thụ cực đại khi cộng hưởng là $P_{\\max} = \\frac{U^2}{R}$.',
            isTrue: true,
            explanationVi: 'Đúng. Tại cộng hưởng $\\cos\\varphi = 1$ và $I_{\\max} = U/R$ nên $P_{\\max} = U I_{\\max} = \\frac{U^2}{R}$.',
          },
        ],
      },
    ];

    const modeC: ACShortAnswerQuestion[] = [
      {
        id: 'res_sa_1',
        questionNumber: 6,
        promptVi:
          'Mạch RLC nối tiếp có $L = \\frac{1}{\\pi}\\,\\text{H}$ và $C = \\frac{10^{-4}}{\\pi}\\,\\text{F}$. Tính tần số cộng hưởng $f_0$ của mạch (đơn vị $\\text{Hz}$).',
        expectedValue: refRes.resonanceFrequencyHz,
        unit: 'Hz',
        tolerance: 0.5,
        explanationVi: `$f_0 = \\frac{1}{2\\pi\\sqrt{LC}} = ${refRes.resonanceFrequencyHz.toFixed(0)}\\,\\text{Hz}$.`,
      },
      {
        id: 'res_sa_2',
        questionNumber: 7,
        promptVi:
          'Cho mạch RLC nối tiếp có $R = 30\\,\\Omega$ mắc vào điện áp hiệu dụng $U = 120\\,\\text{V}$. Khi mạch xảy ra cộng hưởng điện, cường độ dòng điện hiệu dụng cực đại $I_{\\max}$ bằng bao nhiêu ampe ($\\text{A}$)?',
        expectedValue: refRes.maxRmsCurrentAtResonanceAmps,
        unit: 'A',
        tolerance: 0.05,
        explanationVi: `$I_{\\max} = \\frac{U}{R} = \\frac{120}{30} = ${refRes.maxRmsCurrentAtResonanceAmps.toFixed(1)}\\,\\text{A}$.`,
      },
      {
        id: 'res_sa_3',
        questionNumber: 8,
        promptVi:
          'Với mạch ở câu 7 ($U = 120\\,\\text{V}$, $R = 30\\,\\Omega$, $I_{\\max} = 4\\,\\text{A}$), biết tại cộng hưởng cảm kháng $X_L = 100\\,\\Omega$. Tính điện áp hiệu dụng $U_L$ giữa hai đầu cuộn cảm khi cộng hưởng (đơn vị $\\text{V}$).',
        expectedValue: refRes.resonantVoltageInductorV,
        unit: 'V',
        tolerance: 1.0,
        explanationVi: `$U_L = I_{\\max} \\cdot X_L = 4 \\times 100 = ${refRes.resonantVoltageInductorV.toFixed(0)}\\,\\text{V}$.`,
      },
    ];

    return {
      moduleId,
      modeA,
      modeB,
      modeC,
      totalQuestionCount: modeA.length + modeB.length + modeC.length,
    };
  }

  if (moduleId === 'problem_g12_ac_power_power_factor') {
    // Verified solver reference: U = 200 V, f = 50 Hz, R = 60 Ω, X_L = 80 Ω (L = 0.8/π H), C = 0
    // Z = 100 Ω, I = 2 A, cos φ = 0.6, sin φ = +0.8, P = 240 W, Q = +320 var, S = 400 VA
    // Target cos φ_target = 1.0 -> Q_c = P * tan φ = 320 var -> C_comp = 320 / (100π * 40000) = 80 / π μF ≈ 25.46 μF
    const refPwr = calculateProblemACPowerAndFactor({
      rmsVoltageV: 200,
      frequencyHz: 50,
      resistanceOhms: 60,
      inductanceHenries: 0.8 / Math.PI,
      capacitanceFarads: 0,
      bypassSeriesCapacitor: true,
      targetPowerFactorCosPhi: 1.0,
    });

    const modeA: ACMultipleChoiceQuestion[] = [
      {
        id: 'pwr_mcq_1',
        questionNumber: 1,
        promptVi:
          'Đặt điện áp xoay chiều $U = 200\\,\\text{V}$ vào hai đầu một tải tiêu thụ có điện trở $R = 60\\,\\Omega$ nối tiếp với cuộn cảm thuần có $X_L = 80\\,\\Omega$. Hệ số công suất $\\cos\\varphi$ và công suất tiêu thụ tác dụng $P$ của tải lần lượt là:',
        options: [
          { id: 'A', textVi: '$\\cos\\varphi = 0{,}60$ và $P = 240\\,\\text{W}$' },
          { id: 'B', textVi: '$\\cos\\varphi = 0{,}80$ và $P = 320\\,\\text{W}$' },
          { id: 'C', textVi: '$\\cos\\varphi = 0{,}60$ và $P = 400\\,\\text{W}$' },
          { id: 'D', textVi: '$\\cos\\varphi = 0{,}75$ và $P = 300\\,\\text{W}$' },
        ],
        correctOptionId: 'A',
        explanationVi: `Ta có $Z = \\sqrt{60^2 + 80^2} = 100\\,\\Omega$, $I = \\frac{U}{Z} = 2\\,\\text{A}$. Hệ số công suất $\\cos\\varphi = \\frac{R}{Z} = ${refPwr.initialPowerFactorCosPhi.toFixed(2)}$ và công suất tác dụng $P = UI\\cos\\varphi = 200 \\times 2 \\times 0{,}6 = ${refPwr.activePowerWatts.toFixed(0)}\\,\\text{W}$.`,
      },
      {
        id: 'pwr_mcq_2',
        questionNumber: 2,
        promptVi:
          'Theo quy ước dấu chuẩn của công suất phản kháng $Q = UI\\sin\\varphi$ (với $\\varphi = \\varphi_u - \\varphi_i$), khẳng định nào sau đây **đúng**?',
        options: [
          { id: 'A', textVi: 'Tải thuần trở có $Q = 0$; tải cảm kháng có $Q > 0$; tải dung kháng có $Q < 0$.' },
          { id: 'B', textVi: 'Mọi tải tiêu thụ đều có $Q > 0$ và $S = P + Q$.' },
          { id: 'C', textVi: 'Tải cảm kháng có $Q < 0$, còn tải dung kháng có $Q > 0$.' },
          { id: 'D', textVi: 'Công suất biểu kiến được tính bằng $S = P^2 + Q^2$.' },
        ],
        correctOptionId: 'A',
        explanationVi:
          'Với $\\varphi = \\varphi_u - \\varphi_i$: tải thuần trở có $\\varphi = 0 \\implies Q = 0$; tải cảm kháng có $\\varphi > 0 \\implies Q > 0$; tải dung kháng có $\\varphi < 0 \\implies Q < 0$. Hệ thức tam giác công suất là $S = \\sqrt{P^2 + Q^2}$.',
      },
      {
        id: 'pwr_mcq_3',
        questionNumber: 3,
        promptVi:
          'Một động cơ điện xoay chiều một pha (tải cảm kháng) tiêu thụ công suất tác dụng $P$ không đổi ở điện áp hiệu dụng $U$ cố định. Vì sao trong công nghiệp người ta thường mắc song song một bộ tụ bù với động cơ để nâng hệ số công suất $\\cos\\varphi$ lên gần $1$?',
        options: [
          { id: 'A', textVi: 'Để làm giảm cường độ dòng điện hiệu dụng $I = \\frac{P}{U\\cos\\varphi}$ trên đường dây cấp điện, từ đó giảm tổn hao nhiệt trên dây dẫn.' },
          { id: 'B', textVi: 'Để làm giảm công suất cơ học có ích của động cơ.' },
          { id: 'C', textVi: 'Để tăng công suất phản kháng toàn mạch lên mức cực đại.' },
          { id: 'D', textVi: 'Vì tụ điện tiêu thụ thêm công suất tác dụng $P$ giúp động cơ quay nhanh hơn.' },
        ],
        correctOptionId: 'A',
        explanationVi:
          'Tụ điện lý tưởng không tiêu thụ công suất tác dụng ($P_C = 0$) nhưng phát công suất phản kháng dung kháng đối kháng với công suất phản kháng cảm kháng của động cơ, giúp nâng $\\cos\\varphi \\to 1$ và giảm dòng điện tổng trên đường dây $I = \\frac{P}{U\\cos\\varphi}$.',
      },
    ];

    const modeB: ACTrueFalseQuestion[] = [
      {
        id: 'pwr_tf_1',
        questionNumber: 4,
        stemVi:
          'Một tải cảm kháng có $R = 60\\,\\Omega$, $X_L = 80\\,\\Omega$ được mắc vào nguồn xoay chiều $U = 200\\,\\text{V}$, $f = 50\\,\\text{Hz}$. Xét các mệnh đề sau:',
        statements: [
          {
            statementId: 'a',
            textVi: 'Công suất tác dụng là $P = 240\\,\\text{W}$, công suất phản kháng là $Q = +320\\,\\text{var}$ và công suất biểu kiến là $S = 400\\,\\text{VA}$.',
            isTrue: true,
            explanationVi: `Đúng. $P = 240\\,\\text{W}$, $Q = +320\\,\\text{var}$ và $S = \\sqrt{240^2 + 320^2} = ${refPwr.apparentPowerVA.toFixed(0)}\\,\\text{VA}$.`,
          },
          {
            statementId: 'b',
            textVi: 'Tam giác công suất luôn thỏa mãn hệ thức Pythagoras $S^2 = P^2 + Q^2$.',
            isTrue: true,
            explanationVi: 'Đúng. Vì $\\cos^2\\varphi + \\sin^2\\varphi = 1$ nên $(UI\\cos\\varphi)^2 + (UI\\sin\\varphi)^2 = (UI)^2 \\iff P^2 + Q^2 = S^2$.',
          },
          {
            statementId: 'c',
            textVi: 'Nếu mắc thêm tụ bù song song với tải để nâng $\\cos\\varphi$ lên $1{,}0$, dòng điện hiệu dụng trên đường dây chính giảm từ $2{,}0\\,\\text{A}$ xuống còn $1{,}2\\,\\text{A}$.',
            isTrue: true,
            explanationVi: `Đúng. Sau khi bù đạt $\\cos\\varphi = 1$, công suất tác dụng $P = 240\\,\\text{W}$ không đổi nên dòng điện đường dây giảm còn $I' = \\frac{P}{U \\cdot 1} = \\frac{240}{200} = ${refPwr.correctedLineRmsCurrentAmps.toFixed(1)}\\,\\text{A}$.`,
          },
          {
            statementId: 'd',
            textVi: 'Cuộn cảm thuần và tụ điện lý tưởng đều tiêu thụ công suất trung bình dương trong một chu kỳ.',
            isTrue: false,
            explanationVi: 'Sai. Cuộn cảm thuần và tụ điện lý tưởng chỉ trao đổi năng lượng điện trường – từ trường với nguồn, công suất tiêu thụ trung bình trong một chu kỳ bằng $0$.',
          },
        ],
      },
      {
        id: 'pwr_tf_2',
        questionNumber: 5,
        stemVi:
          'Xét bài toán bù hệ số công suất bằng tụ điện mắc song song với tải ở điện áp $U$ và tần số góc $\\omega$ cố định:',
        statements: [
          {
            statementId: 'a',
            textVi: 'Công suất phản kháng cần bù để nâng hệ số công suất từ $\\cos\\varphi_1$ lên $\\cos\\varphi_2$ là $Q_c = P(\\tan\\varphi_1 - \\tan\\varphi_2)$.',
            isTrue: true,
            explanationVi: 'Đúng. Trước khi bù $Q_1 = P\\tan\\varphi_1$, sau khi bù $Q_2 = P\\tan\\varphi_2$, nên tụ phải bù lượng $Q_c = Q_1 - Q_2 = P(\\tan\\varphi_1 - \\tan\\varphi_2)$.',
          },
          {
            statementId: 'b',
            textVi: 'Điện dung tụ bù cần thiết được xác định bởi công thức $C = \\frac{Q_c}{\\omega U^2}$.',
            isTrue: true,
            explanationVi: 'Đúng. Vì tụ mắc song song trực tiếp với điện áp $U$ nên $Q_c = \\frac{U^2}{X_C} = \\omega C U^2 \\implies C = \\frac{Q_c}{\\omega U^2}$.',
          },
          {
            statementId: 'c',
            textVi: 'Có thể dùng điện dung âm $C < 0$ làm nghiệm vật lý hợp lệ khi $\\cos\\varphi_{\\text{target}} < \\cos\\varphi_{\\text{initial}}$.',
            isTrue: false,
            explanationVi: 'Sai. Điện dung vật lý bắt buộc $C > 0$; không bao giờ được chấp nhận giá trị $C < 0$ làm nghiệm bù hợp lệ.',
          },
          {
            statementId: 'd',
            textVi: 'Khi mắc tụ bù song song và giữ nguyên điện áp nguồn $U$, công suất tác dụng $P$ của bản thân tải tiêu thụ không thay đổi.',
            isTrue: true,
            explanationVi: 'Đúng. Tải vẫn chịu đúng điện áp hiệu dụng $U$ nên dòng điện qua tải và công suất tác dụng $P$ của tải không đổi.',
          },
        ],
      },
    ];

    const modeC: ACShortAnswerQuestion[] = [
      {
        id: 'pwr_sa_1',
        questionNumber: 6,
        promptVi:
          'Cho tải có $R = 60\\,\\Omega$, $X_L = 80\\,\\Omega$, $X_C = 0\\,\\Omega$ mắc vào điện áp hiệu dụng $U = 200\\,\\text{V}$. Tính công suất tiêu thụ tác dụng $P$ của mạch (đơn vị $\\text{W}$).',
        expectedValue: refPwr.activePowerWatts,
        unit: 'W',
        tolerance: 1.0,
        explanationVi: `$Z = 100\\,\\Omega$, $I = 2\\,\\text{A}$, $\\cos\\varphi = 0{,}6 \\implies P = UI\\cos\\varphi = ${refPwr.activePowerWatts.toFixed(0)}\\,\\text{W}$.`,
      },
      {
        id: 'pwr_sa_2',
        questionNumber: 7,
        promptVi:
          'Với cùng tải ở câu 6 ($U = 200\\,\\text{V}$, $I = 2\\,\\text{A}$, $\\sin\\varphi = +0{,}8$), tính công suất phản kháng $Q$ của mạch (đơn vị $\\text{var}$).',
        expectedValue: refPwr.reactivePowerVar,
        unit: 'var',
        tolerance: 1.0,
        explanationVi: `$Q = UI\\sin\\varphi = 200 \\times 2 \\times 0{,}8 = ${refPwr.reactivePowerVar.toFixed(0)}\\,\\text{var}$.`,
      },
      {
        id: 'pwr_sa_3',
        questionNumber: 8,
        promptVi:
          'Một tải cảm kháng tiêu thụ công suất $P = 240\\,\\text{W}$ ở điện áp $U = 200\\,\\text{V}$, $f = 50\\,\\text{Hz}$, ban đầu có $\\tan\\varphi_1 = \\frac{4}{3}$. Để bù toàn bộ công suất phản kháng đưa $\\cos\\varphi_2 = 1$ ($\\tan\\varphi_2 = 0$), cần mắc song song tụ điện có điện dung $C$ bằng bao nhiêu microfara ($\\mu\\text{F}$, làm tròn đến 2 chữ số thập phân)?',
        expectedValue: Number((refPwr.requiredParallelCapacitanceMicroFarads ?? 25.46).toFixed(2)),
        unit: 'μF',
        tolerance: 0.15,
        explanationVi: `$Q_c = P\\tan\\varphi_1 = 240 \\times \\frac{4}{3} = 320\\,\\text{var} \\implies C = \\frac{Q_c}{2\\pi f U^2} = \\frac{320}{100\\pi \\times 200^2} = \\frac{80}{\\pi}\\,\\mu\\text{F} \\approx ${(refPwr.requiredParallelCapacitanceMicroFarads ?? 25.46).toFixed(2)}\\,\\mu\\text{F}$.`,
      },
    ];

    return {
      moduleId,
      modeA,
      modeB,
      modeC,
      totalQuestionCount: modeA.length + modeB.length + modeC.length,
    };
  }

  if (moduleId === 'problem_g12_transformer_power_transmission') {
    const refTx = calculateTransformerOutput({
      primaryTurnsN1: 500,
      secondaryTurnsN2: 2500, // k = 5
      primaryRmsVoltageV: 220, // U2 = 1100 V
      loadResistanceOhms: 110, // I2 = 10 A
      loadPowerFactorCosPhi: 1.0,
      isIdealTransformer: true,
      transmittedActivePowerKw: 1000, // 1000 kW = 1 MW
      transmissionRmsVoltageKv: 20, // 20 kV
      transmissionPowerFactorCosPhi: 1.0, // I_line = 50 A
      totalLineResistanceOhms: 20, // P_loss = 50² * 20 = 50,000 W = 50 kW
    });

    const modeA: ACMultipleChoiceQuestion[] = [
      {
        id: 'tx_mcq_1',
        questionNumber: 1,
        promptVi:
          'Một máy biến áp lý tưởng có số vòng dây cuộn sơ cấp $N_1 = 500$ vòng và cuộn thứ cấp $N_2 = 2500$ vòng. Đặt vào cuộn sơ cấp điện áp xoay chiều hiệu dụng $U_1 = 220\\,\\text{V}$. Điện áp hiệu dụng $U_2$ ở hai đầu cuộn thứ cấp để hở là:',
        options: [
          { id: 'A', textVi: '$U_2 = 1100\\,\\text{V}$ (Máy tăng áp)' },
          { id: 'B', textVi: '$U_2 = 44\\,\\text{V}$ (Máy hạ áp)' },
          { id: 'C', textVi: '$U_2 = 220\\,\\text{V}$' },
          { id: 'D', textVi: '$U_2 = 550\\,\\text{V}$' },
        ],
        correctOptionId: 'A',
        explanationVi: `Theo công thức máy biến áp lý tưởng: $\\frac{U_2}{U_1} = \\frac{N_2}{N_1} = \\frac{2500}{500} = 5 \\implies U_2 = 5 \\times 220 = ${refTx.secondaryRmsVoltageV.toFixed(0)}\\,\\text{V}$ (vì $N_2 > N_1$ nên đây là máy tăng áp).`,
      },
      {
        id: 'tx_mcq_2',
        questionNumber: 2,
        promptVi:
          'Trong bài toán truyền tải điện năng đi xa trên đường dây có tổng điện trở $R_{\\text{line}}$ không đổi với công suất truyền đi $P$ và hệ số công suất $\\cos\\varphi$ xác định: nếu dùng máy biến áp nâng điện áp hiệu dụng ở đầu đường dây truyền tải $U$ lên gấp $10$ lần thì công suất hao phí do tỏa nhiệt $P_{\\text{loss}} = I^2 R_{\\text{line}}$ sẽ:',
        options: [
          { id: 'A', textVi: 'Giảm đi $100$ lần.' },
          { id: 'B', textVi: 'Giảm đi $10$ lần.' },
          { id: 'C', textVi: 'Tăng lên $10$ lần.' },
          { id: 'D', textVi: 'Tăng lên $100$ lần.' },
        ],
        correctOptionId: 'A',
        explanationVi:
          'Vì $I = \\frac{P}{U\\cos\\varphi} \\implies P_{\\text{loss}} = I^2 R_{\\text{line}} = \\frac{P^2 R_{\\text{line}}}{U^2 \\cos^2\\varphi}$ tỉ lệ nghịch với bình phương điện áp truyền tải $U^2$. Khi $U$ tăng $10$ lần thì $P_{\\text{loss}}$ giảm $10^2 = 100$ lần.',
      },
      {
        id: 'tx_mcq_3',
        questionNumber: 3,
        promptVi:
          'Một máy biến áp thực tế có hiệu suất $\\eta = 80\\%$ đang cấp điện cho tải thuần trở tiêu thụ công suất $P_2 = 4{,}0\\,\\text{kW}$. Công suất điện $P_1$ mà cuộn sơ cấp phải nhận từ nguồn là:',
        options: [
          { id: 'A', textVi: '$P_1 = 5{,}0\\,\\text{kW}$' },
          { id: 'B', textVi: '$P_1 = 3{,}2\\,\\text{kW}$' },
          { id: 'C', textVi: '$P_1 = 4{,}0\\,\\text{kW}$' },
          { id: 'D', textVi: '$P_1 = 4{,}8\\,\\text{kW}$' },
        ],
        correctOptionId: 'A',
        explanationVi:
          'Với máy biến áp không lý tưởng có hiệu suất $\\eta = \\frac{P_2}{P_1} = 0{,}80$, công suất đầu vào cuộn sơ cấp là $P_1 = \\frac{P_2}{\\eta} = \\frac{4{,}0}{0{,}80} = 5{,}0\\,\\text{kW}$ (tổn hao trong lõi thép và dây quấn là $1{,}0\\,\\text{kW}$).',
      },
    ];

    const modeB: ACTrueFalseQuestion[] = [
      {
        id: 'tx_tf_1',
        questionNumber: 4,
        stemVi:
          'Xét nguyên lý hoạt động của máy biến áp và bài toán truyền tải điện năng đi xa:',
        statements: [
          {
            statementId: 'a',
            textVi: 'Máy biến áp hoạt động dựa trên hiện tượng cảm ứng điện từ và lõi thép được ghép từ các lá thép kỹ thuật điện sơn cách điện để giảm hao phí do dòng điện Foucault.',
            isTrue: true,
            explanationVi: 'Đúng. Các lá thép mỏng ghép cách điện với nhau giúp cắt nhỏ đường đi của dòng điện xoáy Foucault trong lõi từ.',
          },
          {
            statementId: 'b',
            textVi: 'Trong máy biến áp lý tưởng đang có tải, cuộn dây nào có số vòng dây lớn hơn thì có điện áp hiệu dụng lớn hơn nhưng cường độ dòng điện hiệu dụng nhỏ hơn.',
            isTrue: true,
            explanationVi: 'Đúng. Vì $\\frac{U_2}{U_1} = \\frac{I_1}{I_2} = \\frac{N_2}{N_1}$ nên điện áp tỉ lệ thuận với số vòng dây còn dòng điện tỉ lệ nghịch với số vòng dây.',
          },
          {
            statementId: 'c',
            textVi: 'Khi máy biến áp không lý tưởng ($\\eta < 100\\%$), ta vẫn luôn áp dụng được hệ thức dòng điện lý tưởng $\\frac{I_2}{I_1} = \\frac{N_1}{N_2}$ mà không cần xét hiệu suất $\\eta$.',
            isTrue: false,
            explanationVi: 'Sai. Khi $\\eta < 1$, ta có $P_2 = \\eta P_1 \\implies U_2 I_2 \\cos\\varphi_2 = \\eta U_1 I_1 \\cos\\varphi_1$, do đó dòng sơ cấp thực tế lớn hơn dòng lý tưởng ($I_1 = \\frac{I_{1,\\text{ideal}}}{\\eta}$ khi $\\cos\\varphi_1 = \\cos\\varphi_2$).',
          },
          {
            statementId: 'd',
            textVi: 'Máy biến áp vẫn có thể biến đổi được điện áp một chiều không đổi (DC) từ bình ắc quy.',
            isTrue: false,
            explanationVi: 'Sai. Dòng điện một chiều không đổi tạo ra từ thông không biến thiên ($d\\Phi/dt = 0$) nên không sinh ra suất điện động cảm ứng ở cuộn thứ cấp.',
          },
        ],
      },
      {
        id: 'tx_tf_2',
        questionNumber: 5,
        stemVi:
          'Truyền tải công suất tác dụng $P = 1000\\,\\text{kW}$ lên đường dây có tổng điện trở $R_{\\text{line}} = 20\\,\\Omega$ ở điện áp hiệu dụng phía truyền tải $U = 20\\,\\text{kV}$ với hệ số công suất $\\cos\\varphi = 1{,}0$:',
        statements: [
          {
            statementId: 'a',
            textVi: 'Cường độ dòng điện hiệu dụng trên đường dây là $I = \\frac{P}{U\\cos\\varphi} = 50\\,\\text{A}$.',
            isTrue: true,
            explanationVi: `Đúng. $I = \\frac{10^6}{20000 \\times 1{,}0} = ${refTx.lineRmsCurrentAmps.toFixed(0)}\\,\\text{A}$.`,
          },
          {
            statementId: 'b',
            textVi: 'Công suất hao phí tỏa nhiệt trên đường dây là $P_{\\text{loss}} = I^2 R_{\\text{line}} = 50\\,\\text{kW}$.',
            isTrue: true,
            explanationVi: `Đúng. $P_{\\text{loss}} = 50^2 \\times 20 = 50\\,000\\,\\text{W} = ${refTx.linePowerLossKw.toFixed(0)}\\,\\text{kW}$.`,
          },
          {
            statementId: 'c',
            textVi: 'Độ sụt áp trên đường dây là $\\Delta U = I \\cdot R_{\\text{line}} = 1000\\,\\text{V} = 1{,}0\\,\\text{kV}$.',
            isTrue: true,
            explanationVi: `Đúng. $\\Delta U = 50 \\times 20 = ${refTx.lineVoltageDropVolts.toFixed(0)}\\,\\text{V}$.`,
          },
          {
            statementId: 'd',
            textVi: 'Nếu tăng điện áp truyền tải lên $U\' = 40\\,\\text{kV}$ (tăng $2$ lần), công suất hao phí trên dây sẽ tăng lên thành $200\\,\\text{kW}$.',
            isTrue: false,
            explanationVi: 'Sai. Khi $U$ tăng $2$ lần thì $I$ giảm $2$ lần ($25\\,\\text{A}$), nên $P_{\\text{loss}}$ giảm $4$ lần chỉ còn $12{,}5\\,\\text{kW}$.',
          },
        ],
      },
    ];

    const modeC: ACShortAnswerQuestion[] = [
      {
        id: 'tx_sa_1',
        questionNumber: 6,
        promptVi:
          'Một máy biến áp lý tưởng có $N_1 = 500$ vòng, $N_2 = 2500$ vòng và điện áp sơ cấp $U_1 = 220\\,\\text{V}$. Tính điện áp hiệu dụng thứ cấp $U_2$ (đơn vị $\\text{V}$).',
        expectedValue: refTx.secondaryRmsVoltageV,
        unit: 'V',
        tolerance: 1.0,
        explanationVi: `$U_2 = U_1 \\frac{N_2}{N_1} = 220 \\times \\frac{2500}{500} = ${refTx.secondaryRmsVoltageV.toFixed(0)}\\,\\text{V}$.`,
      },
      {
        id: 'tx_sa_2',
        questionNumber: 7,
        promptVi:
          'Truyền tải công suất $P = 1000\\,\\text{kW}$ ở điện áp hiệu dụng $U = 20\\,\\text{kV}$ với $\\cos\\varphi = 1{,}0$. Tính cường độ dòng điện hiệu dụng $I$ trên đường dây (đơn vị $\\text{A}$).',
        expectedValue: refTx.lineRmsCurrentAmps,
        unit: 'A',
        tolerance: 0.5,
        explanationVi: `$I = \\frac{P}{U\\cos\\varphi} = \\frac{1000\\,\\text{kW}}{20\\,\\text{kV} \\times 1} = ${refTx.lineRmsCurrentAmps.toFixed(0)}\\,\\text{A}$.`,
      },
      {
        id: 'tx_sa_3',
        questionNumber: 8,
        promptVi:
          'Với dòng điện truyền tải $I = 50\\,\\text{A}$ trên đường dây có tổng điện trở $R_{\\text{line}} = 20\\,\\Omega$, tính công suất hao phí $P_{\\text{loss}}$ trên đường dây (đơn vị $\\text{kW}$).',
        expectedValue: refTx.linePowerLossKw,
        unit: 'kW',
        tolerance: 0.5,
        explanationVi: `$P_{\\text{loss}} = I^2 R_{\\text{line}} = 50^2 \\times 20 = 50\\,000\\,\\text{W} = ${refTx.linePowerLossKw.toFixed(0)}\\,\\text{kW}$.`,
      },
    ];

    return {
      moduleId,
      modeA,
      modeB,
      modeC,
      totalQuestionCount: modeA.length + modeB.length + modeC.length,
    };
  }

  // Default / Module 5: problem_g12_ac_generator
  // Verified solver reference: N = 200 turns, B = 0.5 T, A = 0.02 m², n = 3000 rpm -> f = 50 Hz, ω = 100π rad/s
  // Φ_max = N*B*A = 2.0 Wb, E_max = N*B*A*ω = 200π V ≈ 628.32 V, E_rms = 100π*sqrt(2) ≈ 444.29 V
  const refGen = calculateACGeneratorOutput({
    turnsN: 200,
    magneticFieldTesla: 0.5,
    coilAreaM2: 0.02,
    rotationalSpeedRpm: 3000,
    initialPhaseRad: 0,
    loadResistanceOhms: 100,
  });

  const modeA: ACMultipleChoiceQuestion[] = [
    {
      id: 'gen_mcq_1',
      questionNumber: 1,
      promptVi:
        'Một khung dây dẫn phẳng gồm $N$ vòng dây, diện tích mỗi vòng là $A$, quay đều với tốc độ góc $\\omega$ quanh một trục cố định vuông góc với các đường sức của từ trường đều $\\vec{B}$. Nếu từ thông qua khung có biểu thức $\\Phi(t) = N B A \\cos(\\omega t + \\theta_0)$ thì suất điện động cảm ứng $e(t)$ trong khung có biểu thức chuẩn theo định luật Faraday là:',
      options: [
        { id: 'A', textVi: '$e(t) = -\\frac{d\\Phi}{dt} = N B A \\omega \\sin(\\omega t + \\theta_0)$' },
        { id: 'B', textVi: '$e(t) = N B A \\cos(\\omega t + \\theta_0)$' },
        { id: 'C', textVi: '$e(t) = -N B A \\omega \\cos(\\omega t + \\theta_0)$' },
        { id: 'D', textVi: '$e(t) = \\frac{N B A}{\\omega} \\sin(\\omega t + \\theta_0)$' },
      ],
      correctOptionId: 'A',
      explanationVi:
        'Theo định luật cảm ứng điện từ Faraday: $e(t) = -\\frac{d\\Phi}{dt} = -\\frac{d}{dt}[N B A \\cos(\\omega t + \\theta_0)] = N B A \\omega \\sin(\\omega t + \\theta_0) = E_{\\max}\\sin(\\omega t + \\theta_0)$.',
    },
    {
      id: 'gen_mcq_2',
      questionNumber: 2,
      promptVi:
        'Tại thời điểm mặt phẳng khung dây vuông góc với các đường sức từ ($\\vec{n} \\parallel \\vec{B}$, tức $\\theta = 0$ hoặc $\\theta = \\pi$), mối quan hệ giữa độ lớn từ thông $|\\Phi|$ và độ lớn suất điện động cảm ứng $|e|$ là:',
      options: [
        { id: 'A', textVi: 'Độ lớn từ thông $|\\Phi|$ đạt cực đại ($\\Phi_{\\max} = NBA$), còn suất điện động tức thời $e = 0$.' },
        { id: 'B', textVi: 'Cả từ thông $|\\Phi|$ và suất điện động $|e|$ đều đạt cực đại.' },
        { id: 'C', textVi: 'Từ thông $\\Phi = 0$, còn độ lớn suất điện động $|e|$ đạt cực đại $E_{\\max}$.' },
        { id: 'D', textVi: 'Cả từ thông $\\Phi$ và suất điện động $e$ đều bằng $0$.' },
      ],
      correctOptionId: 'A',
      explanationVi:
        'Vì $\\Phi(t) = \\Phi_{\\max}\\cos\\theta$ và $e(t) = E_{\\max}\\sin\\theta$ vuông pha với nhau: khi $\\theta = 0$ hoặc $\\pi$ thì $|\\cos\\theta| = 1$ ($|\\Phi| = \\Phi_{\\max}$) nhưng $\\sin\\theta = 0$ ($e = 0$). Ngược lại khi mặt phẳng khung song song với $\\vec{B}$ ($\\theta = \\pm\\pi/2$) thì $\\Phi = 0$ và $|e| = E_{\\max}$.',
    },
    {
      id: 'gen_mcq_3',
      questionNumber: 3,
      promptVi:
        'Một khung dây máy phát điện một cặp cực quay đều với tốc độ $n = 3000\\,\\text{vòng/phút}$ (rpm). Tần số dòng điện xoay chiều $f$ và tốc độ góc $\\omega$ của khung dây lần lượt là:',
      options: [
        { id: 'A', textVi: '$f = 50\\,\\text{Hz}$ và $\\omega = 100\\pi\\,\\text{rad/s}$' },
        { id: 'B', textVi: '$f = 3000\\,\\text{Hz}$ và $\\omega = 6000\\pi\\,\\text{rad/s}$' },
        { id: 'C', textVi: '$f = 60\\,\\text{Hz}$ và $\\omega = 120\\pi\\,\\text{rad/s}$' },
        { id: 'D', textVi: '$f = 25\\,\\text{Hz}$ và $\\omega = 50\\pi\\,\\text{rad/s}$' },
      ],
      correctOptionId: 'A',
      explanationVi: `Đổi từ vòng/phút (rpm) sang vòng/giây (Hz): $f = \\frac{n}{60} = \\frac{3000}{60} = ${refGen.electricalFrequencyHz.toFixed(0)}\\,\\text{Hz}$, suy ra $\\omega = 2\\pi f = 100\\pi\\,\\text{rad/s}$.`,
    },
  ];

  const modeB: ACTrueFalseQuestion[] = [
    {
      id: 'gen_tf_1',
      questionNumber: 4,
      stemVi:
        'Một khung dây phẳng gồm $N = 200$ vòng dây, diện tích mỗi vòng $A = 0{,}02\\,\\text{m}^2$, quay đều với tốc độ $n = 3000\\,\\text{vòng/phút}$ trong từ trường đều $B = 0{,}5\\,\\text{T}$. Xét tính đúng/sai của các mệnh đề sau:',
      statements: [
        {
          statementId: 'a',
          textVi: 'Từ thông cực đại gửi qua toàn bộ khung dây là $\\Phi_{\\max} = N B A = 2{,}0\\,\\text{Wb}$.',
          isTrue: true,
          explanationVi: `Đúng. $\\Phi_{\\max} = 200 \\times 0{,}5 \\times 0{,}02 = ${refGen.peakTotalFluxLinkageWb.toFixed(1)}\\,\\text{Wb}$.`,
        },
        {
          statementId: 'b',
          textVi: 'Suất điện động cực đại trong khung là $E_{\\max} = N B A \\omega = 200\\pi \\approx 628{,}32\\,\\text{V}$.',
          isTrue: true,
          explanationVi: `Đúng. Với $\\omega = 100\\pi\\,\\text{rad/s}$, $E_{\\max} = 2{,}0 \\times 100\\pi = 200\\pi \\approx ${refGen.peakEmfVolts.toFixed(2)}\\,\\text{V}$.`,
        },
        {
          statementId: 'c',
          textVi: 'Suất điện động hiệu dụng của máy phát là $E_{\\text{rms}} = \\frac{E_{\\max}}{2} = 100\\pi\\,\\text{V}$.',
          isTrue: false,
          explanationVi: `Sai. Với dòng xoay chiều hình sin, giá trị hiệu dụng bằng giá trị cực đại chia cho $\\sqrt{2}$ (chứ không phải chia $2$): $E_{\\text{rms}} = \\frac{E_{\\max}}{\\sqrt{2}} = 100\\sqrt{2}\\pi \\approx ${refGen.rmsEmfVolts.toFixed(2)}\\,\\text{V}$.`,
        },
        {
          statementId: 'd',
          textVi: 'Nếu đảo chiều quay của khung dây với cùng tốc độ góc $\\omega$, biên độ cực đại $E_{\\max}$ và giá trị hiệu dụng $E_{\\text{rms}}$ không đổi nhưng dấu pha tức thời của $e(t)$ đảo ngược.',
          isTrue: true,
          explanationVi: 'Đúng. Đảo chiều quay thay $\\omega t \\to -\\omega t$ nên $e(t)$ đổi dấu (lệch pha $\\pi$), trong khi $E_{\\max}$ và $E_{\\text{rms}}$ giữ nguyên.',
        },
      ],
    },
    {
      id: 'gen_tf_2',
      questionNumber: 5,
      stemVi:
        'Xét sự phụ thuộc của suất điện động máy phát điện xoay chiều vào các thông số cấu tạo:',
      statements: [
        {
          statementId: 'a',
          textVi: 'Khi tăng tốc độ quay $\\omega$ của rôto lên gấp đôi, cả tần số dòng điện $f$ và biên độ suất điện động $E_{\\max}$ đều tăng gấp đôi.',
          isTrue: true,
          explanationVi: 'Đúng. Vì $f = \\frac{\\omega}{2\\pi}$ và $E_{\\max} = N B A \\omega$ đều tỉ lệ thuận với $\\omega$.',
        },
        {
          statementId: 'b',
          textVi: 'Khi tăng số vòng dây $N$ lên gấp đôi (giữ nguyên $B, A, \\omega$), suất điện động hiệu dụng $E_{\\text{rms}}$ tăng gấp đôi nhưng tần số $f$ không đổi.',
          isTrue: true,
          explanationVi: 'Đúng. $E_{\\text{rms}} = \\frac{N B A \\omega}{\\sqrt{2}} \\propto N$, còn tần số $f$ chỉ phụ thuộc tốc độ quay.',
        },
        {
          statementId: 'c',
          textVi: 'Hai vành khuyên và chổi quét trong máy phát điện xoay chiều một pha có tác dụng chỉnh lưu dòng xoay chiều thành dòng một chiều.',
          isTrue: false,
          explanationVi: 'Sai. Hai vành khuyên nguyên vẹn giữ nguyên dòng điện xoay chiều đưa ra mạch ngoài; chỉ khi dùng cổ góp (vành bán khuyên xẻ rãnh) mới chỉnh lưu thành dòng một chiều nhấp nháy.',
        },
        {
          statementId: 'd',
          textVi: 'Suất điện động cảm ứng tức thời luôn thỏa mãn hệ thức vi phân Faraday $e(t) = -\\frac{d\\Phi(t)}{dt}$ tại mọi thời điểm.',
          isTrue: true,
          explanationVi: 'Đúng. Đây là định luật cơ bản nghiệm đúng tại mọi thời điểm $t$.',
        },
      ],
    },
  ];

  const modeC: ACShortAnswerQuestion[] = [
    {
      id: 'gen_sa_1',
      questionNumber: 6,
      promptVi:
        'Một khung dây có $N = 200$ vòng, diện tích $A = 0{,}02\\,\\text{m}^2$ đặt trong từ trường đều $B = 0{,}5\\,\\text{T}$. Tính từ thông cực đại $\\Phi_{\\max} = N B A$ gửi qua khung dây (đơn vị $\\text{Wb}$).',
      expectedValue: refGen.peakTotalFluxLinkageWb,
      unit: 'Wb',
      tolerance: 0.05,
      explanationVi: `$\\Phi_{\\max} = N B A = 200 \\times 0{,}5 \\times 0{,}02 = ${refGen.peakTotalFluxLinkageWb.toFixed(1)}\\,\\text{Wb}$.`,
    },
    {
      id: 'gen_sa_2',
      questionNumber: 7,
      promptVi:
        'Khung dây ở câu 6 ($\\Phi_{\\max} = 2{,}0\\,\\text{Wb}$) quay đều với tốc độ góc $\\omega = 100\\,\\text{rad/s}$. Tính suất điện động cực đại $E_{\\max}$ trong khung (đơn vị $\\text{V}$).',
      expectedValue: 200,
      unit: 'V',
      tolerance: 1.0,
      explanationVi: `$E_{\\max} = \\Phi_{\\max} \\cdot \\omega = 2{,}0 \\times 100 = 200\\,\\text{V}$.`,
    },
    {
      id: 'gen_sa_3',
      questionNumber: 8,
      promptVi:
        'Một khung dây máy phát một cặp cực quay đều với tốc độ $n = 3000\\,\\text{vòng/phút}$. Tính tần số dòng điện xoay chiều $f$ do máy phát ra (đơn vị $\\text{Hz}$).',
      expectedValue: refGen.electricalFrequencyHz,
      unit: 'Hz',
      tolerance: 0.5,
      explanationVi: `$f = \\frac{n}{60} = \\frac{3000}{60} = ${refGen.electricalFrequencyHz.toFixed(0)}\\,\\text{Hz}$.`,
    },
  ];

  return {
    moduleId,
    modeA,
    modeB,
    modeC,
    totalQuestionCount: modeA.length + modeB.length + modeC.length,
  };
}

// ============================================================================
// PART 10: EIGHT-STEP GUIDED SOLUTIONS FOR ALL FIVE AC MODULES
// ============================================================================

export interface ACProblemGuidedSolutionContext {
  rlcOutput?: ProblemSeriesRLCOutput;
  resonanceOutput?: ProblemElectricalResonanceOutput;
  powerOutput?: ProblemACPowerOutput;
  transformerOutput?: ProblemTransformerTransmissionOutput;
  generatorOutput?: ProblemACGeneratorOutput;
}

export function generateACProblemGuidedSolution(
  moduleId: ACProblemModuleId,
  ctx: ACProblemGuidedSolutionContext
): {
  moduleId: ACProblemModuleId;
  steps: SlidingRodGuidedStep[];
  commonMistakes: SlidingRodCommonMistake[];
} {
  if (moduleId === 'problem_g12_series_rlc_circuit') {
    const out =
      ctx.rlcOutput ??
      calculateProblemSeriesRLCCircuit({
        rmsVoltageV: 200,
        frequencyHz: 50,
        resistanceOhms: 60,
        inductanceHenries: 1.2 / Math.PI,
        capacitanceFarads: 1 / (4000 * Math.PI),
      });
    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Nhận diện cấu trúc mạch và bài toán vật lý (Identify the physical situation)',
          contentVi: `Đoạn mạch xoay chiều không phân nhánh gồm điện trở thuần R, cuộn cảm thuần L và tụ điện C mắc nối tiếp. Cùng một dòng điện tức thời i(t) chạy qua cả ba phần tử.`,
          formulaLatex: 'u(t) = u_R(t) + u_L(t) + u_C(t),\\qquad i_R(t) = i_L(t) = i_C(t) = i(t)',
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Tóm tắt các đại lượng đề bài đã cho (Extract the given quantities)',
          contentVi: `Điện áp hiệu dụng nguồn U = ${out.rmsVoltageV.toFixed(1)} V, tần số f = ${out.frequencyHz.toFixed(1)} Hz, điện trở R = ${out.resistanceOhms.toFixed(1)} Ω, độ tự cảm L = ${out.inductanceHenries.toFixed(4)} H, điện dung C = ${(out.capacitanceFarads * 1e6).toFixed(2)} μF.`,
          formulaLatex: `U = ${out.rmsVoltageV.toFixed(1)}\\,\\text{V},\\quad f = ${out.frequencyHz.toFixed(1)}\\,\\text{Hz},\\quad R = ${out.resistanceOhms.toFixed(1)}\\,\\Omega`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Quy đổi chuẩn đơn vị SI và tính tần số góc ω (Convert units to SI)',
          contentVi: `Tất cả thông số được đưa về đơn vị chuẩn SI (V, Hz, Ω, H, F). Tần số góc của dòng điện xoay chiều là:`,
          formulaLatex: `\\omega = 2\\pi f = 2\\pi \\times ${out.frequencyHz.toFixed(1)} = ${out.angularFrequencyRadPerSec.toFixed(2)}\\,\\text{rad/s}`,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Xác định các định luật vật lý chi phối (Identify governing physical laws)',
          contentVi:
            'Áp dụng định luật Ohm cho đoạn mạch xoay chiều RLC nối tiếp và phương pháp giản đồ vectơ quay Fresnel.',
          formulaLatex: '\\vec{U} = \\vec{U}_R + \\vec{U}_L + \\vec{U}_C,\\qquad I = \\frac{U}{Z}',
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Thiết lập hệ phương trình cảm kháng, dung kháng, tổng trở và độ lệch pha (Select equations)',
          contentVi:
            'Tính cảm kháng X_L, dung kháng X_C, tổng trở Z và góc lệch pha φ của điện áp so với dòng điện:',
          formulaLatex: 'X_L = \\omega L,\\quad X_C = \\frac{1}{\\omega C},\\quad Z = \\sqrt{R^2 + (X_L - X_C)^2},\\quad \\tan\\varphi = \\frac{X_L - X_C}{R}',
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Thay số tính toán cảm kháng, dung kháng và tổng trở (Substitute numerical values)',
          contentVi: `Thay các thông số hiện tại vào công thức:`,
          formulaLatex: `X_L = ${out.inductiveReactanceOhms.toFixed(2)}\\,\\Omega,\\quad X_C = ${out.capacitiveReactanceOhms.toFixed(2)}\\,\\Omega \\implies Z = \\sqrt{${out.resistanceOhms.toFixed(1)}^2 + (${out.inductiveReactanceOhms.toFixed(1)} - ${out.capacitiveReactanceOhms.toFixed(1)})^2} = ${out.impedanceOhms.toFixed(2)}\\,\\Omega`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Tính dòng điện hiệu dụng, điện áp từng phần tử và kiểm tra giản đồ Fresnel (Calculate & verify)',
          contentVi: `Dòng hiệu dụng I = ${out.rmsCurrentAmps.toFixed(3)} A (I_max = ${out.peakCurrentAmps.toFixed(3)} A). Điện áp hiệu dụng từng phần tử thỏa mãn chính xác hệ thức Pythagoras:`,
          formulaLatex: `U_R = ${out.rmsVoltageResistorV.toFixed(1)}\\,\\text{V},\\; U_L = ${out.rmsVoltageInductorV.toFixed(1)}\\,\\text{V},\\; U_C = ${out.rmsVoltageCapacitorV.toFixed(1)}\\,\\text{V} \\implies \\sqrt{U_R^2 + (U_L - U_C)^2} = ${out.phasorVoltageSumV.toFixed(1)}\\,\\text{V}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kết luận đáp số kèm đơn vị và ý nghĩa vật lý (Final answer & interpretation)',
          contentVi: `Tổng trở Z = ${out.impedanceOhms.toFixed(2)} Ω, dòng hiệu dụng I = ${out.rmsCurrentAmps.toFixed(3)} A, góc lệch pha φ = ${out.phaseDeg.toFixed(2)}° (${out.regime === 'inductive' ? 'Mạch có tính cảm kháng: u sớm pha hơn i' : out.regime === 'capacitive' ? 'Mạch có tính dung kháng: u trễ pha hơn i' : 'Mạch cộng hưởng: u cùng pha với i'}).`,
          formulaLatex: `I = ${out.rmsCurrentAmps.toFixed(3)}\\,\\text{A},\\qquad \\varphi = ${out.phaseDeg.toFixed(2)}^\\circ,\\qquad P = ${out.activePowerWatts.toFixed(1)}\\,\\text{W}`,
        },
      ],
      commonMistakes: [
        {
          id: 'rlc_mistake_algebraic_sum',
          mistakeTitleVi: 'Cộng đại số trực tiếp các điện áp hiệu dụng U = U_R + U_L + U_C',
          whyWrongVi:
            'Điện áp trên R, L, C lệch pha nhau từng đôi một góc 90° hoặc 180°, không cùng pha nên không thể cộng đại số các giá trị hiệu dụng.',
          correctPrincipleVi:
            'Phải cộng vectơ trên giản đồ Fresnel: U = sqrt(U_R² + (U_L - U_C)²). Chỉ các giá trị tức thời mới thỏa mãn u(t) = u_R(t) + u_L(t) + u_C(t).',
        },
        {
          id: 'rlc_mistake_rms_peak_mix',
          mistakeTitleVi: 'Trộn lẫn giá trị hiệu dụng (U, I) và giá trị cực đại (U_0, I_0) trong cùng một công thức',
          whyWrongVi:
            'Lấy biên độ cực đại U_0 trong phương trình u = U_0·cos(ωt) chia cho Z nhưng lại ghi là dòng hiệu dụng I.',
          correctPrincipleVi:
            'Luôn phân biệt rõ: I = U / Z (hiệu dụng) và I_0 = U_0 / Z = I·sqrt(2) (cực đại).',
        },
      ],
    };
  }

  if (moduleId === 'problem_g12_electrical_resonance') {
    const out =
      ctx.resonanceOutput ??
      calculateProblemElectricalResonance({
        rmsVoltageV: 120,
        frequencyHz: 50,
        resistanceOhms: 30,
        inductanceHenries: 1 / Math.PI,
        capacitanceFarads: 1e-4 / Math.PI,
      });
    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Nhận diện hiện tượng cộng hưởng điện trong mạch RLC nối tiếp',
          contentVi:
            'Khảo sát sự biến thiên của tổng trở Z và dòng điện hiệu dụng I khi thay đổi tần số f (hoặc L, C) để tìm điểm cực trị dòng điện.',
          formulaLatex: 'X_L(f) = 2\\pi f L,\\qquad X_C(f) = \\frac{1}{2\\pi f C}',
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Tóm tắt các thông số của mạch',
          contentVi: `Điện áp nguồn U = ${out.circuitAtCurrentFrequency.rmsVoltageV.toFixed(1)} V, điện trở R = ${out.circuitAtCurrentFrequency.resistanceOhms.toFixed(1)} Ω, L = ${out.circuitAtCurrentFrequency.inductanceHenries.toFixed(4)} H, C = ${(out.circuitAtCurrentFrequency.capacitanceFarads * 1e6).toFixed(2)} μF.`,
          formulaLatex: `R = ${out.circuitAtCurrentFrequency.resistanceOhms.toFixed(1)}\\,\\Omega,\\quad L = ${out.circuitAtCurrentFrequency.inductanceHenries.toFixed(4)}\\,\\text{H},\\quad C = ${(out.circuitAtCurrentFrequency.capacitanceFarads * 1e6).toFixed(2)}\\,\\mu\\text{F}`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Quy đổi đơn vị chuẩn SI',
          contentVi: 'Đổi điện dung từ microfara (μF) sang fara (F = 10^-6 μF) và độ tự cảm sang henry (H).',
          formulaLatex: `C = ${out.circuitAtCurrentFrequency.capacitanceFarads.toExponential(3)}\\,\\text{F}`,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Điều kiện vật lý xảy ra cộng hưởng điện',
          contentVi:
            'Cộng hưởng điện xảy ra khi cảm kháng bằng dung kháng (X_L = X_C), làm thành phần kháng (X_L - X_C) triệt tiêu hoàn toàn:',
          formulaLatex: 'X_L = X_C \\iff \\omega_0 L = \\frac{1}{\\omega_0 C} \\iff \\omega_0 = \\frac{1}{\\sqrt{LC}}',
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Chọn hệ phương trình cực trị tại cộng hưởng',
          contentVi:
            'Khi ω = ω_0 (f = f_0), tổng trở đạt cực tiểu Z_min = R, dòng điện đạt cực đại I_max = U / R và góc lệch pha φ = 0:',
          formulaLatex: 'f_0 = \\frac{1}{2\\pi\\sqrt{LC}},\\quad Z_{\\min} = R,\\quad I_{\\max} = \\frac{U}{R},\\quad \\varphi = 0,\\quad P_{\\max} = \\frac{U^2}{R}',
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Thay số tính tần số cộng hưởng f_0 và hệ số phẩm chất Q',
          contentVi: `Thay L và C vào công thức tần số cộng hưởng:`,
          formulaLatex: `\\omega_0 = ${out.resonanceAngularFrequencyRadPerSec.toFixed(2)}\\,\\text{rad/s},\\quad f_0 = ${out.resonanceFrequencyHz.toFixed(2)}\\,\\text{Hz},\\quad Q = \\frac{1}{R}\\sqrt{\\frac{L}{C}} = ${out.qualityFactorQ.toFixed(2)}`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Tính các đại lượng tại điểm cộng hưởng và kiểm tra điện áp trên L, C',
          contentVi: `Tại f = f_0: I_max = ${out.maxRmsCurrentAtResonanceAmps.toFixed(2)} A, U_R = U = ${out.resonantVoltageResistorV.toFixed(1)} V, còn U_L = U_C = Q·U = ${out.resonantVoltageInductorV.toFixed(1)} V.`,
          formulaLatex: `I_{\\max} = ${out.maxRmsCurrentAtResonanceAmps.toFixed(2)}\\,\\text{A},\\quad U_R = ${out.resonantVoltageResistorV.toFixed(1)}\\,\\text{V},\\quad U_L = U_C = ${out.resonantVoltageInductorV.toFixed(1)}\\,\\text{V}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kết luận và giải thích bản chất vật lý',
          contentVi: `Khi cộng hưởng (f = f_0 = ${out.resonanceFrequencyHz.toFixed(2)} Hz), dòng điện cực đại vì U_L và U_C có cùng độ lớn nhưng ngược pha 180° nên tự triệt tiêu nhau. Nếu Q > 1, điện áp trên L và C lớn gấp Q lần điện áp nguồn (hiện tượng quá áp cộng hưởng).`,
          formulaLatex: '\\vec{U}_L + \\vec{U}_C = \\vec{0} \\implies \\vec{U} = \\vec{U}_R',
        },
      ],
      commonMistakes: [
        {
          id: 'res_mistake_ul_uc_equal_u',
          mistakeTitleVi: 'Ngộ nhận rằng khi cộng hưởng thì mọi phần tử đều có điện áp bằng điện áp nguồn (U_R = U_L = U_C = U)',
          whyWrongVi:
            'Chỉ có U_R = I_max·R = U. Còn U_L = U_C = I_max·X_L = (X_L / R)·U = Q·U hoàn toàn có thể lớn hơn nhiều lần hoặc nhỏ hơn U tùy thuộc hệ số phẩm chất Q.',
          correctPrincipleVi:
            'Tại cộng hưởng: U_R = U và U_L = U_C = Q·U. Vectơ U_L và U_C triệt tiêu nhau do ngược pha, không phải do bằng 0 hay bằng U.',
        },
        {
          id: 'res_mistake_r_affects_f0',
          mistakeTitleVi: 'Cho rằng thay đổi điện trở R sẽ làm dịch chuyển tần số cộng hưởng f_0',
          whyWrongVi:
            'Nhầm lẫn giữa độ cao/độ nhọn của đỉnh cộng hưởng I_max = U/R với hoành độ tần số cộng hưởng f_0.',
          correctPrincipleVi:
            'Điện trở R chỉ quyết định độ nhọn của đường cong cộng hưởng và giá trị I_max = U/R; tần số cộng hưởng f_0 = 1/(2π·sqrt(LC)) chỉ phụ thuộc L và C.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g12_ac_power_power_factor') {
    const out =
      ctx.powerOutput ??
      calculateProblemACPowerAndFactor({
        rmsVoltageV: 200,
        frequencyHz: 50,
        resistanceOhms: 60,
        inductanceHenries: 0.8 / Math.PI,
        capacitanceFarads: 0,
        bypassSeriesCapacitor: true,
        targetPowerFactorCosPhi: 0.95,
      });
    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Nhận diện bài toán công suất xoay chiều và bù hệ số công suất',
          contentVi:
            'Phân tích tam giác công suất (P, Q, S) của tải xoay chiều và tính toán tụ điện mắc song song để nâng hệ số công suất cos φ.',
          formulaLatex: 'S^2 = P^2 + Q^2,\\qquad \\cos\\varphi = \\frac{P}{S} = \\frac{R}{Z}',
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Tóm tắt thông số tải và nguồn điện',
          contentVi: `Điện áp hiệu dụng U = ${out.rmsVoltageV.toFixed(1)} V, f = ${out.frequencyHz.toFixed(1)} Hz, R = ${out.resistanceOhms.toFixed(1)} Ω, X_L = ${out.inductiveReactanceOhms.toFixed(1)} Ω, X_C = ${out.capacitiveReactanceOhms.toFixed(1)} Ω, hệ số công suất mục tiêu cos φ_target = ${out.targetPowerFactorCosPhi.toFixed(2)}.`,
          formulaLatex: `U = ${out.rmsVoltageV.toFixed(1)}\\,\\text{V},\\quad Z = ${out.impedanceOhms.toFixed(2)}\\,\\Omega,\\quad I_1 = ${out.initialRmsCurrentAmps.toFixed(2)}\\,\\text{A}`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Quy đổi đơn vị chuẩn SI',
          contentVi:
            'Đơn vị chuẩn: công suất tác dụng P tính bằng oát (W), công suất phản kháng Q tính bằng var (volt-ampere phản kháng), công suất biểu kiến S tính bằng VA.',
          formulaLatex: '\\text{Đơn vị: } P\\,[\\text{W}],\\quad Q\\,[\\text{var}],\\quad S\\,[\\text{VA}]',
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Các định luật chi phối công suất và bù công suất phản kháng',
          contentVi:
            'Chỉ có điện trở thuần R tiêu thụ công suất tác dụng P = I²R. Khi mắc tụ điện song song ở điện áp nguồn U cố định, công suất tác dụng P của tải giữ nguyên không đổi.',
          formulaLatex: 'P = UI\\cos\\varphi = I^2 R,\\qquad Q = UI\\sin\\varphi,\\qquad S = UI',
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Thiết lập công thức tính dung lượng tụ bù song song',
          contentVi:
            'Với tải cảm kháng (φ_1 > 0), để nâng hệ số công suất từ cos φ_1 lên cos φ_2 (với φ_2 < φ_1), công suất phản kháng của bộ tụ bù và điện dung cần thiết là:',
          formulaLatex: 'Q_c = P(\\tan\\varphi_1 - \\tan\\varphi_2),\\qquad C_{\\text{bù}} = \\frac{Q_c}{\\omega U^2}',
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Thay số tính P, Q, S trước khi bù',
          contentVi: `Trước khi bù: cos φ_1 = ${out.initialPowerFactorCosPhi.toFixed(3)}, φ_1 = ${out.initialPhaseDeg.toFixed(2)}°:`,
          formulaLatex: `P = ${out.activePowerWatts.toFixed(1)}\\,\\text{W},\\quad Q_1 = ${out.reactivePowerVar.toFixed(1)}\\,\\text{var},\\quad S_1 = ${out.apparentPowerVA.toFixed(1)}\\,\\text{VA}`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Tính điện dung tụ bù và dòng điện sau khi bù',
          contentVi: out.isCompensationFeasible
            ? `Cần bù Q_c = ${out.requiredCompensationReactivePowerVar.toFixed(1)} var ⇒ C_bù = ${(out.requiredParallelCapacitanceMicroFarads ?? 0).toFixed(2)} μF. Dòng điện đường dây giảm từ ${out.initialRmsCurrentAmps.toFixed(2)} A xuống ${out.correctedLineRmsCurrentAmps.toFixed(2)} A.`
            : out.compensationStatusMessageVi,
          formulaLatex: out.isCompensationFeasible
            ? `C_{\\text{bù}} = ${(out.requiredParallelCapacitanceMicroFarads ?? 0).toFixed(2)}\\,\\mu\\text{F},\\qquad I_{\\text{sau bù}} = ${out.correctedLineRmsCurrentAmps.toFixed(2)}\\,\\text{A}`
            : 'Q_c = 0\\,\\text{var}',
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kết luận và kiểm chứng tam giác công suất',
          contentVi: `Sai số tam giác công suất |S - sqrt(P² + Q²)| = ${out.powerTriangleResidualVA.toExponential(2)} VA = 0. Mắc tụ bù song song giúp giảm ${out.currentReductionPercent.toFixed(1)}% dòng điện trên đường dây cấp nguồn.`,
          formulaLatex: `\\sqrt{P^2 + Q^2} = ${out.apparentPowerVA.toFixed(1)}\\,\\text{VA} = S`,
        },
      ],
      commonMistakes: [
        {
          id: 'pwr_mistake_units',
          mistakeTitleVi: 'Dùng chung đơn vị W cho cả ba loại công suất P, Q, S',
          whyWrongVi:
            'Q và S không phải công suất tiêu thụ nhiệt trung bình nên trong kỹ thuật điện không ghi đơn vị W để tránh nhầm lẫn.',
          correctPrincipleVi:
            'Phân biệt nghiêm ngặt: P có đơn vị W (hoặc kW), Q có đơn vị var (hoặc kvar), S có đơn vị VA (hoặc kVA).',
        },
        {
          id: 'pwr_mistake_negative_c',
          mistakeTitleVi: 'Áp dụng máy móc công thức tụ bù dẫn đến điện dung âm C < 0',
          whyWrongVi:
            'Khi tải mang tính dung kháng (Q < 0) hoặc khi cos φ hiện tại đã cao hơn cos φ mục tiêu, công thức P(tan φ_1 - tan φ_2) cho giá trị âm.',
          correctPrincipleVi:
            'Chỉ bù bằng tụ điện song song khi tải có tính cảm kháng (φ_1 > 0) và cos φ_target > cos φ_initial.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g12_transformer_power_transmission') {
    const out =
      ctx.transformerOutput ??
      calculateTransformerOutput({
        primaryTurnsN1: 500,
        secondaryTurnsN2: 2000,
        primaryRmsVoltageV: 220,
        loadResistanceOhms: 100,
        loadPowerFactorCosPhi: 1.0,
        isIdealTransformer: true,
        transmittedActivePowerKw: 1000,
        transmissionRmsVoltageKv: 22,
        transmissionPowerFactorCosPhi: 0.9,
        totalLineResistanceOhms: 10,
      });
    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Nhận diện mô hình Máy biến áp và Đường dây truyền tải điện năng',
          contentVi:
            'Bài toán gồm hai phần liên hoàn: (1) Biến đổi điện áp xoay chiều qua máy biến áp (lý tưởng hoặc có hiệu suất η); (2) Tính dòng điện và công suất hao phí tỏa nhiệt trên đường dây truyền tải đi xa.',
          formulaLatex: '\\frac{U_2}{U_1} = \\frac{N_2}{N_1},\\qquad P_{\\text{loss}} = I_{\\text{line}}^2 R_{\\text{line}}',
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Tóm tắt các đại lượng đã cho',
          contentVi: `Máy biến áp: N_1 = ${out.primaryTurnsN1} vòng, N_2 = ${out.secondaryTurnsN2} vòng, U_1 = ${out.primaryRmsVoltageV.toFixed(0)} V, R_load = ${out.loadResistanceOhms.toFixed(0)} Ω, η = ${out.transformerEfficiencyPercent.toFixed(1)}%. Đường dây: P = ${out.transmittedActivePowerKw.toFixed(0)} kW, U_tx = ${out.transmissionRmsVoltageKv.toFixed(1)} kV, cos φ = ${out.transmissionPowerFactorCosPhi.toFixed(2)}, R_line = ${out.totalLineResistanceOhms.toFixed(1)} Ω.`,
          formulaLatex: `k = \\frac{N_2}{N_1} = ${out.turnsRatioN2OverN1.toFixed(2)},\\quad P = ${out.transmittedActivePowerKw.toFixed(0)}\\,\\text{kW},\\quad U = ${out.transmissionRmsVoltageKv.toFixed(1)}\\,\\text{kV}`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Quy đổi công suất và điện áp truyền tải sang đơn vị chuẩn SI (W và V)',
          contentVi: `Đổi kW sang W (nhân 10^3) và kV sang V (nhân 10^3) trước khi tính dòng điện và hao phí:`,
          formulaLatex: `P = ${out.transmittedActivePowerWatts.toExponential(3)}\\,\\text{W},\\qquad U = ${out.transmissionRmsVoltageVolts.toExponential(3)}\\,\\text{V}`,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Xác định định luật cảm ứng điện từ và định luật Joule – Lenz',
          contentVi:
            'Từ thông biến thiên như nhau qua mỗi vòng dây sơ cấp và thứ cấp sinh ra tỉ số điện áp U_2/U_1 = N_2/N_1. Trên đường dây có điện trở R_line, dòng điện I gây công suất tỏa nhiệt Joule I²R_line.',
          formulaLatex: 'U_2 = U_1\\frac{N_2}{N_1},\\qquad \\eta_{\\text{MBA}} = \\frac{P_2}{P_1}',
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Chọn công thức tính dòng truyền tải, công suất hao phí và hiệu suất',
          contentVi:
            'Với U là điện áp hiệu dụng phía đầu đường dây truyền tải:',
          formulaLatex: 'I = \\frac{P}{U\\cos\\varphi},\\qquad P_{\\text{loss}} = I^2 R_{\\text{line}} = \\frac{P^2 R_{\\text{line}}}{U^2\\cos^2\\varphi},\\qquad \\eta = \\frac{P}{P + P_{\\text{loss}}}',
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Thay số tính các thông số máy biến áp',
          contentVi: `Điện áp thứ cấp U_2 = ${out.secondaryRmsVoltageV.toFixed(1)} V, dòng thứ cấp I_2 = ${out.secondaryRmsCurrentAmps.toFixed(2)} A, dòng sơ cấp thực tế I_1 = ${out.actualPrimaryRmsCurrentAmps.toFixed(2)} A:`,
          formulaLatex: `U_2 = ${out.secondaryRmsVoltageV.toFixed(1)}\\,\\text{V},\\quad P_2 = ${out.secondaryActivePowerWatts.toFixed(1)}\\,\\text{W},\\quad P_1 = \\frac{P_2}{\\eta} = ${out.primaryActivePowerWatts.toFixed(1)}\\,\\text{W}`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Thay số tính dòng điện đường dây và công suất hao phí truyền tải',
          contentVi: `Dòng điện trên đường dây và công suất tỏa nhiệt hao phí là:`,
          formulaLatex: `I = ${out.lineRmsCurrentAmps.toFixed(2)}\\,\\text{A},\\qquad P_{\\text{loss}} = I^2 R_{\\text{line}} = ${out.linePowerLossKw.toFixed(2)}\\,\\text{kW}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kết luận hiệu suất và bài học giảm hao phí truyền tải',
          contentVi: `Hiệu suất theo công thức chuẩn P/(P + P_loss) = ${out.efficiencyPoverPplusPlossPercent.toFixed(2)}% (tỉ lệ điện năng nhận được (P - P_loss)/P = ${out.efficiencyDeliveredOverSentPercent.toFixed(2)}%). Nâng cao điện áp truyền tải U bằng máy tăng áp là biện pháp hiệu quả nhất vì P_loss giảm tỉ lệ nghịch với U².`,
          formulaLatex: `P_{\\text{loss}} \\propto \\frac{1}{U^2} \\implies \\text{Tăng } U \\text{ lên } M \\text{ lần thì } P_{\\text{loss}} \\text{ giảm } M^2 \\text{ lần}`,
        },
      ],
      commonMistakes: [
        {
          id: 'tx_mistake_u_over_r',
          mistakeTitleVi: 'Tính công suất hao phí trên đường dây bằng công thức sai P_loss = U² / R_line',
          whyWrongVi:
            'U là điện áp hiệu dụng giữa hai dây pha cấp cho cả hộ tiêu thụ phía cuối đường dây, KHÔNG phải độ sụt áp ΔU = I·R_line rơi riêng trên điện trở dây dẫn.',
          correctPrincipleVi:
            'Luôn tính dòng điện trên dây trước: I = P / (U·cos φ), sau đó tính hao phí P_loss = I²·R_line = (ΔU)² / R_line.',
        },
        {
          id: 'tx_mistake_non_ideal_current',
          mistakeTitleVi: 'Áp dụng I_1 / I_2 = N_2 / N_1 nguyên vẹn khi máy biến áp có hiệu suất η < 100%',
          whyWrongVi:
            'Công thức I_1 / I_2 = N_2 / N_1 được suy ra từ giả thiết P_1 = P_2 (η = 100%). Khi có tổn hao, P_1 = P_2 / η > P_2.',
          correctPrincipleVi:
            'Khi η < 100%, phải tính công suất đầu vào P_1 = P_2 / η trước rồi suy ra dòng điện sơ cấp I_1 = P_1 / (U_1·cos φ_1).',
        },
      ],
    };
  }

  // Default / Module 5: problem_g12_ac_generator
  const out =
    ctx.generatorOutput ??
    calculateACGeneratorOutput({
      turnsN: 200,
      magneticFieldTesla: 0.5,
      coilAreaM2: 0.02,
      rotationalSpeedRpm: 3000,
      initialPhaseRad: 0,
      loadResistanceOhms: 50,
    });
  return {
    moduleId: 'problem_g12_ac_generator',
    steps: [
      {
        stepNumber: 1,
        titleVi: 'Bước 1 — Nhận diện mô hình vật lý Máy phát điện xoay chiều khung dây quay đều',
        contentVi:
          'Khung dây phẳng gồm N vòng dây quay đều với tốc độ góc ω trong từ trường đều B, làm từ thông gửi qua khung biến thiên điều hòa theo thời gian.',
        formulaLatex: '\\theta(t) = \\pm\\omega t + \\theta_0,\\qquad \\Phi(t) = N B A \\cos\\theta(t)',
      },
      {
        stepNumber: 2,
        titleVi: 'Bước 2 — Tóm tắt các đại lượng đã cho',
        contentVi: `Số vòng dây N = ${out.turnsN} vòng, cảm ứng từ B = ${out.magneticFieldTesla.toFixed(2)} T, diện tích vòng dây A = ${out.coilAreaM2.toFixed(4)} m², tốc độ quay n = ${out.rotationalSpeedRpm.toFixed(0)} vòng/phút (ω = ${out.angularVelocityRadPerSec.toFixed(2)} rad/s), pha ban đầu θ_0 = ${out.initialPhaseDeg.toFixed(1)}°.`,
        formulaLatex: `N = ${out.turnsN},\\quad B = ${out.magneticFieldTesla.toFixed(2)}\\,\\text{T},\\quad A = ${out.coilAreaM2.toFixed(4)}\\,\\text{m}^2,\\quad \\omega = ${out.angularVelocityRadPerSec.toFixed(2)}\\,\\text{rad/s}`,
      },
      {
        stepNumber: 3,
        titleVi: 'Bước 3 — Quy đổi đơn vị chuẩn SI (đặc biệt là tốc độ quay rpm sang rad/s và Hz)',
        contentVi:
          'Nếu tốc độ quay cho theo vòng/phút (rpm), đổi sang tần số f (Hz = vòng/giây) và tần số góc ω (rad/s):',
        formulaLatex: `f = \\frac{n}{60} = ${out.electricalFrequencyHz.toFixed(2)}\\,\\text{Hz},\\qquad \\omega = \\frac{2\\pi n}{60} = 2\\pi f = ${out.angularVelocityRadPerSec.toFixed(2)}\\,\\text{rad/s}`,
      },
      {
        stepNumber: 4,
        titleVi: 'Bước 4 — Áp dụng định luật cảm ứng điện từ Faraday',
        contentVi:
          'Suất điện động cảm ứng tức thời trong khung dây bằng đạo hàm bậc nhất theo thời gian của từ thông lấy dấu trừ:',
        formulaLatex: 'e(t) = -\\frac{d\\Phi(t)}{dt} = -\\frac{d}{dt}\\left[N B A \\cos(\\omega t + \\theta_0)\\right] = N B A \\omega \\sin(\\omega t + \\theta_0)',
      },
      {
        stepNumber: 5,
        titleVi: 'Bước 5 — Chọn công thức tính giá trị cực đại và giá trị hiệu dụng',
        contentVi:
          'Biên độ từ thông cực đại Φ_max, suất điện động cực đại E_max và suất điện động hiệu dụng E_rms:',
        formulaLatex: '\\Phi_{\\max} = N B A,\\qquad E_{\\max} = N B A \\omega,\\qquad E_{\\text{rms}} = \\frac{E_{\\max}}{\\sqrt{2}}',
      },
      {
        stepNumber: 6,
        titleVi: 'Bước 6 — Thay số tính toán Φ_max, E_max và E_rms',
        contentVi: `Thay các giá trị SI vào hệ công thức:`,
        formulaLatex: `\\Phi_{\\max} = ${out.peakTotalFluxLinkageWb.toFixed(3)}\\,\\text{Wb},\\quad E_{\\max} = ${out.peakEmfVolts.toFixed(2)}\\,\\text{V},\\quad E_{\\text{rms}} = ${out.rmsEmfVolts.toFixed(2)}\\,\\text{V}`,
      },
      {
        stepNumber: 7,
        titleVi: 'Bước 7 — Kiểm chứng số định luật Faraday tại thời điểm đang xét',
        contentVi: `Tại t = ${out.evaluatedPoint.timeMs.toFixed(2)} ms (góc θ = ${out.evaluatedPoint.angleDeg.toFixed(1)}°): Φ(t) = ${out.evaluatedPoint.magneticFluxWb.toFixed(3)} Wb, e(t) = ${out.evaluatedPoint.inducedEmfVolts.toFixed(2)} V, sai số đạo hàm số |e(t) - (-dΦ/dt)| = ${out.maxFaradayLawNumericalErrorVolts.toExponential(2)} V.`,
        formulaLatex: `e(t) = ${out.evaluatedPoint.inducedEmfVolts.toFixed(2)}\\,\\text{V},\\qquad -\\frac{d\\Phi}{dt}\\Big|_{\\text{số}} = ${out.evaluatedPoint.numericalMinusDPhiDtVolts.toFixed(2)}\\,\\text{V}`,
      },
      {
        stepNumber: 8,
        titleVi: 'Bước 8 — Kết luận và ý nghĩa lệch pha vuông góc giữa Φ(t) và e(t)',
        contentVi: `Máy phát tạo ra suất điện động xoay chiều tần số f = ${out.electricalFrequencyHz.toFixed(2)} Hz, E_rms = ${out.rmsEmfVolts.toFixed(2)} V. Suất điện động e(t) luôn trễ pha π/2 so với từ thông Φ(t) (hoặc vuông pha: khi |Φ| cực đại thì e = 0; khi Φ = 0 thì |e| = E_max).`,
        formulaLatex: '\\left(\\frac{\\Phi(t)}{\\Phi_{\\max}}\\right)^2 + \\left(\\frac{e(t)}{E_{\\max}}\\right)^2 = \\cos^2\\theta + \\sin^2\\theta = 1',
      },
    ],
    commonMistakes: [
      {
        id: 'gen_mistake_rpm_hz',
        mistakeTitleVi: 'Thay trực tiếp tốc độ quay n (vòng/phút) vào vị trí của tần số f (vòng/giây)',
        whyWrongVi:
          'Quên chia cho 60 giây/phút làm tần số góc ω = 2πf và suất điện động E_max bị tính sai gấp 60 lần.',
        correctPrincipleVi:
          'Luôn đổi n (rpm) sang tần số f (Hz) bằng công thức f = n / 60, suy ra ω = 2πn / 60 (rad/s).',
      },
      {
        id: 'gen_mistake_angle_plane_vs_normal',
        mistakeTitleVi: 'Nhầm góc giữa B và mặt phẳng khung dây với góc θ giữa B và pháp tuyến n của khung',
        whyWrongVi:
          'Trong công thức chuẩn Φ = N·B·A·cos θ, góc θ là góc hợp bởi vectơ cảm ứng từ B và vectơ pháp tuyến n của mặt phẳng khung dây.',
        correctPrincipleVi:
          'Nếu đề bài cho góc α giữa B và mặt phẳng khung dây thì phải đổi θ = 90° - α (hoặc dùng sin α = cos θ).',
      },
    ],
  };
}

// ============================================================================
// THPTQG PROBLEM LAB — MECHANICAL OSCILLATIONS CLUSTER (GRADE 11)
// Reuses calculateHarmonicOscillation & calculateDampedForcedResonance
// ============================================================================

export type MechanicalOscillationModuleId =
  | 'problem_g11_simple_harmonic_motion'
  | 'problem_g11_simple_pendulum'
  | 'problem_g11_damped_forced_oscillations'
  | 'problem_g11_mechanical_resonance';

// ----------------------------------------------------------------------------
// MODULE 1: SIMPLE HARMONIC MOTION AND SPRING OSCILLATORS
// (problem_g11_simple_harmonic_motion)
// ----------------------------------------------------------------------------

export type SpringOrientationMode = 'horizontal' | 'vertical';
export type SHMInitialConditionMode = 'amplitude_phase' | 'initial_state';

export interface ProblemSimpleHarmonicMotionInput {
  orientation?: SpringOrientationMode;
  massKg: number; // m (kg, > 0)
  springConstantNPerM: number; // k (N/m, > 0)
  inputMode?: SHMInitialConditionMode;
  amplitudeCm?: number; // A (cm, >= 0) when inputMode === 'amplitude_phase'
  initialPhaseDeg?: number; // φ (deg) when inputMode === 'amplitude_phase'
  initialDisplacementCm?: number; // x0 (cm) when inputMode === 'initial_state'
  initialVelocityCmPerS?: number; // v0 (cm/s) when inputMode === 'initial_state'
  gravityMps2?: number; // g (m/s², > 0, default 9.8)
  evaluatedTimeSec?: number; // t (s, >= 0)
}

export interface SHMWaveformSamplePoint {
  timeSec: number;
  displacementCm: number;
  displacementM: number;
  velocityCmPerS: number;
  velocityMps: number;
  accelerationMps2: number;
  accelerationCmPerS2: number;
  restoringForceN: number;
  elasticForceSignedN: number;
  elasticForceMagnitudeN: number;
  springExtensionM: number;
  kineticEnergyJ: number;
  potentialEnergyJ: number;
  totalMechanicalEnergyJ: number;
}

export interface SHMPhaseSpacePoint {
  displacementCm: number;
  velocityCmPerS: number;
}

export interface ProblemSimpleHarmonicMotionOutput {
  orientation: SpringOrientationMode;
  inputMode: SHMInitialConditionMode;
  massKg: number;
  springConstantNPerM: number;
  gravityMps2: number;
  angularFrequencyRadPerSec: number;
  periodSeconds: number;
  frequencyHz: number;
  energyFrequencyHz: number;
  amplitudeM: number;
  amplitudeCm: number;
  initialPhaseRad: number;
  initialPhaseDeg: number;
  initialDisplacementM: number;
  initialDisplacementCm: number;
  initialVelocityMps: number;
  initialVelocityCmPerS: number;
  evaluatedTimeSec: number;
  phaseAtTimeRad: number;
  phaseAtTimeDeg: number;
  displacementM: number;
  displacementCm: number;
  velocityMps: number;
  velocityCmPerS: number;
  accelerationMps2: number;
  accelerationCmPerS2: number;
  maxSpeedMps: number;
  maxSpeedCmPerS: number;
  maxAccelerationMps2: number;
  maxAccelerationCmPerS2: number;
  restoringForceN: number;
  maxRestoringForceN: number;
  // Vertical spring equilibrium & elastic force quantities
  staticEquilibriumExtensionM: number;
  staticEquilibriumExtensionCm: number;
  instantaneousSpringDeformationM: number;
  instantaneousSpringDeformationCm: number;
  instantaneousElasticForceMagnitudeN: number;
  maxElasticForceN: number;
  minElasticForceN: number;
  isSpringCompressedAtZeroForcePossible: boolean;
  compressionTimePerPeriodSec: number;
  extensionTimePerPeriodSec: number;
  // Energy & distance traveled
  kineticEnergyJ: number;
  potentialEnergyJ: number;
  totalMechanicalEnergyJ: number;
  totalDistanceTraveledM: number;
  totalDistanceTraveledCm: number;
  distancePerPeriodCm: number;
  canonicalHarmonicOutput: HarmonicOscillationOutput;
  waveformSamples: SHMWaveformSamplePoint[];
  phaseSpaceCurve: SHMPhaseSpacePoint[];
}

/**
 * Exact total distance traveled S(t) = \int_0^t |v(\tau)| d\tau for x(\tau) = A cos(\omega \tau + \varphi)
 */
export function calculateExactSHMDistanceTraveledMeters(
  amplitudeM: number,
  omegaRadPerSec: number,
  initialPhaseRad: number,
  timeSec: number
): number {
  const A = Math.max(0, amplitudeM);
  const omega = Math.max(0, omegaRadPerSec);
  const t = Math.max(0, timeSec);
  if (A <= 1e-12 || omega <= 1e-12 || t <= 1e-12) return 0;

  const totalPhaseDelta = omega * t;
  const fullHalfPeriods = Math.floor(totalPhaseDelta / Math.PI);
  const remainingDelta = totalPhaseDelta - fullHalfPeriods * Math.PI;
  const phiStart = initialPhaseRad + fullHalfPeriods * Math.PI;
  const phiEnd = phiStart + remainingDelta;

  // Within [phiStart, phiEnd] of length < pi, cos(phi) can have at most one extremum at k*pi
  const kTurn = Math.ceil(phiStart / Math.PI);
  const turnPhi = kTurn * Math.PI;

  let remDist = 0;
  if (turnPhi > phiStart && turnPhi < phiEnd) {
    remDist =
      A * Math.abs(Math.cos(turnPhi) - Math.cos(phiStart)) +
      A * Math.abs(Math.cos(phiEnd) - Math.cos(turnPhi));
  } else {
    remDist = A * Math.abs(Math.cos(phiEnd) - Math.cos(phiStart));
  }

  return fullHalfPeriods * 2 * A + remDist;
}

export function solveProblemSimpleHarmonicMotion(
  input: ProblemSimpleHarmonicMotionInput
): ProblemSimpleHarmonicMotionOutput {
  const orientation: SpringOrientationMode =
    input.orientation === 'vertical' ? 'vertical' : 'horizontal';
  const inputMode: SHMInitialConditionMode =
    input.inputMode === 'initial_state' ? 'initial_state' : 'amplitude_phase';

  const m = clampValue(input.massKg, 0.01, 100);
  const k = clampValue(input.springConstantNPerM, 0.5, 10000);
  const g = clampValue(input.gravityMps2 ?? PHYSICS_CONSTANTS.G_DEFAULT, 0.1, 100);
  const t = clampValue(input.evaluatedTimeSec ?? 0, 0, 1000);

  const omega = Math.sqrt(k / m);

  let amplitudeM = 0;
  let initialPhaseRad = 0;

  if (inputMode === 'initial_state') {
    const x0M = clampValue((input.initialDisplacementCm ?? 5) / 100, -5, 5);
    const v0Mps = clampValue((input.initialVelocityCmPerS ?? 0) / 100, -100, 100);
    amplitudeM = Math.hypot(x0M, v0Mps / omega);
    initialPhaseRad =
      amplitudeM > 1e-12 ? Math.atan2(-v0Mps / omega, x0M) : 0;
  } else {
    amplitudeM = clampValue((input.amplitudeCm ?? 8) / 100, 0, 5);
    const phiDeg = Number.isFinite(input.initialPhaseDeg) ? input.initialPhaseDeg! : 0;
    initialPhaseRad = degToRad(clampValue(phiDeg, -180, 180));
  }

  // Normalize initialPhaseRad to [-pi, pi]
  while (initialPhaseRad > Math.PI) initialPhaseRad -= 2 * Math.PI;
  while (initialPhaseRad < -Math.PI) initialPhaseRad += 2 * Math.PI;

  // Reuse canonical calculateHarmonicOscillation solver
  const canonical = calculateHarmonicOscillation({
    oscillatorType: 'spring',
    massKg: m,
    springConstantNPerM: k,
    gravityMps2: g,
    amplitudeMeters: amplitudeM,
    initialPhaseRad,
    timeSeconds: t,
    enableDamping: false,
  });

  const x0M = amplitudeM * Math.cos(initialPhaseRad);
  const v0Mps = -omega * amplitudeM * Math.sin(initialPhaseRad);

  // Vertical spring equilibrium treatment:
  // Coordinate origin O is at static equilibrium (\Delta l_0 = mg/k), +Ox pointing downward.
  // Restoring force is F_kv = -kx in both horizontal and vertical orientations.
  // Elastic force along Ox: F_dh = -k(\Delta l_0 + x) in vertical, or -kx in horizontal.
  const staticEquilibriumExtensionM = orientation === 'vertical' ? (m * g) / k : 0;
  const instantaneousSpringDeformationM =
    staticEquilibriumExtensionM + canonical.displacementMeters;
  const instantaneousElasticForceMagnitudeN =
    k * Math.abs(instantaneousSpringDeformationM);
  const maxElasticForceN = k * (staticEquilibriumExtensionM + amplitudeM);
  const isSpringCompressedAtZeroForcePossible =
    orientation === 'vertical'
      ? amplitudeM >= staticEquilibriumExtensionM
      : amplitudeM > 0;
  const minElasticForceN =
    orientation === 'vertical'
      ? amplitudeM <= staticEquilibriumExtensionM
        ? k * (staticEquilibriumExtensionM - amplitudeM)
        : 0
      : 0;

  let compressionTimePerPeriodSec = 0;
  if (orientation === 'vertical') {
    if (amplitudeM > staticEquilibriumExtensionM && amplitudeM > 1e-12) {
      const alpha = Math.acos(
        clampValue(staticEquilibriumExtensionM / amplitudeM, -1, 1)
      );
      compressionTimePerPeriodSec = (2 * alpha) / omega;
    } else {
      compressionTimePerPeriodSec = 0;
    }
  } else {
    compressionTimePerPeriodSec = amplitudeM > 1e-12 ? canonical.periodSeconds / 2 : 0;
  }
  const extensionTimePerPeriodSec =
    canonical.periodSeconds - compressionTimePerPeriodSec;

  const totalDistanceTraveledM = calculateExactSHMDistanceTraveledMeters(
    amplitudeM,
    omega,
    initialPhaseRad,
    t
  );

  // Generate 2 periods of waveform samples
  const durationSec = 2 * canonical.periodSeconds;
  const numSamples = 120;
  const waveformSamples: SHMWaveformSamplePoint[] = [];
  for (let i = 0; i <= numSamples; i++) {
    const ts = (i / numSamples) * durationSec;
    const sample = calculateHarmonicOscillation({
      oscillatorType: 'spring',
      massKg: m,
      springConstantNPerM: k,
      gravityMps2: g,
      amplitudeMeters: amplitudeM,
      initialPhaseRad,
      timeSeconds: ts,
      enableDamping: false,
    });
    const extM = staticEquilibriumExtensionM + sample.displacementMeters;
    waveformSamples.push({
      timeSec: Number(ts.toFixed(4)),
      displacementCm: Number(sample.displacementCm.toFixed(4)),
      displacementM: sample.displacementMeters,
      velocityCmPerS: Number((sample.velocityMps * 100).toFixed(4)),
      velocityMps: sample.velocityMps,
      accelerationMps2: Number(sample.accelerationMps2.toFixed(4)),
      accelerationCmPerS2: Number((sample.accelerationMps2 * 100).toFixed(4)),
      restoringForceN: Number(sample.restoringForceN.toFixed(4)),
      elasticForceSignedN: Number((-k * extM).toFixed(4)),
      elasticForceMagnitudeN: Number((k * Math.abs(extM)).toFixed(4)),
      springExtensionM: Number(extM.toFixed(5)),
      kineticEnergyJ: Number(sample.kineticEnergyJ.toFixed(5)),
      potentialEnergyJ: Number(sample.potentialEnergyJ.toFixed(5)),
      totalMechanicalEnergyJ: Number(sample.totalMechanicalEnergyJ.toFixed(5)),
    });
  }

  // Generate phase-space ellipse (x, v)
  const phaseSpaceCurve: SHMPhaseSpacePoint[] = [];
  const numPhasePts = 72;
  for (let i = 0; i <= numPhasePts; i++) {
    const theta = (i / numPhasePts) * 2 * Math.PI;
    phaseSpaceCurve.push({
      displacementCm: Number((amplitudeM * 100 * Math.cos(theta)).toFixed(4)),
      velocityCmPerS: Number((-omega * amplitudeM * 100 * Math.sin(theta)).toFixed(4)),
    });
  }

  return {
    orientation,
    inputMode,
    massKg: m,
    springConstantNPerM: k,
    gravityMps2: g,
    angularFrequencyRadPerSec: omega,
    periodSeconds: canonical.periodSeconds,
    frequencyHz: canonical.frequencyHz,
    energyFrequencyHz: canonical.energyFrequencyHz,
    amplitudeM,
    amplitudeCm: amplitudeM * 100,
    initialPhaseRad,
    initialPhaseDeg: radToDeg(initialPhaseRad),
    initialDisplacementM: x0M,
    initialDisplacementCm: x0M * 100,
    initialVelocityMps: v0Mps,
    initialVelocityCmPerS: v0Mps * 100,
    evaluatedTimeSec: t,
    phaseAtTimeRad: canonical.phaseAtTimeRad,
    phaseAtTimeDeg: radToDeg(canonical.phaseAtTimeRad),
    displacementM: canonical.displacementMeters,
    displacementCm: canonical.displacementCm,
    velocityMps: canonical.velocityMps,
    velocityCmPerS: canonical.velocityMps * 100,
    accelerationMps2: canonical.accelerationMps2,
    accelerationCmPerS2: canonical.accelerationMps2 * 100,
    maxSpeedMps: canonical.maxSpeedMps,
    maxSpeedCmPerS: canonical.maxSpeedMps * 100,
    maxAccelerationMps2: canonical.maxAccelerationMps2,
    maxAccelerationCmPerS2: canonical.maxAccelerationMps2 * 100,
    restoringForceN: canonical.restoringForceN,
    maxRestoringForceN: canonical.maxRestoringForceN,
    staticEquilibriumExtensionM,
    staticEquilibriumExtensionCm: staticEquilibriumExtensionM * 100,
    instantaneousSpringDeformationM,
    instantaneousSpringDeformationCm: instantaneousSpringDeformationM * 100,
    instantaneousElasticForceMagnitudeN,
    maxElasticForceN,
    minElasticForceN,
    isSpringCompressedAtZeroForcePossible,
    compressionTimePerPeriodSec,
    extensionTimePerPeriodSec,
    kineticEnergyJ: canonical.kineticEnergyJ,
    potentialEnergyJ: canonical.potentialEnergyJ,
    totalMechanicalEnergyJ: canonical.totalMechanicalEnergyJ,
    totalDistanceTraveledM,
    totalDistanceTraveledCm: totalDistanceTraveledM * 100,
    distancePerPeriodCm: 4 * amplitudeM * 100,
    canonicalHarmonicOutput: canonical,
    waveformSamples,
    phaseSpaceCurve,
  };
}

// ----------------------------------------------------------------------------
// MODULE 2: SIMPLE PENDULUM (SMALL-ANGLE & EXACT NONLINEAR RK4)
// (problem_g11_simple_pendulum)
// ----------------------------------------------------------------------------

export interface ProblemSimplePendulumInput {
  lengthMeters: number; // l (m, > 0)
  massKg: number; // m (kg, > 0)
  gravityMps2?: number; // g (m/s², > 0, default 9.8)
  initialAngleDeg: number; // \theta_0 (deg, in [-85, 85])
  initialAngularVelocityRadPerS?: number; // \dot{\theta}_0 (rad/s, default 0)
  initialPhaseDeg?: number; // optional phase if initialAngularVelocityRadPerS is omitted
  evaluatedTimeSec?: number; // t (s, >= 0)
}

export interface PendulumTimeSeriesPoint {
  timeSec: number;
  angleSmallDeg: number;
  angleSmallRad: number;
  angleExactDeg: number;
  angleExactRad: number;
  angularVelocitySmallRadPerS: number;
  angularVelocityExactRadPerS: number;
  angularAccelerationSmallRadPerS2: number;
  angularAccelerationExactRadPerS2: number;
  potentialEnergyExactJ: number;
  kineticEnergyExactJ: number;
  totalMechanicalEnergyExactJ: number;
  potentialEnergySmallJ: number;
  kineticEnergySmallJ: number;
}

export interface PendulumParameterCurvePoint {
  parameterValue: number;
  smallAnglePeriodSec: number;
  exactNonlinearPeriodSec: number;
}

export interface ProblemSimplePendulumOutput {
  lengthMeters: number;
  massKg: number;
  gravityMps2: number;
  initialAngleDeg: number;
  initialAngleRad: number;
  initialAngularVelocityRadPerS: number;
  angularAmplitudeSmallRad: number;
  angularAmplitudeSmallDeg: number;
  angularAmplitudeExactRad: number;
  angularAmplitudeExactDeg: number;
  smallAngleAngularFrequencyRadPerS: number;
  smallAnglePeriodSeconds: number;
  smallAngleFrequencyHz: number;
  exactNonlinearPeriodSeconds: number;
  exactNonlinearFrequencyHz: number;
  periodRelativeDifferencePercent: number;
  isSmallAngleApproximationValid: boolean;
  smallAngleValidityDisclosureVi: string;
  evaluatedTimeSec: number;
  // Evaluated state at evaluatedTimeSec
  angleSmallRad: number;
  angleSmallDeg: number;
  angularVelocitySmallRadPerS: number;
  angularAccelerationSmallRadPerS2: number;
  arcDisplacementSmallM: number;
  angleExactRad: number;
  angleExactDeg: number;
  angularVelocityExactRadPerS: number;
  angularAccelerationExactRadPerS2: number;
  arcDisplacementExactM: number;
  linearSpeedExactMps: number;
  maxLinearSpeedExactMps: number;
  maxLinearSpeedSmallMps: number;
  stringTensionExactN: number;
  maxStringTensionExactN: number;
  minStringTensionExactN: number;
  // Energies (exact nonlinear vs small-angle quadratic)
  potentialEnergyExactJ: number;
  kineticEnergyExactJ: number;
  totalMechanicalEnergyExactJ: number;
  initialMechanicalEnergyExactJ: number;
  maxRelativeEnergyDrift: number;
  potentialEnergySmallJ: number;
  kineticEnergySmallJ: number;
  totalMechanicalEnergySmallJ: number;
  canonicalHarmonicOutput: HarmonicOscillationOutput;
  timeSeries: PendulumTimeSeriesPoint[];
  periodVsLengthCurve: PendulumParameterCurvePoint[];
  periodVsGravityCurve: PendulumParameterCurvePoint[];
}

/**
 * Exact nonlinear period ratio T_exact / T_0 = 1 / AGM(1, cos(\theta_max / 2))
 */
export function computeExactPendulumPeriodRatio(thetaMaxRad: number): number {
  const absTheta = clampValue(Math.abs(thetaMaxRad), 0, degToRad(175));
  if (absTheta <= 1e-9) return 1.0;
  let a = 1.0;
  let b = Math.cos(0.5 * absTheta);
  for (let iter = 0; iter < 12; iter++) {
    const nextA = 0.5 * (a + b);
    const nextB = Math.sqrt(a * b);
    if (Math.abs(nextA - nextB) < 1e-15) {
      a = nextA;
      break;
    }
    a = nextA;
    b = nextB;
  }
  return 1.0 / a;
}

/**
 * High-precision RK4 integrator for \ddot{\theta} + (g/l) \sin\theta = 0
 */
function integrateExactNonlinearPendulumRK4(
  gOverL: number,
  theta0: number,
  omega0Val: number,
  targetTimeSec: number,
  stepDt: number
): { theta: number; omega: number; alpha: number } {
  if (targetTimeSec <= 1e-12) {
    return {
      theta: theta0,
      omega: omega0Val,
      alpha: -gOverL * Math.sin(theta0),
    };
  }
  const steps = Math.max(1, Math.ceil(targetTimeSec / stepDt));
  const h = targetTimeSec / steps;
  let th = theta0;
  let om = omega0Val;

  for (let i = 0; i < steps; i++) {
    const k1Th = om;
    const k1Om = -gOverL * Math.sin(th);

    const th2 = th + 0.5 * h * k1Th;
    const om2 = om + 0.5 * h * k1Om;
    const k2Th = om2;
    const k2Om = -gOverL * Math.sin(th2);

    const th3 = th + 0.5 * h * k2Th;
    const om3 = om + 0.5 * h * k2Om;
    const k3Th = om3;
    const k3Om = -gOverL * Math.sin(th3);

    const th4 = th + h * k3Th;
    const om4 = om + h * k3Om;
    const k4Th = om4;
    const k4Om = -gOverL * Math.sin(th4);

    th += (h / 6) * (k1Th + 2 * k2Th + 2 * k3Th + k4Th);
    om += (h / 6) * (k1Om + 2 * k2Om + 2 * k3Om + k4Om);
  }

  return {
    theta: th,
    omega: om,
    alpha: -gOverL * Math.sin(th),
  };
}

export function solveProblemSimplePendulum(
  input: ProblemSimplePendulumInput
): ProblemSimplePendulumOutput {
  const l = clampValue(input.lengthMeters, 0.05, 20);
  const m = clampValue(input.massKg, 0.01, 50);
  const g = clampValue(input.gravityMps2 ?? PHYSICS_CONSTANTS.G_DEFAULT, 0.1, 100);
  const initialAngleDeg = clampValue(input.initialAngleDeg, -85, 85);
  const theta0Rad = degToRad(initialAngleDeg);
  const omegaInit = clampValue(input.initialAngularVelocityRadPerS ?? 0, -25, 25);
  const t = clampValue(input.evaluatedTimeSec ?? 0, 0, 120);

  const gOverL = g / l;
  const omega0 = Math.sqrt(gOverL);
  const smallAnglePeriodSeconds = (2 * Math.PI) / omega0;
  const smallAngleFrequencyHz = 1 / smallAnglePeriodSeconds;

  // Small-angle amplitude & phase
  const angularAmplitudeSmallRad = Math.hypot(theta0Rad, omegaInit / omega0);
  const angularAmplitudeSmallDeg = radToDeg(angularAmplitudeSmallRad);
  const phiSmall =
    angularAmplitudeSmallRad > 1e-12
      ? Math.atan2(-omegaInit / omega0, theta0Rad)
      : 0;

  // Reuse canonical calculateHarmonicOscillation for small-angle arc kinematics
  const canonical = calculateHarmonicOscillation({
    oscillatorType: 'pendulum',
    massKg: m,
    pendulumLengthMeters: l,
    gravityMps2: g,
    amplitudeMeters: l * angularAmplitudeSmallRad,
    initialPhaseRad: phiSmall,
    timeSeconds: t,
    enableDamping: false,
  });

  // Exact nonlinear initial mechanical energy W_0 = mgl(1 - cos\theta_0) + 0.5 m l^2 \dot{\theta}_0^2
  const initialPotentialExactJ = m * g * l * (1 - Math.cos(theta0Rad));
  const initialKineticExactJ = 0.5 * m * l * l * omegaInit * omegaInit;
  const initialMechanicalEnergyExactJ =
    initialPotentialExactJ + initialKineticExactJ;

  // Exact angular amplitude \theta_max from energy conservation (capped if energy exceeds top barrier 2mgl)
  const cosThetaMax = clampValue(
    1 - initialMechanicalEnergyExactJ / (m * g * l),
    -0.999,
    1.0
  );
  const angularAmplitudeExactRad = Math.acos(cosThetaMax);
  const angularAmplitudeExactDeg = radToDeg(angularAmplitudeExactRad);

  const periodRatio = computeExactPendulumPeriodRatio(angularAmplitudeExactRad);
  const exactNonlinearPeriodSeconds = smallAnglePeriodSeconds * periodRatio;
  const exactNonlinearFrequencyHz = 1 / exactNonlinearPeriodSeconds;
  const periodRelativeDifferencePercent = (periodRatio - 1) * 100;

  const isSmallAngleApproximationValid = angularAmplitudeExactDeg <= 10.0 + 1e-6;
  const smallAngleValidityDisclosureVi = isSmallAngleApproximationValid
    ? `Góc biên độ θ_0 = ${angularAmplitudeExactDeg.toFixed(1)}° ≤ 10°: Xấp xỉ góc nhỏ sin θ ≈ θ hợp lệ (sai số chu kỳ chỉ ${periodRelativeDifferencePercent.toFixed(3)}%).`
    : `Góc biên độ θ_0 = ${angularAmplitudeExactDeg.toFixed(1)}° > 10°: Xấp xỉ góc nhỏ KHÔNG còn chính xác tuyệt đối; chu kỳ phi tuyến thực tế T_exact = ${exactNonlinearPeriodSeconds.toFixed(4)} s lớn hơn T_0 = ${smallAnglePeriodSeconds.toFixed(4)} s là +${periodRelativeDifferencePercent.toFixed(2)}%.`;

  // Small-angle state at time t
  const phaseSmallAtT = omega0 * t + phiSmall;
  const angleSmallRad = angularAmplitudeSmallRad * Math.cos(phaseSmallAtT);
  const angularVelocitySmallRadPerS =
    -omega0 * angularAmplitudeSmallRad * Math.sin(phaseSmallAtT);
  const angularAccelerationSmallRadPerS2 = -gOverL * angleSmallRad;

  const potentialEnergySmallJ = 0.5 * m * g * l * angleSmallRad * angleSmallRad;
  const kineticEnergySmallJ =
    0.5 * m * l * l * angularVelocitySmallRadPerS * angularVelocitySmallRadPerS;
  const totalMechanicalEnergySmallJ =
    0.5 * m * g * l * angularAmplitudeSmallRad * angularAmplitudeSmallRad;

  // Exact nonlinear RK4 integration at time t
  const rk4StepDt = Math.min(0.002, smallAnglePeriodSeconds / 500);
  const exactStateAtT = integrateExactNonlinearPendulumRK4(
    gOverL,
    theta0Rad,
    omegaInit,
    t,
    rk4StepDt
  );

  const potentialEnergyExactJ =
    m * g * l * (1 - Math.cos(exactStateAtT.theta));
  const kineticEnergyExactJ =
    0.5 * m * l * l * exactStateAtT.omega * exactStateAtT.omega;
  const totalMechanicalEnergyExactJ =
    potentialEnergyExactJ + kineticEnergyExactJ;

  const linearSpeedExactMps = l * Math.abs(exactStateAtT.omega);
  const maxLinearSpeedExactMps = Math.sqrt(
    (2 * initialMechanicalEnergyExactJ) / m
  );
  const maxLinearSpeedSmallMps = omega0 * l * angularAmplitudeSmallRad;

  const stringTensionExactN =
    m * g * Math.cos(exactStateAtT.theta) +
    m * l * exactStateAtT.omega * exactStateAtT.omega;
  const maxStringTensionExactN =
    m * g * (3 - 2 * Math.cos(angularAmplitudeExactRad));
  const minStringTensionExactN =
    m * g * Math.cos(angularAmplitudeExactRad);

  // Build synchronized 2-period time-series & track max relative energy drift
  const simDuration = 2 * exactNonlinearPeriodSeconds;
  const numSamples = 120;
  const sampleDt = simDuration / numSamples;
  const timeSeries: PendulumTimeSeriesPoint[] = [];
  let curTh = theta0Rad;
  let curOm = omegaInit;
  let maxRelativeEnergyDrift = 0;

  for (let i = 0; i <= numSamples; i++) {
    const ts = i * sampleDt;
    if (i > 0) {
      const stepped = integrateExactNonlinearPendulumRK4(
        gOverL,
        curTh,
        curOm,
        sampleDt,
        Math.min(0.001, sampleDt / 12)
      );
      curTh = stepped.theta;
      curOm = stepped.omega;
    }
    const curAlpha = -gOverL * Math.sin(curTh);
    const peExact = m * g * l * (1 - Math.cos(curTh));
    const keExact = 0.5 * m * l * l * curOm * curOm;
    const totExact = peExact + keExact;
    if (initialMechanicalEnergyExactJ > 1e-12) {
      const relDrift =
        Math.abs(totExact - initialMechanicalEnergyExactJ) /
        initialMechanicalEnergyExactJ;
      if (relDrift > maxRelativeEnergyDrift) maxRelativeEnergyDrift = relDrift;
    }

    const phS = omega0 * ts + phiSmall;
    const thS = angularAmplitudeSmallRad * Math.cos(phS);
    const omS = -omega0 * angularAmplitudeSmallRad * Math.sin(phS);
    const alS = -gOverL * thS;

    timeSeries.push({
      timeSec: Number(ts.toFixed(4)),
      angleSmallDeg: Number(radToDeg(thS).toFixed(4)),
      angleSmallRad: thS,
      angleExactDeg: Number(radToDeg(curTh).toFixed(4)),
      angleExactRad: curTh,
      angularVelocitySmallRadPerS: Number(omS.toFixed(4)),
      angularVelocityExactRadPerS: Number(curOm.toFixed(4)),
      angularAccelerationSmallRadPerS2: Number(alS.toFixed(4)),
      angularAccelerationExactRadPerS2: Number(curAlpha.toFixed(4)),
      potentialEnergyExactJ: Number(peExact.toFixed(6)),
      kineticEnergyExactJ: Number(keExact.toFixed(6)),
      totalMechanicalEnergyExactJ: Number(totExact.toFixed(6)),
      potentialEnergySmallJ: Number((0.5 * m * g * l * thS * thS).toFixed(6)),
      kineticEnergySmallJ: Number((0.5 * m * l * l * omS * omS).toFixed(6)),
    });
  }

  // Generate T(l) curve for l in [0.2, 2.5] m
  const periodVsLengthCurve: PendulumParameterCurvePoint[] = [];
  for (let i = 0; i <= 23; i++) {
    const lVal = Number((0.2 + i * 0.1).toFixed(2));
    const t0Val = 2 * Math.PI * Math.sqrt(lVal / g);
    periodVsLengthCurve.push({
      parameterValue: lVal,
      smallAnglePeriodSec: Number(t0Val.toFixed(4)),
      exactNonlinearPeriodSec: Number((t0Val * periodRatio).toFixed(4)),
    });
  }

  // Generate T(g) curve for g in [1.6, 25.0] m/s^2
  const periodVsGravityCurve: PendulumParameterCurvePoint[] = [];
  const gSamples = [1.62, 3.71, 5.0, 7.5, 9.8, 9.81, 10.0, 12.5, 15.0, 20.0, 24.79];
  for (const gVal of gSamples) {
    const t0Val = 2 * Math.PI * Math.sqrt(l / gVal);
    periodVsGravityCurve.push({
      parameterValue: gVal,
      smallAnglePeriodSec: Number(t0Val.toFixed(4)),
      exactNonlinearPeriodSec: Number((t0Val * periodRatio).toFixed(4)),
    });
  }

  return {
    lengthMeters: l,
    massKg: m,
    gravityMps2: g,
    initialAngleDeg,
    initialAngleRad: theta0Rad,
    initialAngularVelocityRadPerS: omegaInit,
    angularAmplitudeSmallRad,
    angularAmplitudeSmallDeg,
    angularAmplitudeExactRad,
    angularAmplitudeExactDeg,
    smallAngleAngularFrequencyRadPerS: omega0,
    smallAnglePeriodSeconds,
    smallAngleFrequencyHz,
    exactNonlinearPeriodSeconds,
    exactNonlinearFrequencyHz,
    periodRelativeDifferencePercent,
    isSmallAngleApproximationValid,
    smallAngleValidityDisclosureVi,
    evaluatedTimeSec: t,
    angleSmallRad,
    angleSmallDeg: radToDeg(angleSmallRad),
    angularVelocitySmallRadPerS,
    angularAccelerationSmallRadPerS2,
    arcDisplacementSmallM: l * angleSmallRad,
    angleExactRad: exactStateAtT.theta,
    angleExactDeg: radToDeg(exactStateAtT.theta),
    angularVelocityExactRadPerS: exactStateAtT.omega,
    angularAccelerationExactRadPerS2: exactStateAtT.alpha,
    arcDisplacementExactM: l * exactStateAtT.theta,
    linearSpeedExactMps,
    maxLinearSpeedExactMps,
    maxLinearSpeedSmallMps,
    stringTensionExactN,
    maxStringTensionExactN,
    minStringTensionExactN,
    potentialEnergyExactJ,
    kineticEnergyExactJ,
    totalMechanicalEnergyExactJ,
    initialMechanicalEnergyExactJ,
    maxRelativeEnergyDrift,
    potentialEnergySmallJ,
    kineticEnergySmallJ,
    totalMechanicalEnergySmallJ,
    canonicalHarmonicOutput: canonical,
    timeSeries,
    periodVsLengthCurve,
    periodVsGravityCurve,
  };
}

// ----------------------------------------------------------------------------
// MODULE 3: DAMPED AND FORCED OSCILLATIONS
// (problem_g11_damped_forced_oscillations)
// Reuses calculateDampedForcedResonance from exp_g11_damped_forced_resonance
// ----------------------------------------------------------------------------

export type DampedForcedExcitationMode = 'free_damped' | 'forced_driven';

export interface ProblemDampedForcedOscillationsInput {
  excitationMode?: DampedForcedExcitationMode;
  massKg: number; // m (kg, > 0)
  springConstantNPerM: number; // k (N/m, > 0)
  dampingCoeffNsPerM: number; // b (N·s/m, >= 0)
  initialDisplacementCm?: number; // x0 (cm)
  initialVelocityCmPerS?: number; // v0 (cm/s)
  drivingForceAmplitudeN?: number; // F0 (N, >= 0)
  drivingFrequencyHz?: number; // f_d (Hz, > 0)
  drivingAngularFrequencyRadPerS?: number; // \omega_d (rad/s, optional override)
  evaluatedTimeSec?: number; // t (s, >= 0)
  simulationDurationSec?: number;
}

export interface DampedForcedTrajectoryPoint {
  timeSec: number;
  freeDampedCm: number;
  steadyStateForcedCm: number;
  totalResponseCm: number;
  transientComponentCm: number;
  upperEnvelopeCm: number;
  lowerEnvelopeCm: number;
  underdampedRefCm: number;
  criticallyDampedRefCm: number;
  overdampedRefCm: number;
  drivingForceN: number;
  mechanicalEnergyJ: number;
}

export interface ProblemDampedForcedOscillationsOutput {
  excitationMode: DampedForcedExcitationMode;
  massKg: number;
  springConstantNPerM: number;
  dampingCoeffNsPerM: number;
  criticalDampingCoeffNsPerM: number;
  discriminantB2Minus4MK: number;
  dampingFactorBetaPerS: number;
  dampingRatioZeta: number;
  dampingRegime: DampingRegimeType;
  dampingRegimeLabelVi: string;
  naturalAngularFrequencyRadPerS: number;
  naturalFrequencyHz: number;
  naturalPeriodS: number;
  dampedNaturalAngularFrequencyRadPerS: number;
  dampedNaturalFrequencyHz: number;
  dampedQuasiPeriodS: number | null;
  logarithmicDecrement: number;
  qualityFactorQ: number;
  initialDisplacementM: number;
  initialDisplacementCm: number;
  initialVelocityMps: number;
  initialVelocityCmPerS: number;
  drivingForceAmplitudeN: number;
  drivingAngularFrequencyRadPerS: number;
  drivingFrequencyHz: number;
  frequencyRatioOmegaDToOmega0: number;
  steadyStateAmplitudeM: number;
  steadyStateAmplitudeCm: number;
  steadyStatePhaseLagRad: number;
  steadyStatePhaseLagDeg: number;
  isUndampedSecularResonance: boolean;
  hasDisplacementResonancePeak: boolean;
  displacementResonanceOmegaRadPerS: number;
  displacementResonanceFrequencyHz: number;
  peakDisplacementAmplitudeM: number;
  peakDisplacementAmplitudeCm: number;
  amplitudeAtNaturalFrequencyM: number;
  amplitudeAtNaturalFrequencyCm: number;
  evaluatedTimeSec: number;
  currentDisplacementM: number;
  currentDisplacementCm: number;
  currentVelocityMps: number;
  currentVelocityCmPerS: number;
  currentAccelerationMps2: number;
  currentDrivingForceN: number;
  currentTransientDisplacementCm: number;
  currentSteadyStateDisplacementCm: number;
  currentEnvelopeCm: number;
  currentMechanicalEnergyJ: number;
  canonicalDampedForcedOutput: DampedForcedResonanceOutput;
  trajectory: DampedForcedTrajectoryPoint[];
  frequencyResponseCurve: ResonanceSweepPoint[];
}

/**
 * Evaluates exact steady-state and transient+steady-state forced response for
 * m x'' + b x' + k x = F0 cos(\omega_d t) with x(0) = x0, x'(0) = v0.
 */
function evaluateFullDrivenOscillatorAtTime(
  m: number,
  k: number,
  b: number,
  x0: number,
  v0: number,
  f0: number,
  omegaD: number,
  t: number
): {
  totalX: number;
  totalV: number;
  totalA: number;
  steadyX: number;
  steadyV: number;
  transientX: number;
  envelopeM: number;
  steadyAmplitudeM: number;
  steadyPhaseLagRad: number;
  isSecular: boolean;
} {
  const omega0 = Math.sqrt(k / m);
  const time = Math.max(0, t);

  if (f0 <= 1e-12) {
    const freeState = evaluateTransientOscillatorState(m, k, b, x0, v0, time);
    return {
      totalX: freeState.x,
      totalV: freeState.v,
      totalA: freeState.a,
      steadyX: 0,
      steadyV: 0,
      transientX: freeState.x,
      envelopeM: freeState.envelope,
      steadyAmplitudeM: 0,
      steadyPhaseLagRad: 0,
      isSecular: false,
    };
  }

  // Check undamped secular resonance case: b == 0 and omegaD == omega0
  if (b <= 1e-9 && Math.abs(omegaD - omega0) <= 1e-6 * omega0) {
    // Particular solution for x'' + omega0^2 x = (F0/m) cos(omega0 t):
    // x_p(t) = (F0 / (2 m omega0)) * t * sin(omega0 t)
    const coeff = f0 / (2 * m * omega0);
    const xp = coeff * time * Math.sin(omega0 * time);
    const vp = coeff * (Math.sin(omega0 * time) + omega0 * time * Math.cos(omega0 * time));
    const hom = evaluateTransientOscillatorState(m, k, 0, x0, v0, time);
    const totalX = hom.x + xp;
    const totalV = hom.v + vp;
    const totalA = (f0 * Math.cos(omega0 * time) - k * totalX) / m;
    return {
      totalX,
      totalV,
      totalA,
      steadyX: xp,
      steadyV: vp,
      transientX: hom.x,
      envelopeM: Math.hypot(x0, v0 / omega0) + coeff * time,
      steadyAmplitudeM: Number.POSITIVE_INFINITY,
      steadyPhaseLagRad: Math.PI / 2,
      isSecular: true,
    };
  }

  // Standard steady-state response for b > 0 or (b == 0 and omegaD != omega0)
  const realPart = k - m * omegaD * omegaD;
  const imagPart = b * omegaD;
  const denom = Math.hypot(realPart, imagPart);
  const steadyAmp = denom > 1e-12 ? f0 / denom : f0 / 1e-12;
  const phaseLag = Math.atan2(imagPart, realPart);

  const ph = omegaD * time - phaseLag;
  const steadyX = steadyAmp * Math.cos(ph);
  const steadyV = -steadyAmp * omegaD * Math.sin(ph);

  // At t = 0: steadyX(0) = steadyAmp * cos(-phaseLag), steadyV(0) = -steadyAmp * omegaD * sin(-phaseLag)
  const steadyX0 = steadyAmp * Math.cos(phaseLag);
  const steadyV0 = steadyAmp * omegaD * Math.sin(phaseLag);

  const transX0 = x0 - steadyX0;
  const transV0 = v0 - steadyV0;
  const transState = evaluateTransientOscillatorState(
    m,
    k,
    b,
    transX0,
    transV0,
    time
  );

  const totalX = transState.x + steadyX;
  const totalV = transState.v + steadyV;
  const totalA = (f0 * Math.cos(omegaD * time) - b * totalV - k * totalX) / m;

  return {
    totalX,
    totalV,
    totalA,
    steadyX,
    steadyV,
    transientX: transState.x,
    envelopeM: steadyAmp + transState.envelope,
    steadyAmplitudeM: steadyAmp,
    steadyPhaseLagRad: phaseLag,
    isSecular: false,
  };
}

export function solveProblemDampedForcedOscillations(
  input: ProblemDampedForcedOscillationsInput
): ProblemDampedForcedOscillationsOutput {
  const excitationMode: DampedForcedExcitationMode =
    input.excitationMode === 'forced_driven' ? 'forced_driven' : 'free_damped';
  const m = clampValue(input.massKg, 0.05, 50);
  const k = clampValue(input.springConstantNPerM, 0.5, 5000);
  const b = clampValue(input.dampingCoeffNsPerM, 0, 500);
  const x0M = clampValue((input.initialDisplacementCm ?? 8) / 100, -2, 2);
  const v0Mps = clampValue((input.initialVelocityCmPerS ?? 0) / 100, -50, 50);
  const rawF0 = clampValue(input.drivingForceAmplitudeN ?? 1.6, 0, 200);
  const f0 = excitationMode === 'forced_driven' ? rawF0 : 0;

  const omega0 = Math.sqrt(k / m);
  const omegaD =
    input.drivingAngularFrequencyRadPerS !== undefined
      ? clampValue(input.drivingAngularFrequencyRadPerS, 0.05, 500)
      : input.drivingFrequencyHz !== undefined
        ? clampValue(input.drivingFrequencyHz * 2 * Math.PI, 0.05, 500)
        : omega0;
  const t = clampValue(input.evaluatedTimeSec ?? 0, 0, 120);

  // Reuse canonical calculateDampedForcedResonance solver
  const canonical = calculateDampedForcedResonance({
    mode:
      excitationMode === 'forced_driven'
        ? 'forced_resonance'
        : b <= 1e-7
          ? 'free'
          : 'damped',
    massKg: m,
    springConstantNPerM: k,
    dampingCoeffNsPerM: b,
    initialDisplacementM: x0M,
    initialVelocityMps: v0Mps,
    drivingForceAmplitudeN: rawF0,
    drivingAngularFrequencyRadPerS: omegaD,
    elapsedTimeS: t,
    simulationDurationS: input.simulationDurationSec,
  });

  // Classify damping regime using exact discriminant b^2 vs 4mk
  const fourMK = 4 * m * k;
  const bSq = b * b;
  const discriminantB2Minus4MK = bSq - fourMK;
  const criticalB = 2 * Math.sqrt(m * k);
  const beta = b / (2 * m);
  const zeta = b / criticalB;

  let dampingRegime: DampingRegimeType = 'undamped';
  let dampingRegimeLabelVi = 'Không cản (Dao động tự do lý tưởng b = 0)';
  if (b <= 1e-7) {
    dampingRegime = 'undamped';
    dampingRegimeLabelVi = 'Không cản (b = 0)';
  } else if (Math.abs(bSq - fourMK) <= 1e-3 * fourMK) {
    dampingRegime = 'critically_damped';
    dampingRegimeLabelVi = 'Tới hạn (b² = 4mk, ζ = 1)';
  } else if (bSq < fourMK) {
    dampingRegime = 'underdamped';
    dampingRegimeLabelVi = 'Dưới tới hạn / Tắt dần có dao động (b² < 4mk, ζ < 1)';
  } else {
    dampingRegime = 'overdamped';
    dampingRegimeLabelVi = 'Quá tới hạn / Không dao động (b² > 4mk, ζ > 1)';
  }

  const dampedNaturalOmega =
    bSq < fourMK ? Math.sqrt(Math.max(0, omega0 * omega0 - beta * beta)) : 0;
  const dampedNaturalFreqHz = dampedNaturalOmega / (2 * Math.PI);
  const dampedQuasiPeriodS =
    dampedNaturalOmega > 1e-7 ? (2 * Math.PI) / dampedNaturalOmega : null;

  // Evaluate exact steady-state forced response (allowing b = 0 safely!)
  const isUndampedSecularResonance =
    b <= 1e-9 && Math.abs(omegaD - omega0) <= 1e-6 * omega0 && rawF0 > 0;
  const realDen = k - m * omegaD * omegaD;
  const imagDen = b * omegaD;
  const denomMag = Math.hypot(realDen, imagDen);
  const steadyStateAmplitudeM =
    denomMag > 1e-10 ? rawF0 / denomMag : rawF0 / 1e-10;
  const steadyStatePhaseLagRad = Math.atan2(imagDen, realDen);

  // Exact displacement resonance peak \omega_res = \sqrt{\omega_0^2 - 2\beta^2} when \omega_0^2 > 2\beta^2
  const omega0Sq = omega0 * omega0;
  const twoBetaSq = 2 * beta * beta;
  const hasDisplacementResonancePeak = omega0Sq > twoBetaSq;
  const displacementResonanceOmegaRadPerS = hasDisplacementResonancePeak
    ? Math.sqrt(omega0Sq - twoBetaSq)
    : 0;
  const displacementResonanceFrequencyHz =
    displacementResonanceOmegaRadPerS / (2 * Math.PI);

  let peakDisplacementAmplitudeM = 0;
  let amplitudeAtNaturalFrequencyM = 0;
  if (b <= 1e-9) {
    peakDisplacementAmplitudeM = rawF0 / 1e-9;
    amplitudeAtNaturalFrequencyM = rawF0 / 1e-9;
  } else {
    const resReal = k - m * displacementResonanceOmegaRadPerS * displacementResonanceOmegaRadPerS;
    const resImag = b * displacementResonanceOmegaRadPerS;
    peakDisplacementAmplitudeM = rawF0 / Math.hypot(resReal, resImag);
    amplitudeAtNaturalFrequencyM = rawF0 / (b * omega0);
  }

  const stateAtT = evaluateFullDrivenOscillatorAtTime(
    m,
    k,
    b,
    x0M,
    v0Mps,
    f0,
    omegaD,
    t
  );

  // Build trajectory points over duration
  const durationSec = Math.max(
    2,
    input.simulationDurationSec ?? Math.min(12, Math.max(5, 4 * canonical.naturalPeriodS))
  );
  const numSteps = 120;
  const trajectory: DampedForcedTrajectoryPoint[] = [];
  const bUnderRef = 0.15 * criticalB;
  const bCritRef = 1.0 * criticalB;
  const bOverRef = 1.8 * criticalB;

  for (let i = 0; i <= numSteps; i++) {
    const ts = (i / numSteps) * durationSec;
    const freeState = evaluateTransientOscillatorState(m, k, b, x0M, v0Mps, ts);
    const fullDriven = evaluateFullDrivenOscillatorAtTime(
      m,
      k,
      b,
      x0M,
      v0Mps,
      f0,
      omegaD,
      ts
    );
    const underRef = evaluateTransientOscillatorState(m, k, bUnderRef, x0M, v0Mps, ts);
    const critRef = evaluateTransientOscillatorState(m, k, bCritRef, x0M, v0Mps, ts);
    const overRef = evaluateTransientOscillatorState(m, k, bOverRef, x0M, v0Mps, ts);

    const activeX =
      excitationMode === 'forced_driven' ? fullDriven.totalX : freeState.x;
    const activeV =
      excitationMode === 'forced_driven' ? fullDriven.totalV : freeState.v;
    const activeEnv =
      excitationMode === 'forced_driven' ? fullDriven.envelopeM : freeState.envelope;

    trajectory.push({
      timeSec: Number(ts.toFixed(3)),
      freeDampedCm: Number((freeState.x * 100).toFixed(4)),
      steadyStateForcedCm: Number((fullDriven.steadyX * 100).toFixed(4)),
      totalResponseCm: Number((activeX * 100).toFixed(4)),
      transientComponentCm: Number((fullDriven.transientX * 100).toFixed(4)),
      upperEnvelopeCm: Number((activeEnv * 100).toFixed(4)),
      lowerEnvelopeCm: Number((-activeEnv * 100).toFixed(4)),
      underdampedRefCm: Number((underRef.x * 100).toFixed(4)),
      criticallyDampedRefCm: Number((critRef.x * 100).toFixed(4)),
      overdampedRefCm: Number((overRef.x * 100).toFixed(4)),
      drivingForceN: Number((f0 * Math.cos(omegaD * ts)).toFixed(4)),
      mechanicalEnergyJ: Number(
        (0.5 * k * activeX * activeX + 0.5 * m * activeV * activeV).toFixed(5)
      ),
    });
  }

  return {
    excitationMode,
    massKg: m,
    springConstantNPerM: k,
    dampingCoeffNsPerM: b,
    criticalDampingCoeffNsPerM: criticalB,
    discriminantB2Minus4MK,
    dampingFactorBetaPerS: beta,
    dampingRatioZeta: zeta,
    dampingRegime,
    dampingRegimeLabelVi,
    naturalAngularFrequencyRadPerS: omega0,
    naturalFrequencyHz: canonical.naturalFrequencyHz,
    naturalPeriodS: canonical.naturalPeriodS,
    dampedNaturalAngularFrequencyRadPerS: dampedNaturalOmega,
    dampedNaturalFrequencyHz: dampedNaturalFreqHz,
    dampedQuasiPeriodS,
    logarithmicDecrement:
      dampedQuasiPeriodS !== null ? beta * dampedQuasiPeriodS : 0,
    qualityFactorQ: b > 1e-6 ? Math.sqrt(m * k) / b : 999,
    initialDisplacementM: x0M,
    initialDisplacementCm: x0M * 100,
    initialVelocityMps: v0Mps,
    initialVelocityCmPerS: v0Mps * 100,
    drivingForceAmplitudeN: rawF0,
    drivingAngularFrequencyRadPerS: omegaD,
    drivingFrequencyHz: omegaD / (2 * Math.PI),
    frequencyRatioOmegaDToOmega0: omegaD / omega0,
    steadyStateAmplitudeM,
    steadyStateAmplitudeCm: steadyStateAmplitudeM * 100,
    steadyStatePhaseLagRad,
    steadyStatePhaseLagDeg: radToDeg(steadyStatePhaseLagRad),
    isUndampedSecularResonance,
    hasDisplacementResonancePeak,
    displacementResonanceOmegaRadPerS,
    displacementResonanceFrequencyHz,
    peakDisplacementAmplitudeM,
    peakDisplacementAmplitudeCm: peakDisplacementAmplitudeM * 100,
    amplitudeAtNaturalFrequencyM,
    amplitudeAtNaturalFrequencyCm: amplitudeAtNaturalFrequencyM * 100,
    evaluatedTimeSec: t,
    currentDisplacementM: stateAtT.totalX,
    currentDisplacementCm: stateAtT.totalX * 100,
    currentVelocityMps: stateAtT.totalV,
    currentVelocityCmPerS: stateAtT.totalV * 100,
    currentAccelerationMps2: stateAtT.totalA,
    currentDrivingForceN: f0 * Math.cos(omegaD * t),
    currentTransientDisplacementCm: stateAtT.transientX * 100,
    currentSteadyStateDisplacementCm: stateAtT.steadyX * 100,
    currentEnvelopeCm: stateAtT.envelopeM * 100,
    currentMechanicalEnergyJ:
      0.5 * k * stateAtT.totalX * stateAtT.totalX +
      0.5 * m * stateAtT.totalV * stateAtT.totalV,
    canonicalDampedForcedOutput: canonical,
    trajectory,
    frequencyResponseCurve: canonical.resonanceSweepData,
  };
}

// ----------------------------------------------------------------------------
// MODULE 4: MECHANICAL RESONANCE
// (problem_g11_mechanical_resonance)
// Reuses solveProblemDampedForcedOscillations & calculateDampedForcedResonance
// ----------------------------------------------------------------------------

export interface ProblemMechanicalResonanceInput {
  massKg: number; // m (kg, > 0)
  springConstantNPerM: number; // k (N/m, > 0)
  dampingCoeffNsPerM: number; // b (N·s/m, >= 0)
  drivingForceAmplitudeN: number; // F0 (N, > 0)
  drivingFrequencyHz?: number; // f_d (Hz)
  drivingAngularFrequencyRadPerS?: number; // \omega_d (rad/s)
  lowDampingCoeffNsPerM?: number;
  mediumDampingCoeffNsPerM?: number;
  highDampingCoeffNsPerM?: number;
  evaluatedTimeSec?: number;
}

export interface MechanicalResonanceCurvePoint {
  omegaRadPerS: number;
  frequencyHz: number;
  frequencyRatio: number;
  amplitudeCurrentCm: number;
  amplitudeLowDampingCm: number;
  amplitudeMediumDampingCm: number;
  amplitudeHighDampingCm: number;
  phaseLagDeg: number;
}

export interface ProblemMechanicalResonanceOutput {
  massKg: number;
  springConstantNPerM: number;
  dampingCoeffNsPerM: number;
  drivingForceAmplitudeN: number;
  naturalAngularFrequencyRadPerS: number;
  naturalFrequencyHz: number;
  naturalPeriodS: number;
  dampingFactorBetaPerS: number;
  criticalDampingCoeffNsPerM: number;
  maxDampingForPositivePeakNsPerM: number; // b_max = \sqrt{2mk}
  dampingRatioZeta: number;
  drivingAngularFrequencyRadPerS: number;
  drivingFrequencyHz: number;
  frequencyRatioOmegaToOmega0: number;
  staticDeflectionAmplitudeM: number;
  staticDeflectionAmplitudeCm: number;
  currentSteadyAmplitudeM: number;
  currentSteadyAmplitudeCm: number;
  currentPhaseLagRad: number;
  currentPhaseLagDeg: number;
  hasPositiveResonancePeak: boolean;
  isIdealUndampedLimit: boolean;
  isAtFrequencyEqualityOmegaEqualsOmega0: boolean;
  isAtTrueDisplacementResonancePeak: boolean;
  resonancePeakAngularFrequencyRadPerS: number;
  resonancePeakFrequencyHz: number;
  resonancePeakAmplitudeM: number;
  resonancePeakAmplitudeCm: number;
  amplitudeAtNaturalFrequencyM: number;
  amplitudeAtNaturalFrequencyCm: number;
  frequencyShiftFromNaturalRadPerS: number;
  resonanceExplanationVi: string;
  reusedForcedSolverOutput: ProblemDampedForcedOscillationsOutput;
  responseCurve: MechanicalResonanceCurvePoint[];
}

export function solveProblemMechanicalResonance(
  input: ProblemMechanicalResonanceInput
): ProblemMechanicalResonanceOutput {
  // Reuse Module 3 forced-oscillation solver directly (no duplicate resonance engine!)
  const forcedOut = solveProblemDampedForcedOscillations({
    excitationMode: 'forced_driven',
    massKg: input.massKg,
    springConstantNPerM: input.springConstantNPerM,
    dampingCoeffNsPerM: input.dampingCoeffNsPerM,
    drivingForceAmplitudeN: input.drivingForceAmplitudeN,
    drivingFrequencyHz: input.drivingFrequencyHz,
    drivingAngularFrequencyRadPerS: input.drivingAngularFrequencyRadPerS,
    initialDisplacementCm: 0,
    initialVelocityCmPerS: 0,
    evaluatedTimeSec: input.evaluatedTimeSec ?? 0,
  });

  const m = forcedOut.massKg;
  const k = forcedOut.springConstantNPerM;
  const b = forcedOut.dampingCoeffNsPerM;
  const f0 = forcedOut.drivingForceAmplitudeN;
  const omega0 = forcedOut.naturalAngularFrequencyRadPerS;
  const omegaD = forcedOut.drivingAngularFrequencyRadPerS;
  const beta = forcedOut.dampingFactorBetaPerS;

  const isIdealUndampedLimit = b <= 1e-7;
  const maxDampingForPositivePeakNsPerM = Math.sqrt(2 * m * k);
  const hasPositiveResonancePeak = forcedOut.hasDisplacementResonancePeak;

  const resonancePeakOmega = forcedOut.displacementResonanceOmegaRadPerS;
  const resonancePeakFreqHz = forcedOut.displacementResonanceFrequencyHz;
  const staticDeflectionM = f0 / k;

  const resonancePeakAmplitudeM = hasPositiveResonancePeak
    ? forcedOut.peakDisplacementAmplitudeM
    : staticDeflectionM;
  const amplitudeAtNaturalFrequencyM = forcedOut.amplitudeAtNaturalFrequencyM;

  const isAtFrequencyEqualityOmegaEqualsOmega0 =
    Math.abs(omegaD - omega0) / omega0 <= 0.015;
  const isAtTrueDisplacementResonancePeak =
    hasPositiveResonancePeak &&
    Math.abs(omegaD - resonancePeakOmega) / omega0 <= 0.015;

  let resonanceExplanationVi = '';
  if (isIdealUndampedLimit) {
    resonanceExplanationVi =
      'Giới hạn lý tưởng không ma sát (b = 0): Khi ω_d = ω_0, biên độ tăng tuyến tính theo thời gian x(t) ∝ t·sin(ω_0 t) tiến tới vô cùng (không tồn tại biên độ dừng hữu hạn).';
  } else if (hasPositiveResonancePeak) {
    resonanceExplanationVi = `Hệ có đỉnh cộng hưởng biên độ li độ dương (ω_0² > 2β² ⇔ b < √(2mk) = ${maxDampingForPositivePeakNsPerM.toFixed(2)} N·s/m): Đỉnh cực đại xảy ra tại ω_res = √(ω_0² - 2β²) = ${resonancePeakOmega.toFixed(3)} rad/s (nhỏ hơn tần số riêng ω_0 = ${omega0.toFixed(3)} rad/s), với A_max = ${(resonancePeakAmplitudeM * 100).toFixed(2)} cm ≥ A(ω_0) = ${(amplitudeAtNaturalFrequencyM * 100).toFixed(2)} cm.`;
  } else {
    resonanceExplanationVi = `Ma sát cản lớn (ω_0² ≤ 2β² ⇔ b ≥ √(2mk) = ${maxDampingForPositivePeakNsPerM.toFixed(2)} N·s/m): Đường cong đáp ứng A(ω) giảm đơn điệu theo ω, KHÔNG có đỉnh cộng hưởng ở tần số dương (cực đại nằm tại biên tĩnh ω → 0 với A(0) = F_0/k = ${(staticDeflectionM * 100).toFixed(2)} cm).`;
  }

  // Generate multi-damping response curve (Low, Medium, High damping + Current damping)
  const bLow = clampValue(
    input.lowDampingCoeffNsPerM ?? 0.1 * forcedOut.criticalDampingCoeffNsPerM,
    0.01,
    500
  );
  const bMed = clampValue(
    input.mediumDampingCoeffNsPerM ?? 0.3 * forcedOut.criticalDampingCoeffNsPerM,
    0.01,
    500
  );
  const bHigh = clampValue(
    input.highDampingCoeffNsPerM ?? 0.85 * forcedOut.criticalDampingCoeffNsPerM,
    0.01,
    500
  );
  const bCurSafe = Math.max(0.01 * forcedOut.criticalDampingCoeffNsPerM, b);

  const responseCurve: MechanicalResonanceCurvePoint[] = [];
  const numSweep = 100;
  for (let i = 0; i <= numSweep; i++) {
    const ratio = 0.02 + (i / numSweep) * 2.18;
    const om = ratio * omega0;
    const freq = om / (2 * Math.PI);

    const curEval = evaluateForcedSteadyAmplitudeAndPhase(m, k, bCurSafe, f0, om);
    const lowEval = evaluateForcedSteadyAmplitudeAndPhase(m, k, bLow, f0, om);
    const medEval = evaluateForcedSteadyAmplitudeAndPhase(m, k, bMed, f0, om);
    const highEval = evaluateForcedSteadyAmplitudeAndPhase(m, k, bHigh, f0, om);

    responseCurve.push({
      omegaRadPerS: Number(om.toFixed(3)),
      frequencyHz: Number(freq.toFixed(3)),
      frequencyRatio: Number(ratio.toFixed(3)),
      amplitudeCurrentCm: Number((curEval.amplitudeM * 100).toFixed(3)),
      amplitudeLowDampingCm: Number((lowEval.amplitudeM * 100).toFixed(3)),
      amplitudeMediumDampingCm: Number((medEval.amplitudeM * 100).toFixed(3)),
      amplitudeHighDampingCm: Number((highEval.amplitudeM * 100).toFixed(3)),
      phaseLagDeg: Number(radToDeg(curEval.phaseLagRad).toFixed(2)),
    });
  }

  return {
    massKg: m,
    springConstantNPerM: k,
    dampingCoeffNsPerM: b,
    drivingForceAmplitudeN: f0,
    naturalAngularFrequencyRadPerS: omega0,
    naturalFrequencyHz: forcedOut.naturalFrequencyHz,
    naturalPeriodS: forcedOut.naturalPeriodS,
    dampingFactorBetaPerS: beta,
    criticalDampingCoeffNsPerM: forcedOut.criticalDampingCoeffNsPerM,
    maxDampingForPositivePeakNsPerM,
    dampingRatioZeta: forcedOut.dampingRatioZeta,
    drivingAngularFrequencyRadPerS: omegaD,
    drivingFrequencyHz: forcedOut.drivingFrequencyHz,
    frequencyRatioOmegaToOmega0: forcedOut.frequencyRatioOmegaDToOmega0,
    staticDeflectionAmplitudeM: staticDeflectionM,
    staticDeflectionAmplitudeCm: staticDeflectionM * 100,
    currentSteadyAmplitudeM: forcedOut.steadyStateAmplitudeM,
    currentSteadyAmplitudeCm: forcedOut.steadyStateAmplitudeCm,
    currentPhaseLagRad: forcedOut.steadyStatePhaseLagRad,
    currentPhaseLagDeg: forcedOut.steadyStatePhaseLagDeg,
    hasPositiveResonancePeak,
    isIdealUndampedLimit,
    isAtFrequencyEqualityOmegaEqualsOmega0,
    isAtTrueDisplacementResonancePeak,
    resonancePeakAngularFrequencyRadPerS: resonancePeakOmega,
    resonancePeakFrequencyHz: resonancePeakFreqHz,
    resonancePeakAmplitudeM,
    resonancePeakAmplitudeCm: resonancePeakAmplitudeM * 100,
    amplitudeAtNaturalFrequencyM,
    amplitudeAtNaturalFrequencyCm: amplitudeAtNaturalFrequencyM * 100,
    frequencyShiftFromNaturalRadPerS: omega0 - resonancePeakOmega,
    resonanceExplanationVi,
    reusedForcedSolverOutput: forcedOut,
    responseCurve,
  };
}

// ----------------------------------------------------------------------------
// 32 VERIFIED PRACTICE QUESTIONS (8 PER MODULE: 3 MODE A, 2 MODE B, 3 MODE C)
// ----------------------------------------------------------------------------

export interface MechanicalOscillationMCQuestion {
  id: string;
  promptLatex: string;
  options: { key: 'A' | 'B' | 'C' | 'D'; labelLatex: string }[];
  correctKey: 'A' | 'B' | 'C' | 'D';
  explanationLatex: string;
}

export interface MechanicalOscillationTFQuestion {
  id: string;
  stemLatex: string;
  statements: {
    key: 'a' | 'b' | 'c' | 'd';
    statementLatex: string;
    isTrue: boolean;
    explanationLatex: string;
  }[];
}

export interface MechanicalOscillationSAQuestion {
  id: string;
  promptLatex: string;
  unitVi: string;
  expectedValue: number;
  tolerance: number;
  explanationLatex: string;
}

export interface MechanicalOscillationPracticeQuestionSet {
  moduleId: MechanicalOscillationModuleId;
  modeAQuestions: MechanicalOscillationMCQuestion[];
  modeBQuestions: MechanicalOscillationTFQuestion[];
  modeCQuestions: MechanicalOscillationSAQuestion[];
}

export function validateMechanicalOscillationShortAnswer(
  rawInput: string,
  expectedValue: number,
  tolerance: number
): { isValidNumber: boolean; parsedValue: number | null; isCorrect: boolean } {
  const cleaned = String(rawInput ?? '')
    .trim()
    .replace(',', '.');
  if (!cleaned) {
    return { isValidNumber: false, parsedValue: null, isCorrect: false };
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    return { isValidNumber: false, parsedValue: null, isCorrect: false };
  }
  return {
    isValidNumber: true,
    parsedValue: parsed,
    isCorrect: Math.abs(parsed - expectedValue) <= Math.max(1e-9, tolerance),
  };
}

export function generateMechanicalOscillationPracticeQuestions(
  moduleId: MechanicalOscillationModuleId
): MechanicalOscillationPracticeQuestionSet {
  if (moduleId === 'problem_g11_simple_harmonic_motion') {
    return {
      moduleId,
      modeAQuestions: [
        {
          id: 'mos_shm_mc_1',
          promptLatex:
            'Một con lắc lò xo gồm vật nhỏ khối lượng $m = 0{,}4\\,\\text{kg}$ và lò xo nhẹ có độ cứng $k = 40\\,\\text{N/m}$ dao động điều hòa. Tần số góc $\\omega$ và chu kỳ $T$ của con lắc lần lượt là (lấy $\\pi \\approx 3{,}1416$):',
          options: [
            {
              key: 'A',
              labelLatex: '$\\omega = 10\\,\\text{rad/s};\\quad T \\approx 0{,}628\\,\\text{s}$',
            },
            {
              key: 'B',
              labelLatex: '$\\omega = 100\\,\\text{rad/s};\\quad T \\approx 0{,}063\\,\\text{s}$',
            },
            {
              key: 'C',
              labelLatex: '$\\omega = 5\\,\\text{rad/s};\\quad T \\approx 1{,}257\\,\\text{s}$',
            },
            {
              key: 'D',
              labelLatex: '$\\omega = 20\\,\\text{rad/s};\\quad T \\approx 0{,}314\\,\\text{s}$',
            },
          ],
          correctKey: 'A',
          explanationLatex:
            'Áp dụng công thức $\\omega = \\sqrt{\\frac{k}{m}} = \\sqrt{\\frac{40}{0{,}4}} = 10\\,\\text{rad/s}$ và $T = \\frac{2\\pi}{\\omega} = \\frac{2\\pi}{10} \\approx 0{,}6283\\,\\text{s}$.',
        },
        {
          id: 'mos_shm_mc_2',
          promptLatex:
            'Trong dao động điều hòa $x = A\\cos(\\omega t + \\varphi)$, phát biểu nào sau đây là **đúng** về mối quan hệ pha giữa li độ $x$, vận tốc $v$ và gia tốc $a$?',
          options: [
            {
              key: 'A',
              labelLatex: 'Vận tốc $v$ trễ pha $\\frac{\\pi}{2}$ so với li độ $x$ và cùng pha với gia tốc $a$.',
            },
            {
              key: 'B',
              labelLatex: 'Vận tốc $v$ sớm pha $\\frac{\\pi}{2}$ so với li độ $x$; gia tốc $a$ sớm pha $\\frac{\\pi}{2}$ so với vận tốc $v$ và ngược pha với li độ $x$.',
            },
            {
              key: 'C',
              labelLatex: 'Gia tốc $a$ luôn cùng pha với li độ $x$ vì $a = \\omega^2 x$.',
            },
            {
              key: 'D',
              labelLatex: 'Li độ $x$, vận tốc $v$ và gia tốc $a$ luôn biến thiên cùng pha với nhau.',
            },
          ],
          correctKey: 'B',
          explanationLatex:
            'Vì $v = x\' = -\\omega A\\sin(\\omega t + \\varphi) = \\omega A\\cos\\left(\\omega t + \\varphi + \\frac{\\pi}{2}\\right)$ nên $v$ sớm pha $\\frac{\\pi}{2}$ so với $x$. Gia tốc $a = v\' = -\\omega^2 x = \\omega^2 A\\cos(\\omega t + \\varphi + \\pi)$ sớm pha $\\frac{\\pi}{2}$ so với $v$ và ngược pha với $x$.',
        },
        {
          id: 'mos_shm_mc_3',
          promptLatex:
            'Một con lắc lò xo treo thẳng đứng có độ cứng $k = 100\\,\\text{N/m}$, vật nặng $m = 0{,}4\\,\\text{kg}$, lấy $g = 10\\,\\text{m/s}^2$. Chọn gốc tọa độ $O$ tại vị trí cân bằng, trục $Ox$ thẳng đứng hướng xuống. Khi vật dao động với biên độ $A = 6\\,\\text{cm}$, độ lớn lực đàn hồi cực đại và cực tiểu của lò xo lần lượt là:',
          options: [
            {
              key: 'A',
              labelLatex: '$F_{\\text{đh,max}} = 10\\,\\text{N};\\quad F_{\\text{đh,min}} = 2\\,\\text{N}$',
            },
            {
              key: 'B',
              labelLatex: '$F_{\\text{đh,max}} = 10\\,\\text{N};\\quad F_{\\text{đh,min}} = 0\\,\\text{N}$',
            },
            {
              key: 'C',
              labelLatex: '$F_{\\text{đh,max}} = 6\\,\\text{N};\\quad F_{\\text{đh,min}} = 0\\,\\text{N}$',
            },
            {
              key: 'D',
              labelLatex: '$F_{\\text{đh,max}} = 6\\,\\text{N};\\quad F_{\\text{đh,min}} = 4\\,\\text{N}$',
            },
          ],
          correctKey: 'B',
          explanationLatex:
            'Tại VTCB lò xo giãn $\\Delta l_0 = \\frac{mg}{k} = \\frac{0{,}4 \\times 10}{100} = 0{,}04\\,\\text{m} = 4\\,\\text{cm}$. Vì $A = 6\\,\\text{cm} > \\Delta l_0 = 4\\,\\text{cm}$ nên trên quỹ đạo có vị trí lò xo không biến dạng ($x = -\\Delta l_0 = -4\\,\\text{cm}$), suy ra $F_{\\text{đh,min}} = 0\\,\\text{N}$ và $F_{\\text{đh,max}} = k(\\Delta l_0 + A) = 100 \\times (0{,}04 + 0{,}06) = 10\\,\\text{N}$.',
        },
      ],
      modeBQuestions: [
        {
          id: 'mos_shm_tf_1',
          stemLatex:
            'Một con lắc lò xo nằm ngang gồm vật nhỏ $m = 0{,}2\\,\\text{kg}$ và lò xo có độ cứng $k = 80\\,\\text{N/m}$. Tại thời điểm $t = 0$, kéo vật đến vị trí có li độ $x_0 = 3\\,\\text{cm}$ rồi truyền vận tốc ban đầu $v_0 = 80\\,\\text{cm/s}$ theo chiều dương trục $Ox$. Xét tính đúng/sai của các nhận định sau:',
          statements: [
            {
              key: 'a',
              statementLatex:
                'Tần số góc dao động riêng của con lắc là $\\omega = 20\\,\\text{rad/s}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. $\\omega = \\sqrt{\\frac{k}{m}} = \\sqrt{\\frac{80}{0{,}2}} = 20\\,\\text{rad/s}$.',
            },
            {
              key: 'b',
              statementLatex:
                'Biên độ dao động của vật là $A = 5\\,\\text{cm}$ và tốc độ cực đại là $v_{\\max} = 100\\,\\text{cm/s}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. $A = \\sqrt{x_0^2 + \\left(\\frac{v_0}{\\omega}\\right)^2} = \\sqrt{3^2 + \\left(\\frac{80}{20}\\right)^2} = 5\\,\\text{cm}$; $v_{\\max} = \\omega A = 20 \\times 5 = 100\\,\\text{cm/s}$.',
            },
            {
              key: 'c',
              statementLatex:
                'Pha ban đầu của dao động là $\\varphi = +\\arccos(0{,}6)\\,\\text{rad} \\approx +53{,}13^\\circ$.',
              isTrue: false,
              explanationLatex:
                'Sai. Vì tại $t = 0$ vật chuyển động theo chiều dương ($v_0 = -\\omega A\\sin\\varphi > 0$) nên $\\sin\\varphi < 0 \\implies \\varphi = -\\arccos(0{,}6)\\,\\text{rad} \\approx -53{,}13^\\circ$.',
            },
            {
              key: 'd',
              statementLatex:
                'Cơ năng toàn phần của con lắc được bảo toàn và bằng $W = 0{,}10\\,\\text{J}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. $W = \\frac{1}{2}kA^2 = \\frac{1}{2} \\times 80 \\times (0{,}05)^2 = 0{,}10\\,\\text{J}$.',
            },
          ],
        },
        {
          id: 'mos_shm_tf_2',
          stemLatex:
            'Xét sự biến thiên động năng $W_d$, thế năng $W_t$ và quãng đường đi được của một con lắc lò xo dao động điều hòa với biên độ $A = 6\\,\\text{cm}$, tần số $f = 2{,}5\\,\\text{Hz}$ (chu kỳ $T = 0{,}4\\,\\text{s}$):',
          statements: [
            {
              key: 'a',
              statementLatex:
                'Động năng $W_d$ và thế năng $W_t$ đều biến thiên tuần hoàn với tần số $f\' = 2f = 5{,}0\\,\\text{Hz}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. Khi li độ biến thiên với tần số $f$ thì $W_d$ và $W_t$ biến thiên tuần hoàn với tần số $2f = 5{,}0\\,\\text{Hz}$ (chu kỳ $T/2 = 0{,}2\\,\\text{s}$).',
            },
            {
              key: 'b',
              statementLatex:
                'Tại các vị trí có li độ $x = \\pm\\frac{A}{2}$, động năng bằng thế năng ($W_d = W_t$).',
              isTrue: false,
              explanationLatex:
                'Sai. Khi $W_d = W_t$ thì $W = 2W_t \\implies x = \\pm\\frac{A}{\\sqrt{2}}$. Còn tại $x = \\pm\\frac{A}{2}$ thì $W_t = \\frac{1}{4}W$ và $W_d = \\frac{3}{4}W = 3W_t$.',
            },
            {
              key: 'c',
              statementLatex:
                'Quãng đường vật đi được trong một chu kỳ $T = 0{,}4\\,\\text{s}$ luôn bằng $4A = 24\\,\\text{cm}$ bất kể pha ban đầu $\\varphi$.',
              isTrue: true,
              explanationLatex:
                'Đúng. Trong 1 chu kỳ $T$ (hoặc nửa chu kỳ $T/2$), quãng đường luôn không phụ thuộc pha ban đầu và lần lượt bằng $4A = 24\\,\\text{cm}$ (hoặc $2A = 12\\,\\text{cm}$).',
            },
            {
              key: 'd',
              statementLatex:
                'Nếu vật xuất phát từ vị trí biên dương ($\\varphi = 0$), sau thời gian $t = 1\\,\\text{s} = 2{,}5T$ thì li độ của vật là $x = -6\\,\\text{cm}$ và tổng quãng đường đã đi là $S = 60\\,\\text{cm}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. Sau $2{,}5T = 5 \\times \\frac{T}{2}$, vật đi từ $+A$ đến $-A$ ($x = -6\\,\\text{cm}$) và quãng đường tổng cộng là $S = 2{,}5 \\times 4A = 10A = 60\\,\\text{cm}$.',
            },
          ],
        },
      ],
      modeCQuestions: [
        {
          id: 'mos_shm_sa_1',
          promptLatex:
            'Một con lắc lò xo có độ cứng $k = 50\\,\\text{N/m}$ dao động điều hòa với biên độ $A = 8\\,\\text{cm}$. Tính cơ năng toàn phần $W$ của con lắc theo đơn vị Joule (J).',
          unitVi: 'J',
          expectedValue: 0.16,
          tolerance: 0.005,
          explanationLatex:
            'Đổi $A = 8\\,\\text{cm} = 0{,}08\\,\\text{m}$. Cơ năng của con lắc là $W = \\frac{1}{2}kA^2 = 0{,}5 \\times 50 \\times 0{,}08^2 = 0{,}16\\,\\text{J}$.',
        },
        {
          id: 'mos_shm_sa_2',
          promptLatex:
            'Một vật dao động điều hòa theo phương trình $x = 10\\cos(4\\pi t)\\,\\text{(cm)}$ ($t$ tính bằng giây). Tính tổng quãng đường $S$ (theo đơn vị cm) mà vật đi được trong khoảng thời gian $\\Delta t = 1{,}25\\,\\text{s}$ kể từ $t = 0$.',
          unitVi: 'cm',
          expectedValue: 100,
          tolerance: 0.5,
          explanationLatex:
            'Chu kỳ dao động $T = \\frac{2\\pi}{4\\pi} = 0{,}5\\,\\text{s}$. Khoảng thời gian $\\Delta t = 1{,}25\\,\\text{s} = 2{,}5T = 5 \\times \\frac{T}{2}$. Vì mỗi nửa chu kỳ vật đi được quãng đường $2A = 20\\,\\text{cm}$ nên $S = 5 \\times 20 = 100\\,\\text{cm}$.',
        },
        {
          id: 'mos_shm_sa_3',
          promptLatex:
            'Một con lắc lò xo treo thẳng đứng có vật nặng $m = 0{,}25\\,\\text{kg}$, độ cứng $k = 100\\,\\text{N/m}$, tại nơi có $g = 10\\,\\text{m/s}^2$. Tính độ giãn tĩnh $\\Delta l_0$ của lò xo tại vị trí cân bằng theo đơn vị xentimét (cm).',
          unitVi: 'cm',
          expectedValue: 2.5,
          tolerance: 0.05,
          explanationLatex:
            'Tại vị trí cân bằng: $k\\Delta l_0 = mg \\implies \\Delta l_0 = \\frac{mg}{k} = \\frac{0{,}25 \\times 10}{100} = 0{,}025\\,\\text{m} = 2{,}5\\,\\text{cm}$.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g11_simple_pendulum') {
    return {
      moduleId,
      modeAQuestions: [
        {
          id: 'mos_pend_mc_1',
          promptLatex:
            'Một con lắc đơn có chiều dài dây treo $l = 1{,}0\\,\\text{m}$ dao động điều hòa với biên độ góc nhỏ tại nơi có gia tốc trọng trường $g = 9{,}8\\,\\text{m/s}^2$. Chu kỳ dao động nhỏ $T_0$ của con lắc là:',
          options: [
            {
              key: 'A',
              labelLatex: '$T_0 \\approx 2{,}007\\,\\text{s}$',
            },
            {
              key: 'B',
              labelLatex: '$T_0 \\approx 1{,}004\\,\\text{s}$',
            },
            {
              key: 'C',
              labelLatex: '$T_0 \\approx 0{,}498\\,\\text{s}$',
            },
            {
              key: 'D',
              labelLatex: '$T_0 \\approx 3{,}142\\,\\text{s}$',
            },
          ],
          correctKey: 'A',
          explanationLatex:
            'Áp dụng công thức chu kỳ dao động nhỏ của con lắc đơn: $T_0 = 2\\pi\\sqrt{\\frac{l}{g}} = 2\\pi\\sqrt{\\frac{1{,}0}{9{,}8}} \\approx 2{,}0071\\,\\text{s}$.',
        },
        {
          id: 'mos_pend_mc_2',
          promptLatex:
            'Tại cùng một vị trí địa lý, nếu tăng khối lượng quả nặng của con lắc đơn lên gấp $4$ lần và giữ nguyên chiều dài dây treo $l$ cũng như biên độ góc nhỏ ($\\theta_0 \\le 10^\\circ$), thì chu kỳ dao động nhỏ $T_0$ của con lắc sẽ:',
          options: [
            {
              key: 'A',
              labelLatex: 'Tăng lên gấp $2$ lần.',
            },
            {
              key: 'B',
              labelLatex: 'Giảm đi $2$ lần.',
            },
            {
              key: 'C',
              labelLatex: 'Không thay đổi vì $T_0 = 2\\pi\\sqrt{\\frac{l}{g}}$ độc lập với khối lượng $m$.',
            },
            {
              key: 'D',
              labelLatex: 'Tăng lên gấp $4$ lần.',
            },
          ],
          correctKey: 'C',
          explanationLatex:
            'Chu kỳ dao động nhỏ của con lắc đơn $T_0 = 2\\pi\\sqrt{\\frac{l}{g}}$ chỉ phụ thuộc vào chiều dài dây treo $l$ và gia tốc trọng trường $g$, hoàn toàn không phụ thuộc vào khối lượng $m$ của vật nặng.',
        },
        {
          id: 'mos_pend_mc_3',
          promptLatex:
            'Khi con lắc đơn được kéo lệch khỏi phương thẳng đứng một góc lớn $\\theta_0 = 60^\\circ$ rồi thả nhẹ (bỏ qua mọi ma sát), nhận định nào sau đây là **chính xác** khi so sánh chuyển động thực tế $\\ddot{\\theta} + \\frac{g}{l}\\sin\\theta = 0$ với mô hình xấp xỉ góc nhỏ?',
          options: [
            {
              key: 'A',
              labelLatex: 'Chu kỳ thực tế $T_{\\text{exact}}$ vẫn bằng đúng $2\\pi\\sqrt{\\frac{l}{g}}$ vì cơ năng bảo toàn.',
            },
            {
              key: 'B',
              labelLatex: 'Vì $\\sin\\theta < \\theta$ với mọi $\\theta \\in (0, \\pi/2]$, mô-men lực kéo về thực tế nhỏ hơn xấp xỉ tuyến tính nên chu kỳ thực tế $T_{\\text{exact}} > 2\\pi\\sqrt{\\frac{l}{g}}$ (tăng khoảng $7{,}3\\%$).',
            },
            {
              key: 'C',
              labelLatex: 'Chu kỳ thực tế $T_{\\text{exact}}$ nhỏ hơn $2\\pi\\sqrt{\\frac{l}{g}}$.',
            },
            {
              key: 'D',
              labelLatex: 'Ở góc lớn $60^\\circ$, cơ năng của con lắc đơn không còn được bảo toàn dù không có ma sát.',
            },
          ],
          correctKey: 'B',
          explanationLatex:
            'Với góc lớn $\\theta_0 = 60^\\circ$, $\\sin\\theta < \\theta$ làm lực kéo về thực tế yếu hơn so với xấp xỉ tuyến tính, dẫn đến chu kỳ thực tế $T_{\\text{exact}} \\approx T_0\\left(1 + \\frac{\\theta_0^2}{16} + \\dots\\right) \\approx 1{,}0732\\,T_0 > T_0$, trong khi cơ năng $W = mgl(1 - \\cos\\theta_0)$ vẫn bảo toàn tuyệt đối.',
        },
      ],
      modeBQuestions: [
        {
          id: 'mos_pend_tf_1',
          stemLatex:
            'Một con lắc đơn gồm quả cầu nhỏ khối lượng $m = 0{,}2\\,\\text{kg}$ treo vào sợi dây mảnh không giãn chiều dài $l = 1{,}0\\,\\text{m}$ tại nơi có $g = 10\\,\\text{m/s}^2$. Kéo con lắc lệch khỏi vị trí cân bằng góc $\\theta_0 = 60^\\circ$ rồi buông nhẹ không vận tốc đầu. Bỏ qua lực cản không khí:',
          statements: [
            {
              key: 'a',
              statementLatex:
                'Thế năng cực đại của con lắc (chọn mốc thế năng tại vị trí thấp nhất) là $W_{t,\\max} = mgl(1 - \\cos 60^\\circ) = 1{,}0\\,\\text{J}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. $W_{t,\\max} = mgl(1 - \\cos 60^\\circ) = 0{,}2 \\times 10 \\times 1{,}0 \\times (1 - 0{,}5) = 1{,}0\\,\\text{J}$.',
            },
            {
              key: 'b',
              statementLatex:
                'Tốc độ dài cực đại của vật nặng khi đi qua vị trí cân bằng là $v_{\\max} = \\sqrt{2gl(1 - \\cos\\theta_0)} = \\sqrt{10}\\,\\text{m/s} \\approx 3{,}162\\,\\text{m/s}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. Áp dụng bảo toàn cơ năng $\\frac{1}{2}mv_{\\max}^2 = mgl(1 - \\cos 60^\\circ) \\implies v_{\\max} = \\sqrt{2 \\times 10 \\times 1 \\times 0{,}5} = \\sqrt{10}\\,\\text{m/s} \\approx 3{,}162\\,\\text{m/s}$.',
            },
            {
              key: 'c',
              statementLatex:
                'Lực căng dây tại vị trí biên ($\\theta = 60^\\circ$) lớn hơn lực căng dây tại vị trí cân bằng ($\\theta = 0^\\circ$).',
              isTrue: false,
              explanationLatex:
                'Sai. Tại vị trí biên $\\tau_{\\min} = mg\\cos 60^\\circ = 0{,}5mg = 1\\,\\text{N}$, còn tại vị trí cân bằng $\\tau_{\\max} = mg(3 - 2\\cos 60^\\circ) = 2mg = 4\\,\\text{N}$.',
            },
            {
              key: 'd',
              statementLatex:
                'Dao động của con lắc ở biên độ góc $\\theta_0 = 60^\\circ$ là dao động tuần hoàn bảo toàn cơ năng nhưng không phải là dao động điều hòa thuần túy.',
              isTrue: true,
              explanationLatex:
                'Đúng. Vì $\\theta_0 = 60^\\circ$ vượt xa giới hạn góc nhỏ ($\\le 10^\\circ$) nên $\\sin\\theta \\neq \\theta$; dao động là tuần hoàn phi tuyến bảo toàn cơ năng.',
            },
          ],
        },
        {
          id: 'mos_pend_tf_2',
          stemLatex:
            'Khảo sát sự phụ thuộc của chu kỳ dao động nhỏ $T_0 = 2\\pi\\sqrt{\\frac{l}{g}}$ của con lắc đơn vào chiều dài dây $l$ và gia tốc trọng trường $g$:',
          statements: [
            {
              key: 'a',
              statementLatex:
                'Khi tăng chiều dài dây treo $l$ lên gấp $4$ lần tại cùng một nơi thì chu kỳ dao động nhỏ tăng lên gấp $2$ lần.',
              isTrue: true,
              explanationLatex:
                'Đúng. Vì $T_0 \\propto \\sqrt{l}$ nên khi $l\' = 4l$ thì $T_0\' = 2T_0$.',
            },
            {
              key: 'b',
              statementLatex:
                'Đồ thị biểu diễn bình phương chu kỳ $T_0^2$ theo chiều dài dây treo $l$ là một đường thẳng đi qua gốc tọa độ có hệ số góc $\\frac{4\\pi^2}{g}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. Từ $T_0 = 2\\pi\\sqrt{\\frac{l}{g}} \\implies T_0^2 = \\left(\\frac{4\\pi^2}{g}\\right)l$ là hàm bậc nhất theo $l$.',
            },
            {
              key: 'c',
              statementLatex:
                'Đưa con lắc đơn từ mặt đất ($g = 9{,}8\\,\\text{m/s}^2$) lên Mặt Trăng ($g_{\\text{MT}} \\approx 1{,}62\\,\\text{m/s}^2$) thì tần số dao động nhỏ của con lắc tăng lên.',
              isTrue: false,
              explanationLatex:
                'Sai. Tần số $f_0 = \\frac{1}{2\\pi}\\sqrt{\\frac{g}{l}} \\propto \\sqrt{g}$. Trên Mặt Trăng $g$ giảm khoảng $6$ lần nên tần số $f_0$ giảm khoảng $\\sqrt{6} \\approx 2{,}46$ lần (chu kỳ tăng $2{,}46$ lần).',
            },
            {
              key: 'd',
              statementLatex:
                'Tại vị trí cân bằng ($\\theta = 0$), thế năng trọng trường của con lắc đạt cực tiểu ($W_t = 0$) và động năng đạt cực đại ($W_d = W$).',
              isTrue: true,
              explanationLatex:
                'Đúng. Tại VTCB $\\theta = 0 \\implies 1 - \\cos\\theta = 0 \\implies W_t = 0$ và toàn bộ cơ năng chuyển hóa thành động năng $W_d = W$.',
            },
          ],
        },
      ],
      modeCQuestions: [
        {
          id: 'mos_pend_sa_1',
          promptLatex:
            'Một con lắc đơn có chiều dài $l = 0{,}98\\,\\text{m}$ dao động nhỏ tại nơi có gia tốc trọng trường $g = 9{,}8\\,\\text{m/s}^2$. Tính tần số góc $\\omega_0$ của con lắc theo đơn vị rad/s (làm tròn đến 2 chữ số thập phân).',
          unitVi: 'rad/s',
          expectedValue: 3.16,
          tolerance: 0.03,
          explanationLatex:
            'Tần số góc $\\omega_0 = \\sqrt{\\frac{g}{l}} = \\sqrt{\\frac{9{,}8}{0{,}98}} = \\sqrt{10} \\approx 3{,}162\\,\\text{rad/s}$.',
        },
        {
          id: 'mos_pend_sa_2',
          promptLatex:
            'Một con lắc đơn có vật nặng $m = 0{,}5\\,\\text{kg}$, dây dài $l = 1{,}0\\,\\text{m}$ tại nơi có $g = 10\\,\\text{m/s}^2$. Kéo con lắc lệch góc $\\theta_0 = 60^\\circ$ rồi thả nhẹ. Tính cơ năng $W$ của con lắc theo đơn vị Joule (J).',
          unitVi: 'J',
          expectedValue: 2.5,
          tolerance: 0.05,
          explanationLatex:
            'Cơ năng $W = mgl(1 - \\cos 60^\\circ) = 0{,}5 \\times 10 \\times 1{,}0 \\times (1 - 0{,}5) = 2{,}5\\,\\text{J}$.',
        },
        {
          id: 'mos_pend_sa_3',
          promptLatex:
            'Trong bài toán trên ($m = 0{,}5\\,\\text{kg}, g = 10\\,\\text{m/s}^2, \\theta_0 = 60^\\circ$), tính độ lớn lực căng dây cực đại $\\tau_{\\max}$ khi vật đi qua vị trí cân bằng theo đơn vị Newton (N).',
          unitVi: 'N',
          expectedValue: 10,
          tolerance: 0.1,
          explanationLatex:
            'Tại vị trí cân bằng: $\\tau_{\\max} = mg(3 - 2\\cos\\theta_0) = 0{,}5 \\times 10 \\times (3 - 2 \\times 0{,}5) = 10\\,\\text{N}$.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g11_damped_forced_oscillations') {
    return {
      moduleId,
      modeAQuestions: [
        {
          id: 'mos_df_mc_1',
          promptLatex:
            'Cho phương trình vi phân của hệ dao động tắt dần tự do: $m\\ddot{x} + b\\dot{x} + kx = 0$ ($m, k > 0, b > 0$). Hệ dao động ở chế độ **tắt dần dưới tới hạn** (có dao động quanh vị trí cân bằng với biên độ giảm dần theo hàm mũ) khi và chỉ khi:',
          options: [
            {
              key: 'A',
              labelLatex: '$b^2 < 4mk \\iff \\beta = \\frac{b}{2m} < \\omega_0 = \\sqrt{\\frac{k}{m}}$',
            },
            {
              key: 'B',
              labelLatex: '$b^2 = 4mk \\iff \\beta = \\omega_0$',
            },
            {
              key: 'C',
              labelLatex: '$b^2 > 4mk \\iff \\beta > \\omega_0$',
            },
            {
              key: 'D',
              labelLatex: '$b > 2mk$',
            },
          ],
          correctKey: 'A',
          explanationLatex:
            'Phương trình đặc trưng $mr^2 + br + k = 0$ có biệt thức $\\Delta = b^2 - 4mk$. Khi $b^2 < 4mk$ (tức $\\beta = \\frac{b}{2m} < \\omega_0 = \\sqrt{\\frac{k}{m}}$), nghiệm phức liên hợp $r = -\\beta \\pm i\\omega_d$ cho dao động tắt dần dưới tới hạn với tần số góc riêng tắt dần $\\omega_d = \\sqrt{\\omega_0^2 - \\beta^2}$.',
        },
        {
          id: 'mos_df_mc_2',
          promptLatex:
            'Một hệ dao động cưỡng bức ở trạng thái ổn định (steady state) dưới tác dụng của ngoại lực tuần hoàn $F(t) = F_0\\cos(\\omega_d t)$ theo phương trình $m\\ddot{x} + b\\dot{x} + kx = F_0\\cos(\\omega_d t)$. Tần số góc của dao động cưỡng bức ổn định là:',
          options: [
            {
              key: 'A',
              labelLatex: 'Luôn bằng tần số góc riêng $\\omega_0 = \\sqrt{\\frac{k}{m}}$ của hệ.',
            },
            {
              key: 'B',
              labelLatex: 'Luôn bằng tần số góc tắt dần tự do $\\omega_d^{(\\text{natural})} = \\sqrt{\\omega_0^2 - \\beta^2}$.',
            },
            {
              key: 'C',
              labelLatex: 'Bằng đúng tần số góc $\\omega_d$ của ngoại lực cưỡng bức tuần hoàn.',
            },
            {
              key: 'D',
              labelLatex: 'Bằng trung bình cộng $\\frac{\\omega_0 + \\omega_d}{2}$.',
            },
          ],
          correctKey: 'C',
          explanationLatex:
            'Sau giai đoạn chuyển tiếp (transient) khi thành phần dao động riêng tắt dần $e^{-\\beta t} \\to 0$, ở trạng thái ổn định hệ dao động điều hòa với tần số góc bằng đúng tần số góc $\\omega_d$ của ngoại lực cưỡng bức.',
        },
        {
          id: 'mos_df_mc_3',
          promptLatex:
            'Công thức tính biên độ dao động cưỡng bức ở trạng thái ổn định $A(\\omega_d)$ của hệ $m\\ddot{x} + b\\dot{x} + kx = F_0\\cos(\\omega_d t)$ là:',
          options: [
            {
              key: 'A',
              labelLatex: '$A(\\omega_d) = \\frac{F_0}{\\sqrt{(k - m\\omega_d^2)^2 + (b\\omega_d)^2}}$',
            },
            {
              key: 'B',
              labelLatex: '$A(\\omega_d) = \\frac{F_0}{k + m\\omega_d^2 + b\\omega_d}$',
            },
            {
              key: 'C',
              labelLatex: '$A(\\omega_d) = \\frac{F_0}{\\sqrt{k^2 + (b\\omega_d)^2}}$',
            },
            {
              key: 'D',
              labelLatex: '$A(\\omega_d) = \\frac{F_0}{m\\omega_d^2}$',
            },
          ],
          correctKey: 'A',
          explanationLatex:
            'Thay nghiệm riêng $x_p(t) = A\\cos(\\omega_d t - \\varphi)$ vào phương trình $m\\ddot{x} + b\\dot{x} + kx = F_0\\cos(\\omega_d t)$ thu được $(k - m\\omega_d^2)A = F_0\\cos\\varphi$ và $(b\\omega_d)A = F_0\\sin\\varphi$, suy ra $A(\\omega_d) = \\frac{F_0}{\\sqrt{(k - m\\omega_d^2)^2 + (b\\omega_d)^2}}$.',
        },
      ],
      modeBQuestions: [
        {
          id: 'mos_df_tf_1',
          stemLatex:
            'Cho hệ con lắc lò xo có khối lượng $m = 1{,}0\\,\\text{kg}$ và độ cứng $k = 100\\,\\text{N/m}$. Xét dao động tự do có lực cản nhớt $F_c = -b\\dot{x}$:',
          statements: [
            {
              key: 'a',
              statementLatex:
                'Tần số góc riêng không cản của hệ là $\\omega_0 = 10\\,\\text{rad/s}$ và hệ số cản tới hạn là $b_{\\text{crit}} = 2\\sqrt{mk} = 20\\,\\text{N}\\cdot\\text{s/m}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. $\\omega_0 = \\sqrt{\\frac{100}{1}} = 10\\,\\text{rad/s}$ và $b_{\\text{crit}} = 2\\sqrt{1 \\times 100} = 20\\,\\text{N}\\cdot\\text{s/m}$ ($b_{\\text{crit}}^2 = 4mk = 400$).',
            },
            {
              key: 'b',
              statementLatex:
                'Khi $b = 12\\,\\text{N}\\cdot\\text{s/m}$, hệ dao động tắt dần dưới tới hạn với hệ số tắt dần $\\beta = \\frac{b}{2m} = 6\\,\\text{s}^{-1}$ và tần số góc riêng tắt dần $\\omega_d^{(\\text{natural})} = \\sqrt{10^2 - 6^2} = 8\\,\\text{rad/s}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. Với $b = 12 < 20$, $\\beta = \\frac{12}{2 \\times 1} = 6\\,\\text{s}^{-1}$ và $\\omega_d^{(\\text{natural})} = \\sqrt{\\omega_0^2 - \\beta^2} = \\sqrt{100 - 36} = 8\\,\\text{rad/s}$.',
            },
            {
              key: 'c',
              statementLatex:
                'Khi $b = 25\\,\\text{N}\\cdot\\text{s/m}$ ($b^2 = 625 > 4mk = 400$), hệ vẫn dao động qua lại nhiều lần quanh vị trí cân bằng nhưng với chu kỳ dài hơn.',
              isTrue: false,
              explanationLatex:
                'Sai. Khi $b^2 > 4mk$, hệ ở chế độ quá tới hạn (overdamped): vật trở về vị trí cân bằng một cách đơn điệu theo tổng hai hàm mũ suy giảm mà không dao động tuần hoàn qua lại.',
            },
            {
              key: 'd',
              statementLatex:
                'Trong chế độ tắt dần dưới tới hạn, đường bao biên độ giảm theo quy luật hàm mũ $A(t) = A_0 e^{-\\beta t}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. Nghiệm tắt dần dưới tới hạn có dạng $x(t) = A_0 e^{-\\beta t}\\cos(\\omega_d^{(\\text{natural})} t + \\varphi)$ với đường bao $\\pm A_0 e^{-\\beta t}$.',
            },
          ],
        },
        {
          id: 'mos_df_tf_2',
          stemLatex:
            'Tác dụng ngoại lực cưỡng bức $F(t) = F_0\\cos(\\omega_d t)$ với $F_0 = 12\\,\\text{N}$ lên hệ $m = 1{,}0\\,\\text{kg}, k = 100\\,\\text{N/m}, b = 12\\,\\text{N}\\cdot\\text{s/m}$:',
          statements: [
            {
              key: 'a',
              statementLatex:
                'Khi tần số góc ngoại lực bằng tần số góc riêng $\\omega_d = \\omega_0 = 10\\,\\text{rad/s}$, biên độ dao động cưỡng bức ổn định là $A(10) = \\frac{F_0}{b\\omega_0} = 0{,}10\\,\\text{m} = 10\\,\\text{cm}$.',
              isTrue: true,
              explanationLatex:
                'Đúng. Tại $\\omega_d = \\omega_0 = 10\\,\\text{rad/s}$, $k - m\\omega_d^2 = 0 \\implies A(10) = \\frac{12}{12 \\times 10} = 0{,}10\\,\\text{m} = 10\\,\\text{cm}$.',
            },
            {
              key: 'b',
              statementLatex:
                'Tại $\\omega_d = \\omega_0 = 10\\,\\text{rad/s}$, li độ dao động cưỡng bức ổn định $x(t)$ trễ pha đúng $\\frac{\\pi}{2}$ ($90^\\circ$) so với ngoại lực $F(t)$.',
              isTrue: true,
              explanationLatex:
                'Đúng. Độ trễ pha $\\varphi = \\text{atan2}(b\\omega_d, k - m\\omega_d^2) = \\text{atan2}(120, 0) = \\frac{\\pi}{2}\\,\\text{rad} = 90^\\circ$.',
            },
            {
              key: 'c',
              statementLatex:
                'Biên độ dao động cưỡng bức ổn định phụ thuộc mạnh vào li độ ban đầu $x_0$ và vận tốc ban đầu $v_0$ của vật.',
              isTrue: false,
              explanationLatex:
                'Sai. Điều kiện đầu $(x_0, v_0)$ chỉ quyết định thành phần chuyển tiếp $x_{\\text{transient}}(t) \\propto e^{-\\beta t}$ (tắt dần về $0$ khi $t$ lớn). Biên độ ổn định $A(\\omega_d)$ hoàn toàn độc lập với $(x_0, v_0)$.',
            },
            {
              key: 'd',
              statementLatex:
                'Khi $F_0 = 0$, phương trình dao động cưỡng bức suy biến chính xác về phương trình dao động tắt dần tự do.',
              isTrue: true,
              explanationLatex:
                'Đúng. Khi $F_0 = 0$, $A(\\omega_d) = 0$ và nghiệm tổng quát chỉ còn thành phần tắt dần tự do.',
            },
          ],
        },
      ],
      modeCQuestions: [
        {
          id: 'mos_df_sa_1',
          promptLatex:
            'Một con lắc lò xo có $m = 0{,}5\\,\\text{kg}$ và độ cứng $k = 50\\,\\text{N/m}$. Tính giá trị hệ số cản tới hạn $b_{\\text{crit}} = 2\\sqrt{mk}$ theo đơn vị N·s/m.',
          unitVi: 'N·s/m',
          expectedValue: 10,
          tolerance: 0.05,
          explanationLatex:
            'Điều kiện tới hạn $b_{\\text{crit}}^2 = 4mk \\implies b_{\\text{crit}} = 2\\sqrt{0{,}5 \\times 50} = 2 \\times 5 = 10\\,\\text{N}\\cdot\\text{s/m}$.',
        },
        {
          id: 'mos_df_sa_2',
          promptLatex:
            'Một hệ dao động có $m = 1{,}0\\,\\text{kg}, k = 100\\,\\text{N/m}, b = 12\\,\\text{N}\\cdot\\text{s/m}$. Tính tần số góc riêng của dao động tắt dần tự do $\\omega_d^{(\\text{natural})} = \\sqrt{\\omega_0^2 - \\beta^2}$ theo đơn vị rad/s.',
          unitVi: 'rad/s',
          expectedValue: 8,
          tolerance: 0.05,
          explanationLatex:
            'Ta có $\\omega_0 = \\sqrt{\\frac{100}{1}} = 10\\,\\text{rad/s}$ và $\\beta = \\frac{b}{2m} = \\frac{12}{2} = 6\\,\\text{s}^{-1}$. Suy ra $\\omega_d^{(\\text{natural})} = \\sqrt{10^2 - 6^2} = 8\\,\\text{rad/s}$.',
        },
        {
          id: 'mos_df_sa_3',
          promptLatex:
            'Cho hệ $m = 1{,}0\\,\\text{kg}, k = 100\\,\\text{N/m}, b = 5\\,\\text{N}\\cdot\\text{s/m}$ chịu ngoại lực cưỡng bức $F(t) = 10\\cos(10t)\\,\\text{(N)}$. Tính biên độ dao động cưỡng bức ổn định $A$ theo đơn vị xentimét (cm).',
          unitVi: 'cm',
          expectedValue: 20,
          tolerance: 0.2,
          explanationLatex:
            'Tại $\\omega_d = 10\\,\\text{rad/s} = \\omega_0$, $k - m\\omega_d^2 = 100 - 1 \\times 100 = 0$. Do đó $A = \\frac{F_0}{b\\omega_d} = \\frac{10}{5 \\times 10} = 0{,}20\\,\\text{m} = 20\\,\\text{cm}$.',
        },
      ],
    };
  }

  // Default / Module 4: problem_g11_mechanical_resonance
  return {
    moduleId: 'problem_g11_mechanical_resonance',
    modeAQuestions: [
      {
        id: 'mos_res_mc_1',
        promptLatex:
          'Xét hệ dao động cưỡng bức có lực cản nhớt $m\\ddot{x} + b\\dot{x} + kx = F_0\\cos(\\omega t)$ với $\\omega_0 = \\sqrt{\\frac{k}{m}}$ và $\\beta = \\frac{b}{2m} > 0$. Khi $\\omega_0^2 > 2\\beta^2$, biên độ li độ $A(\\omega)$ đạt giá trị cực đại (đỉnh cộng hưởng biên độ li độ) tại tần số góc:',
        options: [
          {
            key: 'A',
            labelLatex: '$\\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - 2\\beta^2} < \\omega_0$',
          },
          {
            key: 'B',
            labelLatex: '$\\omega_{\\text{res}} = \\omega_0$ với mọi giá trị của hệ số cản $b$.',
          },
          {
            key: 'C',
            labelLatex: '$\\omega_{\\text{res}} = \\sqrt{\\omega_0^2 + 2\\beta^2} > \\omega_0$',
          },
          {
            key: 'D',
            labelLatex: '$\\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - \\beta^2}$',
          },
        ],
        correctKey: 'A',
        explanationLatex:
          'Biên độ $A(\\omega) = \\frac{F_0}{m\\sqrt{(\\omega_0^2 - \\omega^2)^2 + 4\\beta^2\\omega^2}}$ đạt cực đại khi mẫu số cực tiểu: $\\frac{d}{d(\\omega^2)}\\left[(\\omega_0^2 - \\omega^2)^2 + 4\\beta^2\\omega^2\\right] = -2(\\omega_0^2 - \\omega^2) + 4\\beta^2 = 0 \\implies \\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - 2\\beta^2}$. Khi ma sát rất nhỏ ($\\beta \\ll \\omega_0$) thì $\\omega_{\\text{res}} \\approx \\omega_0$.',
      },
      {
        id: 'mos_res_mc_2',
        promptLatex:
          'Khi hệ số cản nhớt của môi trường quá lớn sao cho $\\omega_0^2 \\le 2\\beta^2$ (tức $b \\ge \\sqrt{2mk}$), đường cong đáp ứng biên độ $A(\\omega)$ của dao động cưỡng bức có đặc điểm nào sau đây?',
        options: [
          {
            key: 'A',
            labelLatex: 'Vẫn có một đỉnh cộng hưởng nhọn tại $\\omega = \\omega_0$.',
          },
          {
            key: 'B',
            labelLatex: 'Không có đỉnh cộng hưởng tại tần số dương; biên độ $A(\\omega)$ giảm đơn điệu khi $\\omega$ tăng từ $0$ và đạt giá trị lớn nhất tại biên tĩnh $\\omega \\to 0$ với $A(0) = \\frac{F_0}{k}$.',
          },
          {
            key: 'C',
            labelLatex: 'Biên độ $A(\\omega)$ bằng $0$ tại mọi tần số ngoại lực.',
          },
          {
            key: 'D',
            labelLatex: 'Biên độ $A(\\omega)$ tăng đơn điệu đến vô cùng khi $\\omega \\to \\infty$.',
          },
        ],
        correctKey: 'B',
        explanationLatex:
          'Khi $\\omega_0^2 \\le 2\\beta^2$, đạo hàm của $(\\omega_0^2 - \\omega^2)^2 + 4\\beta^2\\omega^2$ theo $\\omega^2$ luôn dương với mọi $\\omega > 0$, nên mẫu số tăng đơn điệu và $A(\\omega)$ giảm đơn điệu từ giá trị tĩnh $A(0) = \\frac{F_0}{k}$.',
      },
      {
        id: 'mos_res_mc_3',
        promptLatex:
          'Khi giảm hệ số cản $b$ của môi trường (nhưng vẫn giữ $b > 0$) và giữ nguyên biên độ ngoại lực $F_0$, đỉnh của đường cong cộng hưởng cơ $A(\\omega)$ sẽ thay đổi như thế nào?',
        options: [
          {
            key: 'A',
            labelLatex: 'Đỉnh cộng hưởng thấp xuống và dịch chuyển về phía tần số thấp hơn.',
          },
          {
            key: 'B',
            labelLatex: 'Đỉnh cộng hưởng cao lên, nhọn hơn và tần số đỉnh $\\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - 2\\beta^2}$ tiệm cận gần hơn tới tần số góc riêng $\\omega_0$.',
          },
          {
            key: 'C',
            labelLatex: 'Đỉnh cộng hưởng không thay đổi độ cao, chỉ dịch sang phải $\\omega_0$.',
          },
          {
            key: 'D',
            labelLatex: 'Đỉnh cộng hưởng biến mất khi ma sát nhỏ.',
          },
        ],
        correctKey: 'B',
        explanationLatex:
          'Khi $b$ giảm ($\\beta \\to 0^+$), biên độ đỉnh $A_{\\max} = \\frac{F_0}{b\\sqrt{\\omega_0^2 - \\beta^2}}$ tăng cao và nhọn hơn, đồng thời $\\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - 2\\beta^2} \\to \\omega_0$.',
      },
    ],
    modeBQuestions: [
      {
        id: 'mos_res_tf_1',
        stemLatex:
          'Một hệ con lắc lò xo có $m = 1{,}0\\,\\text{kg}, k = 100\\,\\text{N/m}$ ($\\omega_0 = 10\\,\\text{rad/s}$) chịu tác dụng của ngoại lực tuần hoàn có biên độ $F_0 = 10\\,\\text{N}$ và hệ số cản $b = 4\\,\\text{N}\\cdot\\text{s/m}$ ($\\beta = \\frac{b}{2m} = 2\\,\\text{s}^{-1}$):',
        statements: [
          {
            key: 'a',
            statementLatex:
              'Vì $\\omega_0^2 = 100 > 2\\beta^2 = 8$, hệ tồn tại đỉnh cộng hưởng biên độ li độ dương tại $\\omega_{\\text{res}} = \\sqrt{100 - 8} = \\sqrt{92} \\approx 9{,}592\\,\\text{rad/s}$.',
            isTrue: true,
            explanationLatex:
              'Đúng. $\\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - 2\\beta^2} = \\sqrt{100 - 2 \\times 2^2} = \\sqrt{92} \\approx 9{,}5917\\,\\text{rad/s} < \\omega_0 = 10\\,\\text{rad/s}$.',
          },
          {
            key: 'b',
            statementLatex:
              'Tại tần số góc bằng tần số riêng $\\omega = \\omega_0 = 10\\,\\text{rad/s}$, biên độ dao động cưỡng bức là $A(\\omega_0) = \\frac{F_0}{b\\omega_0} = 0{,}25\\,\\text{m} = 25\\,\\text{cm}$.',
            isTrue: true,
            explanationLatex:
              'Đúng. $A(10) = \\frac{10}{4 \\times 10} = 0{,}25\\,\\text{m} = 25{,}00\\,\\text{cm}$.',
          },
          {
            key: 'c',
            statementLatex:
              'Biên độ cực đại tại đỉnh cộng hưởng $\\omega_{\\text{res}} = \\sqrt{92}\\,\\text{rad/s}$ nhỏ hơn biên độ tại $\\omega_0 = 10\\,\\text{rad/s}$.',
            isTrue: false,
            explanationLatex:
              'Sai. Biên độ tại $\\omega_{\\text{res}}$ là cực đại toàn cục: $A(\\omega_{\\text{res}}) = \\frac{F_0}{b\\sqrt{\\omega_0^2 - \\beta^2}} = \\frac{10}{4\\sqrt{100 - 4}} = \\frac{10}{4\\sqrt{96}} \\approx 25{,}516\\,\\text{cm} > A(\\omega_0) = 25{,}00\\,\\text{cm}$.',
          },
          {
            key: 'd',
            statementLatex:
              'Trong giới hạn ma sát rất nhỏ ($b \\to 0^+$), tần số cộng hưởng biên độ $\\omega_{\\text{res}}$ hội tụ về đúng tần số góc riêng $\\omega_0 = 10\\,\\text{rad/s}$.',
            isTrue: true,
            explanationLatex:
              'Đúng. Khi $\\beta \\to 0^+$, $\\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - 2\\beta^2} \\to \\omega_0$.',
          },
        ],
      },
      {
        id: 'mos_res_tf_2',
        stemLatex:
          'Xét bản chất vật lý và ứng dụng của hiện tượng cộng hưởng cơ học trong đời sống và kỹ thuật:',
        statements: [
          {
            key: 'a',
            statementLatex:
              'Trong mô hình lý tưởng hoàn toàn không có lực cản ($b = 0$), nếu kích thích ngoại lực đúng tại $\\omega_d = \\omega_0$ thì biên độ dao động tăng tuyến tính không giới hạn theo thời gian ($x_p(t) = \\frac{F_0}{2m\\omega_0}t\\sin(\\omega_0 t)$).',
            isTrue: true,
            explanationLatex:
              'Đúng. Khi $b = 0$ và $\\omega_d = \\omega_0$, công của ngoại lực liên tục bơm năng lượng vào hệ mà không có tiêu hao, dẫn đến nghiệm cộng hưởng suy biến tăng tuyến tính theo $t$.',
          },
          {
            key: 'b',
            statementLatex:
              'Trong thực tế luôn có lực cản môi trường ($b > 0$), cộng hưởng dừng đạt biên độ hữu hạn khi công của ngoại lực trong một chu kỳ cân bằng với năng lượng hao phí do lực cản trong chu kỳ đó.',
            isTrue: true,
            explanationLatex:
              'Đúng. Ở trạng thái dừng, công suất trung bình của ngoại lực bằng công suất tiêu tán do lực cản nhớt.',
          },
          {
            key: 'c',
            statementLatex:
              'Hộp đàn của đàn ghi-ta, đàn vi-ô-lông là ứng dụng có lợi của hiện tượng cộng hưởng cơ để khuếch đại âm thanh.',
            isTrue: true,
            explanationLatex:
              'Đúng. Hộp cộng hưởng giúp tăng biên độ dao động của không khí, làm âm thanh phát ra to và rõ hơn.',
          },
          {
            key: 'd',
            statementLatex:
              'Khi thiết kế cầu, tòa nhà cao tầng hoặc bệ máy quay, kỹ sư luôn cố gắng chọn tần số riêng của công trình trùng khít với tần số rung động thường trực của ngoại lực.',
            isTrue: false,
            explanationLatex:
              'Sai. Cộng hưởng cơ trên cầu, nhà cao tầng và bệ máy có thể gây biên độ rung quá mức làm gãy đổ công trình, nên kỹ sư phải thiết kế tần số riêng lệch xa tần số ngoại lực và bổ sung bộ giảm chấn (tăng $b$).',
          },
        ],
      },
    ],
    modeCQuestions: [
      {
        id: 'mos_res_sa_1',
        promptLatex:
          'Một hệ con lắc lò xo có $m = 1{,}0\\,\\text{kg}, k = 100\\,\\text{N/m}, b = 4\\,\\text{N}\\cdot\\text{s/m}$ ($\\beta = 2\\,\\text{s}^{-1}$). Tính tần số góc cộng hưởng biên độ li độ $\\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - 2\\beta^2}$ theo đơn vị rad/s (làm tròn đến 2 chữ số thập phân).',
        unitVi: 'rad/s',
        expectedValue: 9.59,
        tolerance: 0.03,
        explanationLatex:
          'Ta có $\\omega_0^2 = \\frac{k}{m} = 100\\,\\text{rad}^2/\\text{s}^2$ và $2\\beta^2 = 2 \\times 2^2 = 8\\,\\text{s}^{-2}$. Suy ra $\\omega_{\\text{res}} = \\sqrt{100 - 8} = \\sqrt{92} \\approx 9{,}5917\\,\\text{rad/s}$.',
      },
      {
        id: 'mos_res_sa_2',
        promptLatex:
          'Với hệ ở câu trên ($m = 1{,}0\\,\\text{kg}, k = 100\\,\\text{N/m}, b = 4\\,\\text{N}\\cdot\\text{s/m}$) chịu ngoại lực có biên độ $F_0 = 10\\,\\text{N}$, tính biên độ cực đại $A_{\\max} = A(\\omega_{\\text{res}})$ theo đơn vị xentimét (cm, làm tròn đến 2 chữ số thập phân).',
        unitVi: 'cm',
        expectedValue: 25.52,
        tolerance: 0.08,
        explanationLatex:
          'Biên độ cực đại tại đỉnh cộng hưởng là $A_{\\max} = \\frac{F_0}{b\\sqrt{\\omega_0^2 - \\beta^2}} = \\frac{10}{4\\sqrt{100 - 4}} = \\frac{10}{4\\sqrt{96}} \\approx 0{,}25516\\,\\text{m} = 25{,}52\\,\\text{cm}$.',
      },
      {
        id: 'mos_res_sa_3',
        promptLatex:
          'Một đoàn tàu chạy qua các mối nối đường ray cách đều nhau $L = 12{,}5\\,\\text{m}$. Hệ giảm xóc của toa tàu có chu kỳ dao động riêng $T_0 = 1{,}25\\,\\text{s}$ (bỏ qua độ lệch tần số do ma sát nhỏ). Tàu sẽ bị rung lắc cộng hưởng mạnh nhất khi chạy với tốc độ $v = \\frac{L}{T_0}$ bằng bao nhiêu m/s?',
        unitVi: 'm/s',
        expectedValue: 10,
        tolerance: 0.05,
        explanationLatex:
          'Chu kỳ kích thích xung lực khi bánh tàu qua các mối nối ray là $T_d = \\frac{L}{v}$. Cộng hưởng mạnh nhất xảy ra khi $T_d = T_0 \\implies v = \\frac{L}{T_0} = \\frac{12{,}5}{1{,}25} = 10\\,\\text{m/s}$ ($36\\,\\text{km/h}$).',
      },
    ],
  };
}

// ----------------------------------------------------------------------------
// 8-STEP GUIDED SOLUTIONS FOR ALL 4 MECHANICAL OSCILLATIONS MODULES
// ----------------------------------------------------------------------------

export interface MechanicalOscillationGuidedSolutionContext {
  shmOutput?: ProblemSimpleHarmonicMotionOutput;
  pendulumOutput?: ProblemSimplePendulumOutput;
  dampedForcedOutput?: ProblemDampedForcedOscillationsOutput;
  resonanceOutput?: ProblemMechanicalResonanceOutput;
}

export interface MechanicalOscillationGuidedStep {
  stepNumber: number;
  titleVi: string;
  contentVi: string;
  formulaLatex: string;
}

export function generateMechanicalOscillationGuidedSolution(
  moduleId: MechanicalOscillationModuleId,
  ctx: MechanicalOscillationGuidedSolutionContext = {}
): {
  moduleId: MechanicalOscillationModuleId;
  steps: MechanicalOscillationGuidedStep[];
  commonMistakes: {
    id: string;
    mistakeTitleVi: string;
    whyWrongVi: string;
    correctPrincipleVi: string;
  }[];
} {
  if (moduleId === 'problem_g11_simple_harmonic_motion') {
    const out =
      ctx.shmOutput ??
      solveProblemSimpleHarmonicMotion({
        orientation: 'vertical',
        massKg: 0.4,
        springConstantNPerM: 40,
        inputMode: 'amplitude_phase',
        amplitudeCm: 8,
        initialPhaseDeg: 0,
        evaluatedTimeSec: 0.15,
      });

    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Nhận diện dạng bài toán Dao động điều hòa & Con lắc lò xo',
          contentVi: `Hệ con lắc lò xo đặt ${out.orientation === 'vertical' ? 'thẳng đứng (gốc tọa độ O tại vị trí cân bằng tĩnh Δl_0 = mg/k, trục Ox hướng xuống)' : 'nằm ngang trên mặt phẳng nhẵn (gốc tọa độ O tại vị trí lò xo không biến dạng)'}. Hợp lực kéo về luôn tỉ lệ bậc nhất và trái dấu với li độ x: F_kv = -kx.`,
          formulaLatex: 'm\\ddot{x} + kx = 0 \\iff \\ddot{x} + \\omega^2 x = 0',
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Trích xuất các đại lượng đã biết từ thông số mô phỏng',
          contentVi: `Khối lượng vật nặng m = ${out.massKg.toFixed(2)} kg, độ cứng lò xo k = ${out.springConstantNPerM.toFixed(1)} N/m, gia tốc trọng trường g = ${out.gravityMps2.toFixed(2)} m/s², biên độ A = ${out.amplitudeCm.toFixed(2)} cm, pha ban đầu φ = ${out.initialPhaseDeg.toFixed(1)}°, thời điểm khảo sát t = ${out.evaluatedTimeSec.toFixed(3)} s.`,
          formulaLatex: `m = ${out.massKg.toFixed(2)}\\,\\text{kg},\\quad k = ${out.springConstantNPerM.toFixed(1)}\\,\\text{N/m},\\quad A = ${out.amplitudeCm.toFixed(2)}\\,\\text{cm},\\quad \\varphi = ${out.initialPhaseRad.toFixed(3)}\\,\\text{rad}`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Xác định các đại lượng cần tìm và quy đổi đơn vị chuẩn SI',
          contentVi:
            'Cần xác định: tần số góc ω, chu kỳ T, tần số f; độ giãn tĩnh Δl_0 (với lò xo thẳng đứng); li độ x(t), vận tốc v(t), gia tốc a(t); động năng W_d, thế năng W_t, cơ năng W và quãng đường tổng cộng S(t). Đổi cm sang m trước khi tính lực và năng lượng:',
          formulaLatex: `A = ${out.amplitudeCm.toFixed(2)}\\,\\text{cm} = ${out.amplitudeM.toFixed(4)}\\,\\text{m},\\qquad x_0 = ${out.initialDisplacementCm.toFixed(2)}\\,\\text{cm} = ${out.initialDisplacementM.toFixed(4)}\\,\\text{m}`,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Lựa chọn định luật vật lý và hệ công thức đặc trưng',
          contentVi:
            'Áp dụng định luật II Newton và định luật Hooke cho con lắc lò xo lý tưởng không ma sát:',
          formulaLatex: '\\omega = \\sqrt{\\frac{k}{m}},\\qquad T = 2\\pi\\sqrt{\\frac{m}{k}},\\qquad f = \\frac{1}{2\\pi}\\sqrt{\\frac{k}{m}},\\qquad \\Delta l_0 = \\frac{mg}{k}',
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Giải thích hệ phương trình động học, lực đàn hồi và năng lượng',
          contentVi:
            'Đối với lò xo thẳng đứng, khi đã chọn gốc O tại vị trí cân bằng tĩnh (nơi mg = k·Δl_0), trọng lực đã triệt tiêu với phần lực đàn hồi tĩnh k·Δl_0 nên phương trình dao động đối với li độ x hoàn toàn KHÔNG cộng thêm gia tốc g. Lực kéo về là F_kv = -kx, còn độ biến dạng tổng của lò xo là Δl(t) = Δl_0 + x(t):',
          formulaLatex: 'x(t) = A\\cos(\\omega t + \\varphi),\\quad v(t) = -\\omega A\\sin(\\omega t + \\varphi),\\quad a(t) = -\\omega^2 x(t),\\quad W = W_t + W_d = \\frac{1}{2}kx^2 + \\frac{1}{2}mv^2 = \\frac{1}{2}kA^2',
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Thay số tính toán các đại lượng đặc trưng của hệ',
          contentVi: `Thay m = ${out.massKg.toFixed(2)} kg và k = ${out.springConstantNPerM.toFixed(1)} N/m vào hệ công thức:`,
          formulaLatex: `\\omega = ${out.angularFrequencyRadPerSec.toFixed(3)}\\,\\text{rad/s},\\quad T = ${out.periodSeconds.toFixed(4)}\\,\\text{s},\\quad f = ${out.frequencyHz.toFixed(3)}\\,\\text{Hz},\\quad v_{\\max} = \\omega A = ${out.maxSpeedCmPerS.toFixed(2)}\\,\\text{cm/s},\\quad a_{\\max} = \\omega^2 A = ${out.maxAccelerationMps2.toFixed(2)}\\,\\text{m/s}^2`,
        },
        {
          stepNumber: 7,
          titleVi: `Bước 7 — Tính trạng thái tức thời, năng lượng và quãng đường tại t = ${out.evaluatedTimeSec.toFixed(3)} s`,
          contentVi: `Tại t = ${out.evaluatedTimeSec.toFixed(3)} s (pha Φ(t) = ${out.phaseAtTimeRad.toFixed(3)} rad):`,
          formulaLatex: `x(t) = ${out.displacementCm.toFixed(2)}\\,\\text{cm},\\quad v(t) = ${out.velocityCmPerS.toFixed(2)}\\,\\text{cm/s},\\quad a(t) = ${out.accelerationMps2.toFixed(2)}\\,\\text{m/s}^2,\\quad W_t = ${out.potentialEnergyJ.toFixed(4)}\\,\\text{J},\\quad W_d = ${out.kineticEnergyJ.toFixed(4)}\\,\\text{J},\\quad W = ${out.totalMechanicalEnergyJ.toFixed(4)}\\,\\text{J}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kết luận và phân biệt Biên độ A, Li độ x(t), Quãng đường S(t)',
          contentVi: `Biên độ A = ${out.amplitudeCm.toFixed(2)} cm là khoảng cách cực đại từ VTCB (hằng số dương); li độ tức thời x(t) = ${out.displacementCm.toFixed(2)} cm là tọa độ đại số có dấu tại thời điểm t; còn tổng quãng đường vật đã đi từ t = 0 đến t = ${out.evaluatedTimeSec.toFixed(3)} s là S(t) = ${out.totalDistanceTraveledCm.toFixed(2)} cm (luôn không giảm theo thời gian, mỗi chu kỳ tăng thêm 4A = ${out.distancePerPeriodCm.toFixed(2)} cm).`,
          formulaLatex: `A = ${out.amplitudeCm.toFixed(2)}\\,\\text{cm},\\qquad x(t) = ${out.displacementCm.toFixed(2)}\\,\\text{cm},\\qquad S(t) = \\int_0^t |v(\\tau)|\\,d\\tau = ${out.totalDistanceTraveledCm.toFixed(2)}\\,\\text{cm}`,
        },
      ],
      commonMistakes: [
        {
          id: 'shm_mistake_vertical_g',
          mistakeTitleVi: 'Cộng thêm gia tốc trọng trường g vào phương trình a = -ω²x của con lắc lò xo thẳng đứng',
          whyWrongVi:
            'Khi đã dời gốc tọa độ O về vị trí cân bằng tĩnh (nơi k·Δl_0 = mg), trọng lực mg đã cân bằng hoàn toàn với lực đàn hồi tĩnh k·Δl_0.',
          correctPrincipleVi:
            'Phương trình động lực học theo li độ x tính từ VTCB luôn là m·x\'\' = -kx (a = -ω²x) cho cả lò xo ngang và lò xo thẳng đứng.',
        },
        {
          id: 'shm_mistake_elastic_vs_restoring',
          mistakeTitleVi: 'Đồng nhất lực đàn hồi F_đh với lực kéo về (lực hồi phục) F_kv đối với lò xo thẳng đứng',
          whyWrongVi:
            'Lực kéo về F_kv = -kx triệt tiêu tại vị trí cân bằng (x = 0), trong khi lực đàn hồi F_đh = k|Δl_0 + x| triệt tiêu tại vị trí lò xo không biến dạng (x = -Δl_0).',
          correctPrincipleVi:
            'Với lò xo thẳng đứng: F_đh,max = k(Δl_0 + A); F_đh,min = k(Δl_0 - A) nếu A ≤ Δl_0 và F_đh,min = 0 nếu A > Δl_0.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g11_simple_pendulum') {
    const out =
      ctx.pendulumOutput ??
      solveProblemSimplePendulum({
        lengthMeters: 1.0,
        massKg: 0.2,
        gravityMps2: 9.8,
        initialAngleDeg: 8,
        initialAngularVelocityRadPerS: 0,
        evaluatedTimeSec: 0.5,
      });

    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Nhận diện dạng bài toán Con lắc đơn (Xấp xỉ góc nhỏ & Phi tuyến chính xác)',
          contentVi:
            'Vật nhỏ khối lượng m treo ở đầu sợi dây mảnh không giãn chiều dài l dao động trong mặt phẳng thẳng đứng dưới tác dụng của trọng lực P = mg và lực căng dây τ.',
          formulaLatex: 'ml^2\\ddot{\\theta} = -mgl\\sin\\theta \\iff \\ddot{\\theta} + \\frac{g}{l}\\sin\\theta = 0',
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Trích xuất các đại lượng đã biết',
          contentVi: `Chiều dài dây l = ${out.lengthMeters.toFixed(2)} m, khối lượng quả nặng m = ${out.massKg.toFixed(2)} kg, gia tốc trọng trường g = ${out.gravityMps2.toFixed(2)} m/s², góc lệch ban đầu θ_0 = ${out.initialAngleDeg.toFixed(2)}° (${out.initialAngleRad.toFixed(4)} rad), vận tốc góc đầu ω_init = ${out.initialAngularVelocityRadPerS.toFixed(3)} rad/s.`,
          formulaLatex: `l = ${out.lengthMeters.toFixed(2)}\\,\\text{m},\\quad m = ${out.massKg.toFixed(2)}\\,\\text{kg},\\quad g = ${out.gravityMps2.toFixed(2)}\\,\\text{m/s}^2,\\quad \\theta_0 = ${out.initialAngleDeg.toFixed(2)}^\\circ`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Xác định các đại lượng cần tìm',
          contentVi:
            'Cần tính tần số góc nhỏ ω_0, chu kỳ góc nhỏ T_0, chu kỳ phi tuyến chính xác T_exact, cơ năng W, tốc độ cực đại v_max, lực căng dây τ(θ) và trạng thái góc θ(t) tại thời điểm t.',
          formulaLatex: `\\theta_0\\,(\\text{rad}) = ${out.initialAngleDeg.toFixed(2)}^\\circ \\times \\frac{\\pi}{180^\\circ} = ${out.initialAngleRad.toFixed(4)}\\,\\text{rad}`,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Lựa chọn định luật vật lý và điều kiện xấp xỉ góc nhỏ',
          contentVi: out.smallAngleValidityDisclosureVi,
          formulaLatex: '\\sin\\theta \\approx \\theta \\quad (\\theta \\le 10^\\circ \\approx 0{,}1745\\,\\text{rad}) \\implies \\ddot{\\theta} + \\omega_0^2\\theta = 0,\\quad \\omega_0 = \\sqrt{\\frac{g}{l}}',
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Giải thích công thức chu kỳ, bảo toàn cơ năng và lực căng dây',
          contentVi:
            'Chu kỳ góc nhỏ T_0 = 2π√(l/g) hoàn toàn độc lập với khối lượng m. Với mọi góc lệch (kể cả góc lớn), thế năng trọng trường tính từ vị trí thấp nhất là W_t = mgl(1 - cos θ) và động năng là W_d = ½ml²(θ\')²:',
          formulaLatex: 'T_0 = 2\\pi\\sqrt{\\frac{l}{g}},\\qquad W = mgl(1 - \\cos\\theta) + \\frac{1}{2}ml^2\\dot{\\theta}^{\\,2} = mgl(1 - \\cos\\theta_{\\max}),\\qquad \\tau(\\theta) = mg(3\\cos\\theta - 2\\cos\\theta_{\\max})',
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Thay số tính chu kỳ, tần số và cơ năng với đơn vị SI',
          contentVi: `Thay l = ${out.lengthMeters.toFixed(2)} m, g = ${out.gravityMps2.toFixed(2)} m/s², m = ${out.massKg.toFixed(2)} kg:`,
          formulaLatex: `\\omega_0 = ${out.smallAngleAngularFrequencyRadPerS.toFixed(3)}\\,\\text{rad/s},\\quad T_0 = ${out.smallAnglePeriodSeconds.toFixed(4)}\\,\\text{s},\\quad T_{\\text{exact}} = ${out.exactNonlinearPeriodSeconds.toFixed(4)}\\,\\text{s},\\quad W = ${out.initialMechanicalEnergyExactJ.toFixed(5)}\\,\\text{J}`,
        },
        {
          stepNumber: 7,
          titleVi: `Bước 7 — Tính trạng thái tại t = ${out.evaluatedTimeSec.toFixed(3)} s và kiểm chứng bảo toàn cơ năng`,
          contentVi: `Tại t = ${out.evaluatedTimeSec.toFixed(3)} s: nghiệm RK4 phi tuyến cho θ_exact = ${out.angleExactDeg.toFixed(2)}° (xấp xỉ góc nhỏ cho θ_small = ${out.angleSmallDeg.toFixed(2)}°). Sai số bảo toàn cơ năng tương đối của bộ tích phân RK4 là ${out.maxRelativeEnergyDrift.toExponential(2)} < 10^-6:`,
          formulaLatex: `\\theta_{\\text{exact}}(t) = ${out.angleExactDeg.toFixed(2)}^\\circ,\\quad \\dot{\\theta}_{\\text{exact}}(t) = ${out.angularVelocityExactRadPerS.toFixed(3)}\\,\\text{rad/s},\\quad W_t = ${out.potentialEnergyExactJ.toFixed(5)}\\,\\text{J},\\quad W_d = ${out.kineticEnergyExactJ.toFixed(5)}\\,\\text{J}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kết luận và ý nghĩa vật lý',
          contentVi: `Tốc độ cực đại qua vị trí cân bằng là v_max = ${out.maxLinearSpeedExactMps.toFixed(3)} m/s; lực căng dây đạt cực đại tại VTCB τ_max = ${out.maxStringTensionExactN.toFixed(3)} N và cực tiểu tại vị trí biên τ_min = ${out.minStringTensionExactN.toFixed(3)} N.`,
          formulaLatex: `v_{\\max} = \\sqrt{2gl(1 - \\cos\\theta_{\\max})} = ${out.maxLinearSpeedExactMps.toFixed(3)}\\,\\text{m/s},\\qquad \\tau_{\\max} = ${out.maxStringTensionExactN.toFixed(3)}\\,\\text{N}`,
        },
      ],
      commonMistakes: [
        {
          id: 'pend_mistake_large_angle_period',
          mistakeTitleVi: 'Áp dụng công thức T_0 = 2π√(l/g) như kết quả chính xác tuyệt đối ở góc lệch lớn (θ_0 > 10°)',
          whyWrongVi:
            'Công thức T_0 = 2π√(l/g) chỉ được suy ra khi thay sin θ ≈ θ. Ở góc lớn (ví dụ 60°), sin θ < θ làm chu kỳ thực tế dài hơn T_0 khoảng 7,3%.',
          correctPrincipleVi:
            'Chỉ dùng T_0 = 2π√(l/g) khi biên độ góc nhỏ (θ_0 ≤ 10°); với góc lớn phải dùng tích phân eliptic hoặc tích phân số phương trình phi tuyến θ\'\' + (g/l)sin θ = 0.',
        },
        {
          id: 'pend_mistake_mass_period',
          mistakeTitleVi: 'Cho rằng tăng khối lượng m của quả nặng sẽ làm tăng chu kỳ T của con lắc đơn',
          whyWrongVi:
            'Trong phương trình m·l²·θ\'\' = -m·g·l·sin θ, khối lượng quán tính và khối lượng hấp dẫn m ở hai vế triệt tiêu hoàn toàn.',
          correctPrincipleVi:
            'Chu kỳ con lắc đơn lý tưởng hoàn toàn độc lập với khối lượng m của quả nặng.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g11_damped_forced_oscillations') {
    const out =
      ctx.dampedForcedOutput ??
      solveProblemDampedForcedOscillations({
        excitationMode: 'forced_driven',
        massKg: 1.0,
        springConstantNPerM: 100,
        dampingCoeffNsPerM: 4,
        initialDisplacementCm: 6,
        initialVelocityCmPerS: 0,
        drivingForceAmplitudeN: 10,
        drivingAngularFrequencyRadPerS: 8,
        evaluatedTimeSec: 0.5,
      });

    return {
      moduleId,
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Nhận diện bài toán Dao động tắt dần & Dao động cưỡng bức',
          contentVi:
            'Hệ vật – lò xo chịu tác dụng đồng thời của lực đàn hồi kéo về -kx, lực cản nhớt tỉ lệ với vận tốc -b·x\' và ngoại lực tuần hoàn F(t) = F_0·cos(ω_d·t):',
          formulaLatex: 'm\\ddot{x} + b\\dot{x} + kx = F_0\\cos(\\omega_d t)',
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Trích xuất các đại lượng đã cho',
          contentVi: `Khối lượng m = ${out.massKg.toFixed(2)} kg, độ cứng k = ${out.springConstantNPerM.toFixed(1)} N/m, hệ số cản b = ${out.dampingCoeffNsPerM.toFixed(2)} N·s/m, biên độ ngoại lực F_0 = ${out.drivingForceAmplitudeN.toFixed(2)} N, tần số góc ngoại lực ω_d = ${out.drivingAngularFrequencyRadPerS.toFixed(2)} rad/s, điều kiện đầu x_0 = ${out.initialDisplacementCm.toFixed(2)} cm, v_0 = ${out.initialVelocityCmPerS.toFixed(2)} cm/s.`,
          formulaLatex: `m = ${out.massKg.toFixed(2)}\\,\\text{kg},\\quad k = ${out.springConstantNPerM.toFixed(1)}\\,\\text{N/m},\\quad b = ${out.dampingCoeffNsPerM.toFixed(2)}\\,\\text{N}\\cdot\\text{s/m},\\quad F_0 = ${out.drivingForceAmplitudeN.toFixed(2)}\\,\\text{N},\\quad \\omega_d = ${out.drivingAngularFrequencyRadPerS.toFixed(2)}\\,\\text{rad/s}`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Xác định các đại lượng cần tìm',
          contentVi:
            'Cần phân loại chế độ tắt dần tự do (dưới tới hạn, tới hạn, quá tới hạn), phân biệt 3 tần số góc (ω_0, ω_d^(natural), ω_d) và tính biên độ – độ lệch pha của dao động cưỡng bức ổn định.',
          formulaLatex: '\\omega_0 = \\sqrt{\\frac{k}{m}},\\qquad \\beta = \\frac{b}{2m},\\qquad b_{\\text{crit}} = 2\\sqrt{mk}',
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Phân loại chế độ tắt dần bằng tiêu chuẩn b² so với 4mk',
          contentVi: `Ta có b² = ${(out.dampingCoeffNsPerM * out.dampingCoeffNsPerM).toFixed(2)} và 4mk = ${(4 * out.massKg * out.springConstantNPerM).toFixed(2)} (b_crit = ${out.criticalDampingCoeffNsPerM.toFixed(2)} N·s/m). Kết luận chế độ: ${out.dampingRegimeLabelVi}.`,
          formulaLatex: 'b^2 < 4mk\\ (\\text{dưới tới hạn}),\\qquad b^2 = 4mk\\ (\\text{tới hạn}),\\qquad b^2 > 4mk\\ (\\text{quá tới hạn})',
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Phân biệt 3 tần số góc và cấu trúc nghiệm chuyển tiếp + ổn định',
          contentVi:
            'Nghiệm tổng quát của dao động cưỡng bức là x(t) = x_transient(t) + x_steady(t). Thành phần chuyển tiếp x_transient(t) phụ thuộc điều kiện đầu và tắt dần theo e^(-βt); thành phần ổn định x_steady(t) dao động với đúng tần số góc ngoại lực ω_d:',
          formulaLatex: '\\omega_d^{(\\text{natural})} = \\sqrt{\\omega_0^2 - \\beta^2},\\qquad A(\\omega_d) = \\frac{F_0}{\\sqrt{(k - m\\omega_d^2)^2 + (b\\omega_d)^2}},\\qquad \\tan\\varphi = \\frac{b\\omega_d}{k - m\\omega_d^2}',
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Thay số tính các tần số đặc trưng của hệ',
          contentVi: `Thay thông số vào hệ thức:`,
          formulaLatex: `\\omega_0 = ${out.naturalAngularFrequencyRadPerS.toFixed(3)}\\,\\text{rad/s},\\quad \\beta = ${out.dampingFactorBetaPerS.toFixed(3)}\\,\\text{s}^{-1},\\quad \\omega_d^{(\\text{natural})} = ${out.dampedNaturalAngularFrequencyRadPerS.toFixed(3)}\\,\\text{rad/s},\\quad \\omega_d = ${out.drivingAngularFrequencyRadPerS.toFixed(3)}\\,\\text{rad/s}`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Tính biên độ và độ trễ pha của dao động cưỡng bức ổn định',
          contentVi: `Thay F_0 = ${out.drivingForceAmplitudeN.toFixed(2)} N và ω_d = ${out.drivingAngularFrequencyRadPerS.toFixed(2)} rad/s vào công thức đáp ứng dừng:`,
          formulaLatex: `A(\\omega_d) = ${out.steadyStateAmplitudeCm.toFixed(2)}\\,\\text{cm} = ${out.steadyStateAmplitudeM.toFixed(4)}\\,\\text{m},\\qquad \\varphi = ${out.steadyStatePhaseLagDeg.toFixed(2)}^\\circ = ${out.steadyStatePhaseLagRad.toFixed(3)}\\,\\text{rad}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kết luận và ý nghĩa vật lý',
          contentVi: `Sau khi giai đoạn chuyển tiếp tắt hẳn, hệ dao động điều hòa ổn định theo phương trình x_steady(t) = ${out.steadyStateAmplitudeCm.toFixed(2)}·cos(${out.drivingAngularFrequencyRadPerS.toFixed(2)}t - ${out.steadyStatePhaseLagRad.toFixed(3)}) (cm), hoàn toàn không phụ thuộc vào li độ hay vận tốc ban đầu.`,
          formulaLatex: `x_{\\text{steady}}(t) = ${out.steadyStateAmplitudeCm.toFixed(2)}\\cos\\left(${out.drivingAngularFrequencyRadPerS.toFixed(2)}t - ${out.steadyStatePhaseLagRad.toFixed(3)}\\right)\\,\\text{(cm)}`,
        },
      ],
      commonMistakes: [
        {
          id: 'df_mistake_freq_confusion',
          mistakeTitleVi: 'Nhầm lẫn tần số góc riêng tắt dần ω_d^(natural) = √(ω_0² - β²) với tần số góc ngoại lực ω_d',
          whyWrongVi:
            'ω_d^(natural) là tần số giả tuần hoàn của thành phần tự do tắt dần e^(-βt), còn ở trạng thái ổn định hệ dao động theo tần số ngoại lực ω_d.',
          correctPrincipleVi:
            'Luôn phân biệt rõ: ω_0 = √(k/m) (tự do không cản), ω_d^(natural) = √(ω_0² - β²) (tự do tắt dần dưới tới hạn) và ω_d (ngoại lực cưỡng bức).',
        },
        {
          id: 'df_mistake_peak_at_omega0',
          mistakeTitleVi: 'Giả định biên độ cưỡng bức A(ω_d) luôn đạt cực đại đúng tại ω_d = ω_0 với mọi hệ số cản b',
          whyWrongVi:
            'Mẫu số √((k - mω²)² + (bω)²) chứa số hạng (bω)² tăng theo ω, làm đỉnh cực đại của biên độ li độ bị kéo lệch về phía tần số thấp hơn ω_0.',
          correctPrincipleVi:
            'Đỉnh cộng hưởng biên độ li độ xảy ra tại ω_res = √(ω_0² - 2β²) < ω_0 (khi ω_0² > 2β²).',
        },
      ],
    };
  }

  // Default / Module 4: problem_g11_mechanical_resonance
  const out =
    ctx.resonanceOutput ??
    solveProblemMechanicalResonance({
      massKg: 1.0,
      springConstantNPerM: 100,
      dampingCoeffNsPerM: 4,
      drivingForceAmplitudeN: 10,
      drivingAngularFrequencyRadPerS: Math.sqrt(92),
    });

  return {
    moduleId: 'problem_g11_mechanical_resonance',
    steps: [
      {
        stepNumber: 1,
        titleVi: 'Bước 1 — Nhận diện bài toán Cộng hưởng cơ học trong dao động cưỡng bức có cản',
        contentVi:
          'Khảo sát đường cong đáp ứng biên độ A(ω) của hệ dao động cưỡng bức m·x\'\' + b·x\' + kx = F_0·cos(ωt) khi quét tần số góc ngoại lực ω:',
        formulaLatex: 'A(\\omega) = \\frac{F_0}{\\sqrt{(k - m\\omega^2)^2 + (b\\omega)^2}} = \\frac{F_0 / m}{\\sqrt{(\\omega_0^2 - \\omega^2)^2 + 4\\beta^2\\omega^2}}',
      },
      {
        stepNumber: 2,
        titleVi: 'Bước 2 — Trích xuất các đại lượng đã biết',
        contentVi: `Khối lượng m = ${out.massKg.toFixed(2)} kg, độ cứng k = ${out.springConstantNPerM.toFixed(1)} N/m, hệ số cản b = ${out.dampingCoeffNsPerM.toFixed(2)} N·s/m, biên độ ngoại lực F_0 = ${out.drivingForceAmplitudeN.toFixed(2)} N, tần số góc ngoại lực đang xét ω = ${out.drivingAngularFrequencyRadPerS.toFixed(3)} rad/s.`,
        formulaLatex: `m = ${out.massKg.toFixed(2)}\\,\\text{kg},\\quad k = ${out.springConstantNPerM.toFixed(1)}\\,\\text{N/m},\\quad b = ${out.dampingCoeffNsPerM.toFixed(2)}\\,\\text{N}\\cdot\\text{s/m},\\quad F_0 = ${out.drivingForceAmplitudeN.toFixed(2)}\\,\\text{N}`,
      },
      {
        stepNumber: 3,
        titleVi: 'Bước 3 — Xác định các đại lượng cần tìm',
        contentVi:
          'Cần tìm tần số góc riêng ω_0, hệ số tắt dần β, kiểm tra điều kiện tồn tại đỉnh cộng hưởng dương ω_0² > 2β², tính tần số cộng hưởng biên độ ω_res và biên độ cực đại A_max.',
        formulaLatex: '\\omega_0 = \\sqrt{\\frac{k}{m}},\\qquad \\beta = \\frac{b}{2m}',
      },
      {
        stepNumber: 4,
        titleVi: 'Bước 4 — Thiết lập điều kiện cực trị của hàm đáp ứng biên độ A(ω)',
        contentVi:
          'Lấy đạo hàm biểu thức dưới dấu căn ở mẫu số g(u) = (ω_0² - u)² + 4β²u theo biến u = ω²:',
        formulaLatex: "g'(u) = -2(\\omega_0^2 - u) + 4\\beta^2 = 0 \\iff u = \\omega_{\\text{res}}^2 = \\omega_0^2 - 2\\beta^2",
      },
      {
        stepNumber: 5,
        titleVi: 'Bước 5 — Biện luận điều kiện tồn tại đỉnh cộng hưởng và giới hạn không ma sát',
        contentVi: out.resonanceExplanationVi,
        formulaLatex: '\\omega_{\\text{res}} = \\begin{cases} \\sqrt{\\omega_0^2 - 2\\beta^2} & \\text{khi } \\omega_0^2 > 2\\beta^2 \\ (b < \\sqrt{2mk}) \\\\ 0\\ (\\text{biên tĩnh}) & \\text{khi } \\omega_0^2 \\le 2\\beta^2 \\ (b \\ge \\sqrt{2mk}) \\end{cases}',
      },
      {
        stepNumber: 6,
        titleVi: 'Bước 6 — Thay số tính ω_0, β và tần số đỉnh cộng hưởng ω_res',
        contentVi: `Với m = ${out.massKg.toFixed(2)} kg, k = ${out.springConstantNPerM.toFixed(1)} N/m, b = ${out.dampingCoeffNsPerM.toFixed(2)} N·s/m:`,
        formulaLatex: `\\omega_0 = ${out.naturalAngularFrequencyRadPerS.toFixed(3)}\\,\\text{rad/s},\\quad \\beta = ${out.dampingFactorBetaPerS.toFixed(3)}\\,\\text{s}^{-1},\\quad \\omega_{\\text{res}} = ${out.resonancePeakAngularFrequencyRadPerS.toFixed(3)}\\,\\text{rad/s}\\ (f_{\\text{res}} = ${out.resonancePeakFrequencyHz.toFixed(3)}\\,\\text{Hz})`,
      },
      {
        stepNumber: 7,
        titleVi: 'Bước 7 — So sánh biên độ tại đỉnh cộng hưởng A(ω_res) với biên độ tại tần số riêng A(ω_0)',
        contentVi: `Biên độ tại tần số hiện tại ω = ${out.drivingAngularFrequencyRadPerS.toFixed(3)} rad/s là A(ω) = ${out.currentSteadyAmplitudeCm.toFixed(2)} cm:`,
        formulaLatex: `A_{\\max} = A(\\omega_{\\text{res}}) = ${out.resonancePeakAmplitudeCm.toFixed(2)}\\,\\text{cm} \\ge A(\\omega_0) = \\frac{F_0}{b\\omega_0} = ${out.amplitudeAtNaturalFrequencyCm.toFixed(2)}\\,\\text{cm}`,
      },
      {
        stepNumber: 8,
        titleVi: 'Bước 8 — Kết luận và phân biệt Cộng hưởng biên độ với Sự bằng nhau của hai tần số',
        contentVi: `Khi có lực cản b > 0, việc đặt ω_d = ω_0 làm vận tốc cùng pha với ngoại lực (cộng hưởng vận tốc / công suất) và đạt A(ω_0) = ${out.amplitudeAtNaturalFrequencyCm.toFixed(2)} cm, nhưng đỉnh cực đại của biên độ li độ nằm tại ω_res = √(ω_0² - 2β²) = ${out.resonancePeakAngularFrequencyRadPerS.toFixed(3)} rad/s với A_max = ${out.resonancePeakAmplitudeCm.toFixed(2)} cm. Khi b rất nhỏ (β ≪ ω_0), hai giá trị này tiệm cận trùng nhau.`,
        formulaLatex: `\\Delta\\omega = \\omega_0 - \\omega_{\\text{res}} = ${out.frequencyShiftFromNaturalRadPerS.toFixed(4)}\\,\\text{rad/s}`,
      },
    ],
    commonMistakes: [
      {
        id: 'res_mistake_hardcode_omega0',
        mistakeTitleVi: 'Cố định đỉnh cộng hưởng biên độ li độ tại ω = ω_0 cho mọi giá trị hệ số cản b',
        whyWrongVi:
          'Với lực cản đáng kể (0 < 2β² < ω_0²), đỉnh cực đại của A(ω) dịch về ω_res = √(ω_0² - 2β²) < ω_0; và khi 2β² ≥ ω_0² thì không còn đỉnh cộng hưởng dương.',
        correctPrincipleVi:
          'Luôn kiểm tra điều kiện ω_0² > 2β² và tính ω_res = √(ω_0² - 2β²). Chỉ khi b → 0 thì ω_res → ω_0.',
      },
      {
        id: 'res_mistake_undamped_finite',
        mistakeTitleVi: 'Cho rằng hệ lý tưởng không ma sát (b = 0) khi kích thích tại ω = ω_0 có một biên độ dừng hữu hạn',
        whyWrongVi:
          'Khi b = 0 và ω = ω_0, mẫu số √((k - mω²)² + (bω)²) bằng 0; nghiệm của phương trình vi phân tăng tuyến tính không giới hạn theo thời gian x(t) ∝ t·sin(ω_0 t).',
        correctPrincipleVi:
          'Biên độ cộng hưởng dừng hữu hạn chỉ tồn tại khi có lực cản tiêu tán năng lượng (b > 0).',
      },
    ],
  };
}

// ============================================================================
// THPTQG PROBLEM LAB — MECHANICAL WAVES CLUSTER (4 MODULES)
// 1. problem_g11_mechanical_wave_propagation
// 2. problem_g11_wave_interference
// 3. problem_g11_standing_waves
// 4. problem_g11_sound_waves_acoustic_resonance
// ============================================================================

export type MechanicalWaveModuleId =
  | 'problem_g11_mechanical_wave_propagation'
  | 'problem_g11_wave_interference'
  | 'problem_g11_standing_waves'
  | 'problem_g11_sound_waves_acoustic_resonance';

export type SoundPropagationMedium = AcousticMediumId;

function clampNumber(
  value: number | undefined,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

export interface MechanicalWavePropagationInput {
  amplitudeCm: number;
  frequencyHz: number;
  waveSpeedMps: number;
  initialPhaseDeg: number;
  direction: 'positive_x' | 'negative_x';
  point1XMeters: number;
  point2XMeters: number;
  evaluatedTimeSec: number;
}

export interface MechanicalWaveSpatialSample {
  xMeters: number;
  uCm: number;
  vOscCmPerS: number;
  phaseRad: number;
}

export interface MechanicalWaveTemporalSample {
  tSec: number;
  uSourceCm: number;
  uPoint1Cm: number;
  uPoint2Cm: number;
}

export interface MechanicalWavePropagationOutput {
  amplitudeCm: number;
  amplitudeMeters: number;
  frequencyHz: number;
  periodSec: number;
  angularFrequencyRadPerS: number;
  waveSpeedMps: number;
  waveSpeedCmPerS: number;
  wavelengthMeters: number;
  wavelengthCm: number;
  waveNumberRadPerM: number;
  initialPhaseDeg: number;
  initialPhaseRad: number;
  direction: 'positive_x' | 'negative_x';
  point1XMeters: number;
  point2XMeters: number;
  distanceBetweenPointsMeters: number;
  evaluatedTimeSec: number;
  // Instantaneous states at O(x=0), M1(x1), M2(x2)
  uSourceCm: number;
  uPoint1Cm: number;
  uPoint2Cm: number;
  vOscPoint1CmPerS: number;
  vOscPoint1Mps: number;
  aOscPoint1CmPerS2: number;
  aOscPoint1Mps2: number;
  // Crucial distinction: max particle oscillation velocity vs wave propagation speed
  maxParticleVelocityCmPerS: number;
  maxParticleVelocityMps: number;
  maxParticleAccelerationCmPerS2: number;
  maxParticleAccelerationMps2: number;
  particleToWaveSpeedRatio: number;
  // Phase relation between M1 and M2
  phaseDifferenceRad: number;
  phaseDifferenceDeg: number;
  phaseDifferencePiMultiple: number;
  phaseRelationType: 'in_phase' | 'anti_phase' | 'quadrature' | 'general';
  phaseRelationLabelVi: string;
  nearestInPhaseDistanceMeters: number;
  nearestAntiPhaseDistanceMeters: number;
  waveEquationStringVi: string;
  crestPositionsMeters: number[];
  troughPositionsMeters: number[];
  spatialProfile: MechanicalWaveSpatialSample[];
  temporalSeries: MechanicalWaveTemporalSample[];
}

export function solveProblemMechanicalWavePropagation(
  input: MechanicalWavePropagationInput
): MechanicalWavePropagationOutput {
  const amplitudeCm = clampNumber(input.amplitudeCm, 0.2, 20, 4);
  const amplitudeMeters = amplitudeCm / 100;
  const frequencyHz = clampNumber(input.frequencyHz, 0.2, 50, 2);
  const waveSpeedMps = clampNumber(input.waveSpeedMps, 0.2, 100, 4);
  const waveSpeedCmPerS = waveSpeedMps * 100;
  const initialPhaseDeg = clampNumber(input.initialPhaseDeg, -180, 180, 0);
  const initialPhaseRad = (initialPhaseDeg * Math.PI) / 180;
  const direction: 'positive_x' | 'negative_x' =
    input.direction === 'negative_x' ? 'negative_x' : 'positive_x';
  const point1XMeters = clampNumber(input.point1XMeters, 0, 10, 1.0);
  const point2XMeters = clampNumber(input.point2XMeters, 0, 10, 2.0);
  const evaluatedTimeSec = clampNumber(input.evaluatedTimeSec, 0, 20, 0.25);

  const periodSec = 1 / frequencyHz;
  const angularFrequencyRadPerS = 2 * Math.PI * frequencyHz;
  const wavelengthMeters = waveSpeedMps / frequencyHz;
  const wavelengthCm = wavelengthMeters * 100;
  const waveNumberRadPerM = (2 * Math.PI) / wavelengthMeters;

  const dirSign = direction === 'positive_x' ? -1 : 1;
  const phaseAt = (x: number, t: number) =>
    angularFrequencyRadPerS * t + dirSign * waveNumberRadPerM * x + initialPhaseRad;

  const uAtCm = (x: number, t: number) => amplitudeCm * Math.cos(phaseAt(x, t));
  const vOscAtCmPerS = (x: number, t: number) =>
    -angularFrequencyRadPerS * amplitudeCm * Math.sin(phaseAt(x, t));
  const aOscAtCmPerS2 = (x: number, t: number) =>
    -angularFrequencyRadPerS * angularFrequencyRadPerS * uAtCm(x, t);

  const uSourceCm = uAtCm(0, evaluatedTimeSec);
  const uPoint1Cm = uAtCm(point1XMeters, evaluatedTimeSec);
  const uPoint2Cm = uAtCm(point2XMeters, evaluatedTimeSec);
  const vOscPoint1CmPerS = vOscAtCmPerS(point1XMeters, evaluatedTimeSec);
  const vOscPoint1Mps = vOscPoint1CmPerS / 100;
  const aOscPoint1CmPerS2 = aOscAtCmPerS2(point1XMeters, evaluatedTimeSec);
  const aOscPoint1Mps2 = aOscPoint1CmPerS2 / 100;

  const maxParticleVelocityCmPerS = angularFrequencyRadPerS * amplitudeCm;
  const maxParticleVelocityMps = maxParticleVelocityCmPerS / 100;
  const maxParticleAccelerationCmPerS2 =
    angularFrequencyRadPerS * angularFrequencyRadPerS * amplitudeCm;
  const maxParticleAccelerationMps2 = maxParticleAccelerationCmPerS2 / 100;
  const particleToWaveSpeedRatio = maxParticleVelocityMps / waveSpeedMps;

  const distanceBetweenPointsMeters = Math.abs(point2XMeters - point1XMeters);
  const phaseDifferenceRad = (2 * Math.PI * distanceBetweenPointsMeters) / wavelengthMeters;
  const phaseDifferenceDeg = (phaseDifferenceRad * 180) / Math.PI;
  const phaseDifferencePiMultiple = phaseDifferenceRad / Math.PI;

  // Classify phase relation modulo 2*pi
  const modTwoPiRatio = ((distanceBetweenPointsMeters / wavelengthMeters) % 1 + 1) % 1;
  const tol = 0.02;
  let phaseRelationType: 'in_phase' | 'anti_phase' | 'quadrature' | 'general' = 'general';
  let phaseRelationLabelVi = 'Lệch pha bất kỳ';
  if (Math.abs(modTwoPiRatio) < tol || Math.abs(modTwoPiRatio - 1) < tol) {
    phaseRelationType = 'in_phase';
    phaseRelationLabelVi = 'Cùng pha (Δd = kλ)';
  } else if (Math.abs(modTwoPiRatio - 0.5) < tol) {
    phaseRelationType = 'anti_phase';
    phaseRelationLabelVi = 'Ngược pha (Δd = (k + 0,5)λ)';
  } else if (Math.abs(modTwoPiRatio - 0.25) < tol || Math.abs(modTwoPiRatio - 0.75) < tol) {
    phaseRelationType = 'quadrature';
    phaseRelationLabelVi = 'Vuông pha (Δd = (2k + 1)λ/4)';
  }

  const nearestInPhaseDistanceMeters = wavelengthMeters;
  const nearestAntiPhaseDistanceMeters = wavelengthMeters / 2;

  const maxSpanMeters = Math.max(3 * wavelengthMeters, Math.max(point1XMeters, point2XMeters) + wavelengthMeters, 4);
  const crestPositionsMeters: number[] = [];
  const troughPositionsMeters: number[] = [];

  // At t = evaluatedTimeSec, phaseAt(x, t) = 2*k*pi => dirSign * k_w * x = 2*m*pi - (omega*t + phi0)
  for (let m = -20; m <= 20; m++) {
    const targetCrestPhase = 2 * m * Math.PI;
    const xCrest =
      (targetCrestPhase - (angularFrequencyRadPerS * evaluatedTimeSec + initialPhaseRad)) /
      (dirSign * waveNumberRadPerM);
    if (xCrest >= 0 && xCrest <= maxSpanMeters) {
      crestPositionsMeters.push(Number(xCrest.toFixed(4)));
    }
    const targetTroughPhase = (2 * m + 1) * Math.PI;
    const xTrough =
      (targetTroughPhase - (angularFrequencyRadPerS * evaluatedTimeSec + initialPhaseRad)) /
      (dirSign * waveNumberRadPerM);
    if (xTrough >= 0 && xTrough <= maxSpanMeters) {
      troughPositionsMeters.push(Number(xTrough.toFixed(4)));
    }
  }
  crestPositionsMeters.sort((a, b) => a - b);
  troughPositionsMeters.sort((a, b) => a - b);

  const spatialProfile: MechanicalWaveSpatialSample[] = [];
  const spatialSteps = 80;
  for (let i = 0; i <= spatialSteps; i++) {
    const x = (maxSpanMeters * i) / spatialSteps;
    spatialProfile.push({
      xMeters: Number(x.toFixed(3)),
      uCm: Number(uAtCm(x, evaluatedTimeSec).toFixed(4)),
      vOscCmPerS: Number(vOscAtCmPerS(x, evaluatedTimeSec).toFixed(4)),
      phaseRad: Number(phaseAt(x, evaluatedTimeSec).toFixed(4)),
    });
  }

  const temporalSeries: MechanicalWaveTemporalSample[] = [];
  const totalTimeSpan = 2 * periodSec;
  const timeSteps = 80;
  for (let i = 0; i <= timeSteps; i++) {
    const t = (totalTimeSpan * i) / timeSteps;
    temporalSeries.push({
      tSec: Number(t.toFixed(4)),
      uSourceCm: Number(uAtCm(0, t).toFixed(4)),
      uPoint1Cm: Number(uAtCm(point1XMeters, t).toFixed(4)),
      uPoint2Cm: Number(uAtCm(point2XMeters, t).toFixed(4)),
    });
  }

  const signStr = direction === 'positive_x' ? '-' : '+';
  const phiStr =
    Math.abs(initialPhaseRad) < 1e-6
      ? ''
      : initialPhaseRad > 0
        ? ` + ${initialPhaseRad.toFixed(2)}`
        : ` - ${Math.abs(initialPhaseRad).toFixed(2)}`;
  const waveEquationStringVi = `u(x, t) = ${amplitudeCm.toFixed(2)}\\cos(${angularFrequencyRadPerS.toFixed(2)}t ${signStr} ${waveNumberRadPerM.toFixed(2)}x${phiStr})\\text{ (cm)}`;

  return {
    amplitudeCm,
    amplitudeMeters,
    frequencyHz,
    periodSec,
    angularFrequencyRadPerS,
    waveSpeedMps,
    waveSpeedCmPerS,
    wavelengthMeters,
    wavelengthCm,
    waveNumberRadPerM,
    initialPhaseDeg,
    initialPhaseRad,
    direction,
    point1XMeters,
    point2XMeters,
    distanceBetweenPointsMeters,
    evaluatedTimeSec,
    uSourceCm,
    uPoint1Cm,
    uPoint2Cm,
    vOscPoint1CmPerS,
    vOscPoint1Mps,
    aOscPoint1CmPerS2,
    aOscPoint1Mps2,
    maxParticleVelocityCmPerS,
    maxParticleVelocityMps,
    maxParticleAccelerationCmPerS2,
    maxParticleAccelerationMps2,
    particleToWaveSpeedRatio,
    phaseDifferenceRad,
    phaseDifferenceDeg,
    phaseDifferencePiMultiple,
    phaseRelationType,
    phaseRelationLabelVi,
    nearestInPhaseDistanceMeters,
    nearestAntiPhaseDistanceMeters,
    waveEquationStringVi,
    crestPositionsMeters,
    troughPositionsMeters,
    spatialProfile,
    temporalSeries,
  };
}

// ----------------------------------------------------------------------------
// MODULE 2: MECHANICAL WAVE INTERFERENCE (Reuses calculateWaveInterference)
// ----------------------------------------------------------------------------

export interface ProblemWaveInterferenceInput {
  sourceSeparationCm: number;
  frequencyHz: number;
  waveSpeedCmPerS: number;
  amplitude1Cm: number;
  amplitude2Cm: number;
  initialPhase1Deg: number;
  initialPhase2Deg: number;
  isCoherent: boolean;
  pointXCm: number;
  pointYCm: number;
  evaluatedTimeSec: number;
}

export interface InterferenceLocusOrderPoint {
  orderK: number;
  pathDifferenceCm: number;
  intersectionXCm: number;
  kind: 'constructive' | 'destructive';
}

export interface InterferenceDiagnosticPoint {
  labelVi: string;
  xCm: number;
  yCm: number;
  d1Cm: number;
  d2Cm: number;
  pathDifferenceCm: number;
  deltaOverLambda: number;
  amplitudeCm: number;
  classificationVi: string;
}

export interface InterferenceSegmentProfilePoint {
  xCm: number;
  pathDifferenceCm: number;
  resultantAmplitudeCm: number;
  inPhaseReferenceAmplitudeCm: number;
}

export interface ProblemWaveInterferenceOutput {
  baselineCanonical: WaveInterferenceOutput;
  sourceSeparationCm: number;
  frequencyHz: number;
  periodSec: number;
  angularFrequencyRadPerS: number;
  waveSpeedCmPerS: number;
  wavelengthCm: number;
  amplitude1Cm: number;
  amplitude2Cm: number;
  initialPhase1Deg: number;
  initialPhase2Deg: number;
  initialPhase1Rad: number;
  initialPhase2Rad: number;
  sourcePhaseDiffRad: number;
  sourcePhaseDiffDeg: number;
  sourcePhaseRegime: 'in_phase' | 'anti_phase' | 'quadrature' | 'arbitrary';
  sourcePhaseRegimeLabelVi: string;
  isCoherent: boolean;
  hasStationaryPattern: boolean;
  pointXCm: number;
  pointYCm: number;
  evaluatedTimeSec: number;
  d1Cm: number;
  d2Cm: number;
  signedPathDifferenceCm: number;
  absPathDifferenceCm: number;
  pathDifferenceOverLambda: number;
  totalPhaseDifferenceRad: number;
  totalPhaseDifferencePiMultiple: number;
  resultantAmplitudeCm: number;
  maxPossibleAmplitudeCm: number;
  minPossibleAmplitudeCm: number;
  hasCompleteDestructiveCancellation: boolean;
  instantU1Cm: number;
  instantU2Cm: number;
  instantResultantUCm: number;
  pointInterferenceType: 'constructive' | 'destructive' | 'intermediate' | 'non_stationary';
  pointInterferenceLabelVi: string;
  perpendicularBisectorAmplitudeCm: number;
  perpendicularBisectorTypeVi: string;
  constructiveLociOnSegment: InterferenceLocusOrderPoint[];
  destructiveLociOnSegment: InterferenceLocusOrderPoint[];
  totalConstructiveLinesOnSegment: number;
  totalDestructiveLinesOnSegment: number;
  diagnosticPoints: InterferenceDiagnosticPoint[];
  segmentAmplitudeProfile: InterferenceSegmentProfilePoint[];
}

export function solveProblemWaveInterference(
  input: ProblemWaveInterferenceInput
): ProblemWaveInterferenceOutput {
  const sourceSeparationCm = clampNumber(input.sourceSeparationCm, 1, 100, 16);
  const frequencyHz = clampNumber(input.frequencyHz, 0.5, 100, 10);
  const waveSpeedCmPerS = clampNumber(input.waveSpeedCmPerS, 2, 500, 40);
  const amplitude1Cm = clampNumber(input.amplitude1Cm, 0.1, 20, 2);
  const amplitude2Cm = clampNumber(input.amplitude2Cm, 0.1, 20, 2);
  const initialPhase1Deg = clampNumber(input.initialPhase1Deg, -180, 180, 0);
  const initialPhase2Deg = clampNumber(input.initialPhase2Deg, -180, 180, 0);
  const isCoherent = input.isCoherent !== false;
  const pointXCm = clampNumber(input.pointXCm, -60, 60, 3);
  const pointYCm = clampNumber(input.pointYCm, -60, 60, 8);
  const evaluatedTimeSec = clampNumber(input.evaluatedTimeSec, 0, 20, 0.1);

  // Call existing canonical solver calculateWaveInterference for baseline in-phase equal-amplitude reference
  const baselineCanonical = calculateWaveInterference({
    sourceDistance: sourceSeparationCm,
    frequency: frequencyHz,
    waveSpeed: waveSpeedCmPerS,
    amplitude: amplitude1Cm,
    pointX: pointXCm,
    pointY: pointYCm,
    t: evaluatedTimeSec,
  });

  const wavelengthCm = baselineCanonical.wavelength;
  const periodSec = 1 / frequencyHz;
  const angularFrequencyRadPerS = 2 * Math.PI * frequencyHz;
  const initialPhase1Rad = (initialPhase1Deg * Math.PI) / 180;
  const initialPhase2Rad = (initialPhase2Deg * Math.PI) / 180;
  const sourcePhaseDiffRad = initialPhase2Rad - initialPhase1Rad;
  const sourcePhaseDiffDeg = initialPhase2Deg - initialPhase1Deg;

  // Normalize source phase difference to (-pi, pi]
  const normSourcePhase =
    (((sourcePhaseDiffRad + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  let sourcePhaseRegime: 'in_phase' | 'anti_phase' | 'quadrature' | 'arbitrary' = 'arbitrary';
  let sourcePhaseRegimeLabelVi = `Hai nguồn lệch pha Δφ₀ = ${sourcePhaseDiffDeg.toFixed(0)}°`;
  if (Math.abs(normSourcePhase) < 0.03) {
    sourcePhaseRegime = 'in_phase';
    sourcePhaseRegimeLabelVi = 'Hai nguồn cùng pha (Δφ₀ = 0)';
  } else if (Math.abs(Math.abs(normSourcePhase) - Math.PI) < 0.03) {
    sourcePhaseRegime = 'anti_phase';
    sourcePhaseRegimeLabelVi = 'Hai nguồn ngược pha (Δφ₀ = π)';
  } else if (Math.abs(Math.abs(normSourcePhase) - Math.PI / 2) < 0.03) {
    sourcePhaseRegime = 'quadrature';
    sourcePhaseRegimeLabelVi = 'Hai nguồn vuông pha (Δφ₀ = ±π/2)';
  }

  const d1Cm = baselineCanonical.d1;
  const d2Cm = baselineCanonical.d2;
  // Signed path difference Δd = d2 - d1
  const signedPathDifferenceCm = d2Cm - d1Cm;
  const absPathDifferenceCm = Math.abs(signedPathDifferenceCm);
  const pathDifferenceOverLambda = signedPathDifferenceCm / wavelengthCm;

  // Wave 1 at M: u1 = A1 cos(ωt - 2π d1/λ + φ1)
  // Wave 2 at M: u2 = A2 cos(ωt - 2π d2/λ + φ2)
  // Phase difference φ_1M - φ_2M = 2π(d2 - d1)/λ + (φ1 - φ2), or φ_2M - φ_1M = -2π(d2 - d1)/λ + (φ2 - φ1)
  // Using symmetric convention Δφ = 2π(d2 - d1)/λ + (φ2 - φ1): cos(Δφ) is identical when φ1=φ2 or φ2-φ1=±π;
  // To match standard textbook convention where u1M has phase Φ1 = -2π d1/λ + φ1 and u2M has Φ2 = -2π d2/λ + φ2:
  // Δφ = Φ1 - Φ2 = 2π(d2 - d1)/λ - (φ2 - φ1) = 2π Δd / λ - Δφ0
  const totalPhaseDifferenceRad =
    (2 * Math.PI * signedPathDifferenceCm) / wavelengthCm - sourcePhaseDiffRad;
  const totalPhaseDifferencePiMultiple = totalPhaseDifferenceRad / Math.PI;

  const maxPossibleAmplitudeCm = amplitude1Cm + amplitude2Cm;
  const minPossibleAmplitudeCm = Math.abs(amplitude1Cm - amplitude2Cm);
  const hasCompleteDestructiveCancellation = minPossibleAmplitudeCm < 1e-6;

  const computeAmplitudeForDeltaD = (deltaDCm: number, deltaPhi0Rad: number): number => {
    const deltaPhi = (2 * Math.PI * deltaDCm) / wavelengthCm - deltaPhi0Rad;
    const aSq =
      amplitude1Cm * amplitude1Cm +
      amplitude2Cm * amplitude2Cm +
      2 * amplitude1Cm * amplitude2Cm * Math.cos(deltaPhi);
    return Math.sqrt(Math.max(0, aSq));
  };

  const instantPhase1 =
    angularFrequencyRadPerS * evaluatedTimeSec -
    (2 * Math.PI * d1Cm) / wavelengthCm +
    initialPhase1Rad;
  const instantPhase2 =
    (isCoherent ? angularFrequencyRadPerS : angularFrequencyRadPerS * 1.37) * evaluatedTimeSec -
    (2 * Math.PI * d2Cm) / wavelengthCm +
    initialPhase2Rad;

  const instantU1Cm = amplitude1Cm * Math.cos(instantPhase1);
  const instantU2Cm = amplitude2Cm * Math.cos(instantPhase2);
  const instantResultantUCm = instantU1Cm + instantU2Cm;

  const resultantAmplitudeCm = isCoherent
    ? computeAmplitudeForDeltaD(signedPathDifferenceCm, sourcePhaseDiffRad)
    : Math.abs(instantResultantUCm);

  let pointInterferenceType: 'constructive' | 'destructive' | 'intermediate' | 'non_stationary' =
    'intermediate';
  let pointInterferenceLabelVi = 'Biên độ trung gian';
  if (!isCoherent) {
    pointInterferenceType = 'non_stationary';
    pointInterferenceLabelVi = 'Hai nguồn không kết hợp (không có vân giao thoa dừng)';
  } else {
    const cosVal = Math.cos(totalPhaseDifferenceRad);
    if (cosVal > 0.96) {
      pointInterferenceType = 'constructive';
      pointInterferenceLabelVi = `Cực đại giao thoa (A_max = ${maxPossibleAmplitudeCm.toFixed(2)} cm)`;
    } else if (cosVal < -0.96) {
      pointInterferenceType = 'destructive';
      pointInterferenceLabelVi = hasCompleteDestructiveCancellation
        ? 'Cực tiểu giao thoa triệt tiêu hoàn toàn (A_min = 0 cm)'
        : `Cực tiểu giao thoa không triệt tiêu hoàn toàn (A_min = ${minPossibleAmplitudeCm.toFixed(2)} cm)`;
    }
  }

  // Perpendicular bisector has d1 = d2 => Δd = 0
  const perpendicularBisectorAmplitudeCm = isCoherent
    ? computeAmplitudeForDeltaD(0, sourcePhaseDiffRad)
    : 0;
  let perpendicularBisectorTypeVi = 'Biên độ trung gian trên đường trung trực';
  if (!isCoherent) {
    perpendicularBisectorTypeVi = 'Không tạo vân giao thoa ổn định';
  } else if (Math.cos(-sourcePhaseDiffRad) > 0.96) {
    perpendicularBisectorTypeVi = 'Đường trung trực là vân cực đại giao thoa (Δd = 0)';
  } else if (Math.cos(-sourcePhaseDiffRad) < -0.96) {
    perpendicularBisectorTypeVi = 'Đường trung trực là vân cực tiểu giao thoa (Δd = 0)';
  }

  // Exact constructive and destructive loci on open segment S1S2: -d < Δd < d
  // On segment S1S2 (-d/2 < x < d/2, y = 0): d1 = x + d/2, d2 = d/2 - x => Δd = d2 - d1 = -2x => x = -Δd / 2
  // Constructive: 2π Δd / λ - Δφ0 = 2kπ => Δd = (k + Δφ0 / (2π)) * λ
  // Destructive: 2π Δd / λ - Δφ0 = (2k + 1)π => Δd = (k + 0.5 + Δφ0 / (2π)) * λ
  const constructiveLociOnSegment: InterferenceLocusOrderPoint[] = [];
  const destructiveLociOnSegment: InterferenceLocusOrderPoint[] = [];

  if (isCoherent) {
    const maxKSearch = Math.ceil(sourceSeparationCm / wavelengthCm) + 3;
    const eps = 1e-7;
    const phaseShiftCycles = sourcePhaseDiffRad / (2 * Math.PI);

    for (let k = -maxKSearch; k <= maxKSearch; k++) {
      const deltaDConst = (k + phaseShiftCycles) * wavelengthCm;
      if (deltaDConst > -sourceSeparationCm + eps && deltaDConst < sourceSeparationCm - eps) {
        constructiveLociOnSegment.push({
          orderK: k,
          pathDifferenceCm: Number(deltaDConst.toFixed(4)),
          intersectionXCm: Number((-deltaDConst / 2).toFixed(4)),
          kind: 'constructive',
        });
      }

      const deltaDDest = (k + 0.5 + phaseShiftCycles) * wavelengthCm;
      if (deltaDDest > -sourceSeparationCm + eps && deltaDDest < sourceSeparationCm - eps) {
        destructiveLociOnSegment.push({
          orderK: k,
          pathDifferenceCm: Number(deltaDDest.toFixed(4)),
          intersectionXCm: Number((-deltaDDest / 2).toFixed(4)),
          kind: 'destructive',
        });
      }
    }
  }

  constructiveLociOnSegment.sort((a, b) => a.intersectionXCm - b.intersectionXCm);
  destructiveLociOnSegment.sort((a, b) => a.intersectionXCm - b.intersectionXCm);

  // Diagnostic table of key observation points
  const makeDiagPoint = (labelVi: string, x: number, y: number): InterferenceDiagnosticPoint => {
    const pD1 = Math.hypot(x + sourceSeparationCm / 2, y);
    const pD2 = Math.hypot(x - sourceSeparationCm / 2, y);
    const pDelta = pD2 - pD1;
    const pAmp = isCoherent ? computeAmplitudeForDeltaD(pDelta, sourcePhaseDiffRad) : 0;
    const pPhi = (2 * Math.PI * pDelta) / wavelengthCm - sourcePhaseDiffRad;
    const pCos = Math.cos(pPhi);
    let cls = 'Trung gian';
    if (!isCoherent) {
      cls = 'Không ổn định';
    } else if (pCos > 0.96) {
      cls = 'Cực đại';
    } else if (pCos < -0.96) {
      cls = 'Cực tiểu';
    }
    return {
      labelVi,
      xCm: Number(x.toFixed(2)),
      yCm: Number(y.toFixed(2)),
      d1Cm: Number(pD1.toFixed(2)),
      d2Cm: Number(pD2.toFixed(2)),
      pathDifferenceCm: Number(pDelta.toFixed(2)),
      deltaOverLambda: Number((pDelta / wavelengthCm).toFixed(2)),
      amplitudeCm: Number(pAmp.toFixed(2)),
      classificationVi: cls,
    };
  };

  const diagnosticPoints: InterferenceDiagnosticPoint[] = [
    makeDiagPoint('Điểm khảo sát M hiện tại', pointXCm, pointYCm),
    makeDiagPoint('Trung điểm O trên S₁S₂', 0, 0),
    makeDiagPoint('Điểm trên trung trực (y = 8 cm)', 0, 8),
    makeDiagPoint('Điểm cách O một đoạn λ/4 trên S₁S₂', wavelengthCm / 4, 0),
    makeDiagPoint('Điểm cách O một đoạn λ/2 trên S₁S₂', wavelengthCm / 2, 0),
  ];

  const segmentAmplitudeProfile: InterferenceSegmentProfilePoint[] = [];
  const profileSteps = 80;
  const halfD = sourceSeparationCm / 2;
  for (let i = 0; i <= profileSteps; i++) {
    const x = -halfD + (sourceSeparationCm * i) / profileSteps;
    const deltaD = -2 * x;
    segmentAmplitudeProfile.push({
      xCm: Number(x.toFixed(3)),
      pathDifferenceCm: Number(deltaD.toFixed(3)),
      resultantAmplitudeCm: Number(
        (isCoherent ? computeAmplitudeForDeltaD(deltaD, sourcePhaseDiffRad) : 0).toFixed(4)
      ),
      inPhaseReferenceAmplitudeCm: Number(computeAmplitudeForDeltaD(deltaD, 0).toFixed(4)),
    });
  }

  return {
    baselineCanonical,
    sourceSeparationCm,
    frequencyHz,
    periodSec,
    angularFrequencyRadPerS,
    waveSpeedCmPerS,
    wavelengthCm,
    amplitude1Cm,
    amplitude2Cm,
    initialPhase1Deg,
    initialPhase2Deg,
    initialPhase1Rad,
    initialPhase2Rad,
    sourcePhaseDiffRad,
    sourcePhaseDiffDeg,
    sourcePhaseRegime,
    sourcePhaseRegimeLabelVi,
    isCoherent,
    hasStationaryPattern: isCoherent,
    pointXCm,
    pointYCm,
    evaluatedTimeSec,
    d1Cm,
    d2Cm,
    signedPathDifferenceCm,
    absPathDifferenceCm,
    pathDifferenceOverLambda,
    totalPhaseDifferenceRad,
    totalPhaseDifferencePiMultiple,
    resultantAmplitudeCm,
    maxPossibleAmplitudeCm,
    minPossibleAmplitudeCm,
    hasCompleteDestructiveCancellation,
    instantU1Cm,
    instantU2Cm,
    instantResultantUCm,
    pointInterferenceType,
    pointInterferenceLabelVi,
    perpendicularBisectorAmplitudeCm,
    perpendicularBisectorTypeVi,
    constructiveLociOnSegment,
    destructiveLociOnSegment,
    totalConstructiveLinesOnSegment: constructiveLociOnSegment.length,
    totalDestructiveLinesOnSegment: destructiveLociOnSegment.length,
    diagnosticPoints,
    segmentAmplitudeProfile,
  };
}

// ----------------------------------------------------------------------------
// MODULE 3: STANDING WAVES ON STRINGS AND IN AIR COLUMNS
// (Reuses calculateStandingWave and calculateSoundWaveAndResonance)
// ----------------------------------------------------------------------------

export type StandingWaveBoundaryMode =
  | 'string_both_fixed'
  | 'pipe_open_open'
  | 'pipe_open_closed';

export interface ProblemStandingWaveInput {
  lengthMeters: number;
  boundaryMode: StandingWaveBoundaryMode;
  modeIndexN: number;
  incidentAmplitudeCm: number;
  useStringTensionModel: boolean;
  tensionNewton: number;
  linearMassDensityKgPerM: number;
  directWaveSpeedMps: number;
  drivingFrequencyHz?: number;
  evaluatedTimeSec: number;
}

export interface StandingWaveSpatialProfilePoint {
  xMeters: number;
  envelopePositiveCm: number;
  envelopeNegativeCm: number;
  instantDisplacementCm: number;
  loopIndex: number;
}

export interface StandingWaveResonanceSpectrumPoint {
  frequencyHz: number;
  responseAmplitudeCm: number;
  isHarmonicPeak: boolean;
  harmonicLabel: string;
}

export interface ProblemStandingWaveOutput {
  canonicalStringBaseline: StandingWaveOutput;
  canonicalBoundaryBaseline: SoundWaveResonanceOutput;
  lengthMeters: number;
  boundaryMode: StandingWaveBoundaryMode;
  boundaryModeLabelVi: string;
  modeIndexN: number;
  harmonicNumberM: number;
  overtoneRank: number;
  harmonicDescriptionVi: string;
  incidentAmplitudeCm: number;
  antinodeMaxAmplitudeCm: number;
  useStringTensionModel: boolean;
  tensionNewton: number;
  linearMassDensityKgPerM: number;
  waveSpeedMps: number;
  wavelengthMeters: number;
  fundamentalFrequencyHz: number;
  resonantFrequencyHz: number;
  periodSec: number;
  angularFrequencyRadPerS: number;
  waveNumberRadPerM: number;
  nodesCount: number;
  antinodesCount: number;
  loopsCount: number;
  nodePositionsMeters: number[];
  antinodePositionsMeters: number[];
  nodeToNodeDistanceMeters: number;
  antinodeToAntinodeDistanceMeters: number;
  nodeToAntinodeDistanceMeters: number;
  allowedHarmonicsListHz: { modeN: number; harmonicM: number; frequencyHz: number; wavelengthMeters: number }[];
  standingWaveEquationVi: string;
  spatialProfile: StandingWaveSpatialProfilePoint[];
  resonanceSpectrum: StandingWaveResonanceSpectrumPoint[];
}

export function solveProblemStandingWaves(
  input: ProblemStandingWaveInput
): ProblemStandingWaveOutput {
  const lengthMeters = clampNumber(input.lengthMeters, 0.2, 10, 1.2);
  const boundaryMode: StandingWaveBoundaryMode =
    input.boundaryMode === 'pipe_open_open' || input.boundaryMode === 'pipe_open_closed'
      ? input.boundaryMode
      : 'string_both_fixed';
  const modeIndexN = Math.round(clampNumber(input.modeIndexN, 1, 10, 3));
  const incidentAmplitudeCm = clampNumber(input.incidentAmplitudeCm, 0.2, 10, 2);
  const antinodeMaxAmplitudeCm = 2 * incidentAmplitudeCm;
  const useStringTensionModel = Boolean(input.useStringTensionModel);
  const tensionNewton = clampNumber(input.tensionNewton, 1, 500, 36);
  const linearMassDensityKgPerM = clampNumber(input.linearMassDensityKgPerM, 0.0005, 0.5, 0.01);
  const directWaveSpeedMps = clampNumber(input.directWaveSpeedMps, 5, 1000, 60);
  const evaluatedTimeSec = clampNumber(input.evaluatedTimeSec, 0, 20, 0.0);

  // Reuse canonical calculateStandingWave for string tension model
  const canonicalStringBaseline = calculateStandingWave({
    length: lengthMeters,
    tension: tensionNewton,
    linearMassDensity: linearMassDensityKgPerM,
    harmonic: modeIndexN,
  });

  const waveSpeedMps = useStringTensionModel
    ? canonicalStringBaseline.waveSpeed
    : directWaveSpeedMps;

  // Reuse canonical calculateSoundWaveAndResonance for exact boundary node/antinode geometry across all 3 boundary modes
  const canonicalBoundaryBaseline = calculateSoundWaveAndResonance({
    medium: 'air',
    customWaveSpeedMps: waveSpeedMps,
    frequencyHz: Math.max(1, waveSpeedMps / (2 * lengthMeters)),
    boundaryCondition: boundaryMode,
    resonatorLengthMeters: lengthMeters,
    modeIndexN,
  });

  const wavelengthMeters = canonicalBoundaryBaseline.resonantWavelengthMeters;
  const fundamentalFrequencyHz = canonicalBoundaryBaseline.fundamentalFrequencyHz;
  const resonantFrequencyHz = canonicalBoundaryBaseline.resonantFrequencyHz;
  const harmonicNumberM = canonicalBoundaryBaseline.harmonicMultipleM;
  const overtoneRank = modeIndexN - 1;

  const periodSec = 1 / resonantFrequencyHz;
  const angularFrequencyRadPerS = 2 * Math.PI * resonantFrequencyHz;
  const waveNumberRadPerM = (2 * Math.PI) / wavelengthMeters;

  const nodePositionsMeters = canonicalBoundaryBaseline.nodePositionsMeters;
  const antinodePositionsMeters = canonicalBoundaryBaseline.antinodePositionsMeters;
  const nodesCount = nodePositionsMeters.length;
  const antinodesCount = antinodePositionsMeters.length;
  const loopsCount =
    boundaryMode === 'string_both_fixed'
      ? modeIndexN
      : boundaryMode === 'pipe_open_open'
        ? modeIndexN
        : modeIndexN;

  const nodeToNodeDistanceMeters = wavelengthMeters / 2;
  const antinodeToAntinodeDistanceMeters = wavelengthMeters / 2;
  const nodeToAntinodeDistanceMeters = wavelengthMeters / 4;

  let boundaryModeLabelVi = 'Dây hai đầu cố định (Nút – Nút)';
  let harmonicDescriptionVi = `Họa âm bậc ${harmonicNumberM} (${modeIndexN} bó sóng, ${nodesCount} nút, ${antinodesCount} bụng)`;
  let standingWaveEquationVi = `u(x, t) = 2A\\sin\\left(\\frac{2\\pi x}{\\lambda}\\right)\\cos(\\omega t) = ${antinodeMaxAmplitudeCm.toFixed(1)}\\sin(${waveNumberRadPerM.toFixed(2)}x)\\cos(${angularFrequencyRadPerS.toFixed(1)}t)\\text{ (cm)}`;

  if (boundaryMode === 'pipe_open_open') {
    boundaryModeLabelVi = 'Ống khí hai đầu hở / Dây hai đầu tự do (Bụng – Bụng)';
    harmonicDescriptionVi = `Họa âm bậc ${harmonicNumberM} (${antinodesCount} bụng, ${nodesCount} nút)`;
    standingWaveEquationVi = `u(x, t) = 2A\\cos\\left(\\frac{2\\pi x}{\\lambda}\\right)\\cos(\\omega t) = ${antinodeMaxAmplitudeCm.toFixed(1)}\\cos(${waveNumberRadPerM.toFixed(2)}x)\\cos(${angularFrequencyRadPerS.toFixed(1)}t)\\text{ (cm)}`;
  } else if (boundaryMode === 'pipe_open_closed') {
    boundaryModeLabelVi = 'Ống khí một đầu kín – một đầu hở / Dây một cố định – một tự do (Nút – Bụng)';
    harmonicDescriptionVi = `Họa âm lẻ bậc ${harmonicNumberM} = 2n - 1 (n = ${modeIndexN}; ${nodesCount} nút, ${antinodesCount} bụng)`;
    standingWaveEquationVi = `u(x, t) = 2A\\sin\\left(\\frac{2\\pi x}{\\lambda}\\right)\\cos(\\omega t) = ${antinodeMaxAmplitudeCm.toFixed(1)}\\sin(${waveNumberRadPerM.toFixed(2)}x)\\cos(${angularFrequencyRadPerS.toFixed(1)}t)\\text{ (cm)}`;
  }

  const allowedHarmonicsListHz: {
    modeN: number;
    harmonicM: number;
    frequencyHz: number;
    wavelengthMeters: number;
  }[] = [];
  for (let n = 1; n <= 6; n++) {
    const m = boundaryMode === 'pipe_open_closed' ? 2 * n - 1 : n;
    const lam =
      boundaryMode === 'pipe_open_closed'
        ? (4 * lengthMeters) / (2 * n - 1)
        : (2 * lengthMeters) / n;
    const freq = m * fundamentalFrequencyHz;
    allowedHarmonicsListHz.push({
      modeN: n,
      harmonicM: m,
      frequencyHz: Number(freq.toFixed(3)),
      wavelengthMeters: Number(lam.toFixed(4)),
    });
  }

  const spatialProfile: StandingWaveSpatialProfilePoint[] = [];
  const spatialSteps = 96;
  const timeFactor = Math.cos(angularFrequencyRadPerS * evaluatedTimeSec);
  for (let i = 0; i <= spatialSteps; i++) {
    const x = (lengthMeters * i) / spatialSteps;
    const spatialTrig =
      boundaryMode === 'pipe_open_open'
        ? Math.cos(waveNumberRadPerM * x)
        : Math.sin(waveNumberRadPerM * x);
    const envAbs = antinodeMaxAmplitudeCm * Math.abs(spatialTrig);
    const inst = antinodeMaxAmplitudeCm * spatialTrig * timeFactor;
    const loopIdx = Math.floor((x + 1e-9) / (wavelengthMeters / 2)) + 1;
    spatialProfile.push({
      xMeters: Number(x.toFixed(4)),
      envelopePositiveCm: Number(envAbs.toFixed(4)),
      envelopeNegativeCm: Number((-envAbs).toFixed(4)),
      instantDisplacementCm: Number(inst.toFixed(4)),
      loopIndex: loopIdx,
    });
  }

  // Frequency response spectrum showing resonance peaks at allowed harmonic frequencies
  const resonanceSpectrum: StandingWaveResonanceSpectrumPoint[] = [];
  const maxFreqPlot = allowedHarmonicsListHz[4].frequencyHz * 1.15;
  const gammaWidth = Math.max(0.06 * fundamentalFrequencyHz, 0.5);
  const specSteps = 100;
  for (let i = 1; i <= specSteps; i++) {
    const f = (maxFreqPlot * i) / specSteps;
    let resp = 0.05 * antinodeMaxAmplitudeCm;
    let isPeak = false;
    let label = '';
    for (const h of allowedHarmonicsListHz.slice(0, 5)) {
      const lorentz =
        (antinodeMaxAmplitudeCm * gammaWidth * gammaWidth) /
        ((f - h.frequencyHz) * (f - h.frequencyHz) + gammaWidth * gammaWidth);
      if (lorentz > resp) {
        resp = lorentz;
      }
      if (Math.abs(f - h.frequencyHz) <= maxFreqPlot / (2 * specSteps)) {
        isPeak = true;
        label = `f_${h.harmonicM}`;
      }
    }
    resonanceSpectrum.push({
      frequencyHz: Number(f.toFixed(2)),
      responseAmplitudeCm: Number(resp.toFixed(3)),
      isHarmonicPeak: isPeak,
      harmonicLabel: label,
    });
  }

  return {
    canonicalStringBaseline,
    canonicalBoundaryBaseline,
    lengthMeters,
    boundaryMode,
    boundaryModeLabelVi,
    modeIndexN,
    harmonicNumberM,
    overtoneRank,
    harmonicDescriptionVi,
    incidentAmplitudeCm,
    antinodeMaxAmplitudeCm,
    useStringTensionModel,
    tensionNewton,
    linearMassDensityKgPerM,
    waveSpeedMps,
    wavelengthMeters,
    fundamentalFrequencyHz,
    resonantFrequencyHz,
    periodSec,
    angularFrequencyRadPerS,
    waveNumberRadPerM,
    nodesCount,
    antinodesCount,
    loopsCount,
    nodePositionsMeters,
    antinodePositionsMeters,
    nodeToNodeDistanceMeters,
    antinodeToAntinodeDistanceMeters,
    nodeToAntinodeDistanceMeters,
    allowedHarmonicsListHz,
    standingWaveEquationVi,
    spatialProfile,
    resonanceSpectrum,
  };
}

// ----------------------------------------------------------------------------
// MODULE 4: SOUND WAVES, SOUND INTENSITY, AND ACOUSTIC RESONANCE
// (Reuses calculateSoundWaveAndResonance)
// ----------------------------------------------------------------------------

export type AcousticFrequencyBand = 'infrasound' | 'audible' | 'ultrasound';

export interface ProblemSoundWaveInput {
  medium: SoundPropagationMedium;
  airTemperatureCelsius: number;
  frequencyHz: number;
  sourcePowerWatts: number;
  distance1Meters: number;
  distance2Meters: number;
  tubeBoundaryCondition: 'pipe_open_closed' | 'pipe_open_open';
  tubeLengthMeters: number;
  modeIndexN: number;
}

export interface SoundDistanceDecaySample {
  distanceMeters: number;
  intensityWm2: number;
  levelDb: number;
}

export interface ProblemSoundWaveOutput {
  canonicalSoundOutput: SoundWaveResonanceOutput;
  medium: SoundPropagationMedium;
  mediumLabelVi: string;
  airTemperatureCelsius: number;
  canPropagate: boolean;
  waveSpeedMps: number;
  frequencyHz: number;
  periodSec: number;
  wavelengthMeters: number;
  frequencyBand: AcousticFrequencyBand;
  frequencyBandLabelVi: string;
  sourcePowerWatts: number;
  referenceIntensityI0Wm2: number;
  distance1Meters: number;
  distance2Meters: number;
  intensity1Wm2: number;
  intensity2Wm2: number;
  level1Db: number;
  level2Db: number;
  levelDifferenceDb: number;
  intensityRatioI1OverI2: number;
  tubeBoundaryCondition: 'pipe_open_closed' | 'pipe_open_open';
  tubeBoundaryLabelVi: string;
  tubeLengthMeters: number;
  modeIndexN: number;
  harmonicMultipleM: number;
  fundamentalFrequencyHz: number;
  resonantFrequencyHz: number;
  resonantWavelengthMeters: number;
  firstFiveHarmonicsHz: number[];
  nodePositionsMeters: number[];
  antinodePositionsMeters: number[];
  distanceDecayCurve: SoundDistanceDecaySample[];
}

export function solveProblemSoundWavesResonance(
  input: ProblemSoundWaveInput
): ProblemSoundWaveOutput {
  const medium: SoundPropagationMedium = input.medium ?? 'air';
  const airTemperatureCelsius = clampNumber(input.airTemperatureCelsius, -20, 60, 20);
  const frequencyHz = clampNumber(input.frequencyHz, 5, 50000, 680);
  const sourcePowerWatts = clampNumber(input.sourcePowerWatts, 1e-8, 1000, 0.1256637);
  const distance1Meters = clampNumber(input.distance1Meters, 0.5, 500, 10);
  const distance2Meters = clampNumber(input.distance2Meters, 0.5, 500, 100);
  const tubeBoundaryCondition: 'pipe_open_closed' | 'pipe_open_open' =
    input.tubeBoundaryCondition === 'pipe_open_open' ? 'pipe_open_open' : 'pipe_open_closed';
  const tubeLengthMeters = clampNumber(input.tubeLengthMeters, 0.1, 5, 0.75);
  const modeIndexN = Math.round(clampNumber(input.modeIndexN, 1, 8, 1));

  const referenceIntensityI0Wm2 = 1e-12;
  const rawIntensity1 =
    medium === 'vacuum' ? 0 : sourcePowerWatts / (4 * Math.PI * distance1Meters * distance1Meters);
  const rawIntensity2 =
    medium === 'vacuum' ? 0 : sourcePowerWatts / (4 * Math.PI * distance2Meters * distance2Meters);

  // Reuse canonical calculateSoundWaveAndResonance
  const canonicalSoundOutput = calculateSoundWaveAndResonance({
    medium,
    airTemperatureC: airTemperatureCelsius,
    frequencyHz,
    boundaryCondition: tubeBoundaryCondition,
    resonatorLengthMeters: tubeLengthMeters,
    modeIndexN,
    soundIntensityWm2: Math.max(rawIntensity1, referenceIntensityI0Wm2),
  });

  const canPropagate = canonicalSoundOutput.canPropagate;
  const waveSpeedMps = canonicalSoundOutput.waveSpeedMps;
  const periodSec = canonicalSoundOutput.periodSeconds;
  const wavelengthMeters = canonicalSoundOutput.wavelengthMeters;

  let frequencyBand: AcousticFrequencyBand = 'audible';
  let frequencyBandLabelVi = 'Âm nghe được (20 Hz ≤ f ≤ 20 000 Hz)';
  if (frequencyHz < 20) {
    frequencyBand = 'infrasound';
    frequencyBandLabelVi = 'Hạ âm (f < 20 Hz — tai người không nghe được)';
  } else if (frequencyHz > 20000) {
    frequencyBand = 'ultrasound';
    frequencyBandLabelVi = 'Siêu âm (f > 20 000 Hz — tai người không nghe được)';
  }

  let mediumLabelVi = 'Không khí';
  if (medium === 'water') mediumLabelVi = 'Nước (1480 m/s)';
  else if (medium === 'steel') mediumLabelVi = 'Thép (5960 m/s)';
  else if (medium === 'vacuum') mediumLabelVi = 'Chân không (Sóng âm KHÔNG truyền được)';
  else mediumLabelVi = `Không khí ở ${airTemperatureCelsius.toFixed(0)}°C (${waveSpeedMps.toFixed(1)} m/s)`;

  const intensity1Wm2 = canPropagate ? rawIntensity1 : 0;
  const intensity2Wm2 = canPropagate ? rawIntensity2 : 0;
  const level1Db =
    canPropagate && intensity1Wm2 > 0
      ? 10 * Math.log10(intensity1Wm2 / referenceIntensityI0Wm2)
      : 0;
  const level2Db =
    canPropagate && intensity2Wm2 > 0
      ? 10 * Math.log10(intensity2Wm2 / referenceIntensityI0Wm2)
      : 0;
  const levelDifferenceDb = canPropagate ? level2Db - level1Db : 0;
  const intensityRatioI1OverI2 =
    canPropagate && intensity2Wm2 > 0 ? intensity1Wm2 / intensity2Wm2 : 0;

  const tubeBoundaryLabelVi =
    tubeBoundaryCondition === 'pipe_open_closed'
      ? 'Ống khí một đầu kín – một đầu hở (L = (2n - 1)λ/4)'
      : 'Ống khí hai đầu hở (L = nλ/2)';

  const maxR = Math.max(distance1Meters, distance2Meters, 50);
  const minR = Math.min(distance1Meters, distance2Meters, 1);
  const distanceDecayCurve: SoundDistanceDecaySample[] = [];
  const curveSteps = 50;
  for (let i = 0; i <= curveSteps; i++) {
    const r = minR + ((maxR - minR) * i) / curveSteps;
    const inten = canPropagate ? sourcePowerWatts / (4 * Math.PI * r * r) : 0;
    const lvl =
      canPropagate && inten > 0 ? 10 * Math.log10(inten / referenceIntensityI0Wm2) : 0;
    distanceDecayCurve.push({
      distanceMeters: Number(r.toFixed(2)),
      intensityWm2: inten,
      levelDb: Number(lvl.toFixed(2)),
    });
  }

  return {
    canonicalSoundOutput,
    medium,
    mediumLabelVi,
    airTemperatureCelsius,
    canPropagate,
    waveSpeedMps,
    frequencyHz,
    periodSec,
    wavelengthMeters,
    frequencyBand,
    frequencyBandLabelVi,
    sourcePowerWatts,
    referenceIntensityI0Wm2,
    distance1Meters,
    distance2Meters,
    intensity1Wm2,
    intensity2Wm2,
    level1Db,
    level2Db,
    levelDifferenceDb,
    intensityRatioI1OverI2,
    tubeBoundaryCondition,
    tubeBoundaryLabelVi,
    tubeLengthMeters,
    modeIndexN,
    harmonicMultipleM: canonicalSoundOutput.harmonicMultipleM,
    fundamentalFrequencyHz: canonicalSoundOutput.fundamentalFrequencyHz,
    resonantFrequencyHz: canonicalSoundOutput.resonantFrequencyHz,
    resonantWavelengthMeters: canonicalSoundOutput.resonantWavelengthMeters,
    firstFiveHarmonicsHz: canonicalSoundOutput.firstFiveResonantFrequenciesHz.map(
      (item) => item.freqHz
    ),
    nodePositionsMeters: canonicalSoundOutput.nodePositionsMeters,
    antinodePositionsMeters: canonicalSoundOutput.antinodePositionsMeters,
    distanceDecayCurve,
  };
}

// ============================================================================
// PRACTICE QUESTIONS (32 QUESTIONS = 8 PER MODULE) & GUIDED SOLUTIONS (8 STEPS)
// ============================================================================

export interface MechanicalWaveMCQuestion {
  id: string;
  moduleId: MechanicalWaveModuleId;
  mode: 'A';
  questionVi: string;
  optionsVi: [string, string, string, string];
  correctIndex: number;
  explanationVi: string;
}

export interface MechanicalWaveTFStatement {
  id: 'a' | 'b' | 'c' | 'd';
  textVi: string;
  isTrue: boolean;
  explanationVi: string;
}

export interface MechanicalWaveTFQuestion {
  id: string;
  moduleId: MechanicalWaveModuleId;
  mode: 'B';
  stemVi: string;
  statements: [
    MechanicalWaveTFStatement,
    MechanicalWaveTFStatement,
    MechanicalWaveTFStatement,
    MechanicalWaveTFStatement,
  ];
}

export interface MechanicalWaveSAQuestion {
  id: string;
  moduleId: MechanicalWaveModuleId;
  mode: 'C';
  questionVi: string;
  unitLabel: string;
  expectedValue: number;
  relativeTolerance: number;
  absoluteTolerance: number;
  explanationVi: string;
}

export interface MechanicalWavePracticeQuestionSet {
  moduleId: MechanicalWaveModuleId;
  modeA: [MechanicalWaveMCQuestion, MechanicalWaveMCQuestion, MechanicalWaveMCQuestion];
  modeB: [MechanicalWaveTFQuestion, MechanicalWaveTFQuestion];
  modeC: [MechanicalWaveSAQuestion, MechanicalWaveSAQuestion, MechanicalWaveSAQuestion];
}

export function validateMechanicalWaveShortAnswer(
  rawInput: string,
  expectedValue: number,
  relativeTolerance = 0.02,
  absoluteTolerance = 0.05
): { isValidNumber: boolean; parsedValue: number; isCorrect: boolean } {
  const normalized = rawInput.trim().replace(/,/g, '.');
  if (!normalized) {
    return { isValidNumber: false, parsedValue: Number.NaN, isCorrect: false };
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { isValidNumber: false, parsedValue: Number.NaN, isCorrect: false };
  }
  const absDiff = Math.abs(parsed - expectedValue);
  const allowedTol = Math.max(Math.abs(expectedValue) * relativeTolerance, absoluteTolerance);
  return {
    isValidNumber: true,
    parsedValue: parsed,
    isCorrect: absDiff <= allowedTol,
  };
}

export function generateMechanicalWavePracticeQuestions(
  moduleId: MechanicalWaveModuleId
): MechanicalWavePracticeQuestionSet {
  if (moduleId === 'problem_g11_mechanical_wave_propagation') {
    return {
      moduleId,
      modeA: [
        {
          id: 'mw_prop_mc_1',
          moduleId,
          mode: 'A',
          questionVi:
            'Một sóng cơ truyền dọc theo trục Ox với phương trình $u = 4\\cos(20\\pi t - 0{,}5\\pi x)\\text{ (cm)}$, trong đó $x$ tính bằng mét ($\\text{m}$) và $t$ tính bằng giây ($\\text{s}$). Bước sóng $\\lambda$ và tốc độ truyền sóng $v$ lần lượt là:',
          optionsVi: [
            '$\\lambda = 4\\text{ m},\\ v = 40\\text{ m/s}$',
            '$\\lambda = 2\\text{ m},\\ v = 20\\text{ m/s}$',
            '$\\lambda = 4\\text{ m},\\ v = 20\\text{ m/s}$',
            '$\\lambda = 0{,}5\\text{ m},\\ v = 10\\text{ m/s}$',
          ],
          correctIndex: 0,
          explanationVi:
            'Đồng nhất hệ số pha không gian $\\frac{2\\pi}{\\lambda} = 0{,}5\\pi \\Rightarrow \\lambda = 4\\text{ m}$. Tần số $f = \\frac{\\omega}{2\\pi} = \\frac{20\\pi}{2\\pi} = 10\\text{ Hz}$. Tốc độ truyền sóng $v = \\lambda f = 4 \\times 10 = 40\\text{ m/s}$.',
        },
        {
          id: 'mw_prop_mc_2',
          moduleId,
          mode: 'A',
          questionVi:
            'Phát biểu nào sau đây phân biệt đúng giữa tốc độ truyền sóng $v$ và vận tốc dao động của phần tử môi trường $v_u = \\frac{\\partial u}{\\partial t}$ khi sóng cơ truyền trong một môi trường đồng tính?',
          optionsVi: [
            'Tốc độ truyền sóng $v = \\lambda f$ không đổi trong môi trường đồng tính, còn vận tốc phần tử $v_u$ biến thiên điều hòa theo thời gian với giá trị cực đại $v_{u,\\max} = \\omega A$.',
            'Tốc độ truyền sóng luôn bằng vận tốc dao động cực đại $\\omega A$ của phần tử môi trường.',
            'Các phần tử môi trường chuyển động tịnh tiến theo sóng với tốc độ không đổi $v = \\lambda f$.',
            'Vận tốc dao động của phần tử môi trường không phụ thuộc vào biên độ sóng $A$.',
          ],
          correctIndex: 0,
          explanationVi:
            'Sóng cơ là sự lan truyền pha dao động với tốc độ $v = \\lambda f$ phụ thuộc bản chất môi trường, còn mỗi phần tử môi trường chỉ dao động quanh vị trí cân bằng với vận tốc tức thời $v_u(x,t) = -\\omega A\\sin(\\omega t - kx + \\varphi_0)$.',
        },
        {
          id: 'mw_prop_mc_3',
          moduleId,
          mode: 'A',
          questionVi:
            'Trên một phương truyền sóng cơ có bước sóng $\\lambda = 1{,}2\\text{ m}$, hai điểm $M$ và $N$ cách nhau một đoạn $\\Delta d = 0{,}6\\text{ m}$ sẽ dao động:',
          optionsVi: [
            'Ngược pha nhau ($\\Delta\\varphi = \\pi\\text{ rad}$)',
            'Cùng pha nhau ($\\Delta\\varphi = 2\\pi\\text{ rad}$)',
            'Vuông pha nhau ($\\Delta\\varphi = \\frac{\\pi}{2}\\text{ rad}$)',
            'Lệch pha $\\frac{\\pi}{3}\\text{ rad}$',
          ],
          correctIndex: 0,
          explanationVi:
            'Độ lệch pha giữa hai điểm trên cùng phương truyền sóng là $\\Delta\\varphi = \\frac{2\\pi \\Delta d}{\\lambda} = \\frac{2\\pi \\times 0{,}6}{1{,}2} = \\pi\\text{ rad}$, tức hai điểm dao động ngược pha.',
        },
      ],
      modeB: [
        {
          id: 'mw_prop_tf_1',
          moduleId,
          mode: 'B',
          stemVi:
            'Một nguồn sóng tại $O$ dao động điều hòa tạo ra sóng ngang lan truyền theo chiều dương trục $Ox$ với biên độ $A = 5\\text{ cm}$, tần số $f = 4\\text{ Hz}$ và tốc độ truyền sóng $v = 8\\text{ m/s}$. Xét tính đúng/sai của các nhận định sau:',
          statements: [
            {
              id: 'a',
              textVi: 'Bước sóng của sóng cơ này là $\\lambda = \\frac{v}{f} = 2\\text{ m}$.',
              isTrue: true,
              explanationVi: 'Đúng vì $\\lambda = \\frac{8}{4} = 2\\text{ m}$.',
            },
            {
              id: 'b',
              textVi:
                'Khoảng cách ngắn nhất giữa hai điểm trên phương truyền sóng dao động ngược pha nhau là $2\\text{ m}$.',
              isTrue: false,
              explanationVi:
                'Sai vì hai điểm gần nhất dao động ngược pha cách nhau $\\frac{\\lambda}{2} = 1\\text{ m}$ (còn $2\\text{ m} = \\lambda$ là khoảng cách giữa hai điểm gần nhất cùng pha).',
            },
            {
              id: 'c',
              textVi:
                'Tốc độ dao động cực đại của một phần tử môi trường là $v_{u,\\max} = \\omega A = 40\\pi\\text{ cm/s}$.',
              isTrue: true,
              explanationVi:
                'Đúng vì $\\omega = 2\\pi f = 8\\pi\\text{ rad/s} \\Rightarrow v_{u,\\max} = \\omega A = 8\\pi \\times 5 = 40\\pi\\text{ cm/s}$.',
            },
            {
              id: 'd',
              textVi:
                'Khi sóng truyền đi từ $O$ đến $M$ cách $O$ một đoạn $x = 1{,}5\\text{ m}$, phần tử vật chất tại $O$ cũng di chuyển tới vị trí $M$ sau thời gian $\\Delta t = \\frac{x}{v}$.',
              isTrue: false,
              explanationVi:
                'Sai vì quá trình truyền sóng chỉ truyền pha dao động và năng lượng, phần tử vật chất tại $O$ chỉ dao động quanh vị trí cân bằng của nó chứ không trôi theo sóng.',
            },
          ],
        },
        {
          id: 'mw_prop_tf_2',
          moduleId,
          mode: 'B',
          stemVi:
            'Cho sóng cơ lan truyền theo phương trình $u(x,t) = 6\\cos(10\\pi t + 2\\pi x)\\text{ (cm)}$ với $x$ đo bằng mét, $t$ đo bằng giây. Xét tính đúng/sai của các nhận định sau:',
          statements: [
            {
              id: 'a',
              textVi: 'Sóng đang truyền theo chiều âm của trục $Ox$ do dấu trước số hạng $kx$ là dấu cộng ($+$).',
              isTrue: true,
              explanationVi:
                'Đúng vì dạng $u = A\\cos(\\omega t + kx + \\varphi_0)$ biểu diễn sóng truyền theo chiều $-Ox$.',
            },
            {
              id: 'b',
              textVi: 'Chu kỳ dao động của sóng là $T = 0{,}2\\text{ s}$ và bước sóng là $\\lambda = 1\\text{ m}$.',
              isTrue: true,
              explanationVi:
                'Đúng vì $T = \\frac{2\\pi}{10\\pi} = 0{,}2\\text{ s}$ và $\\lambda = \\frac{2\\pi}{2\\pi} = 1\\text{ m}$.',
            },
            {
              id: 'c',
              textVi: 'Tốc độ truyền sóng bằng vận tốc dao động cực đại của phần tử môi trường.',
              isTrue: false,
              explanationVi:
                'Sai vì tốc độ truyền sóng $v = \\frac{\\lambda}{T} = 5\\text{ m/s} = 500\\text{ cm/s}$, trong khi $v_{u,\\max} = \\omega A = 60\\pi \\approx 188{,}5\\text{ cm/s} \\ne v$.',
            },
            {
              id: 'd',
              textVi:
                'Hai điểm tại $x_1 = 0{,}25\\text{ m}$ và $x_2 = 0{,}50\\text{ m}$ lệch pha nhau một góc $\\Delta\\varphi = \\frac{\\pi}{2}\\text{ rad}$ (vuông pha).',
              isTrue: true,
              explanationVi:
                'Đúng vì $\\Delta d = 0{,}25\\text{ m} = \\frac{\\lambda}{4} \\Rightarrow \\Delta\\varphi = \\frac{2\\pi}{\\lambda}\\cdot\\frac{\\lambda}{4} = \\frac{\\pi}{2}\\text{ rad}$.',
            },
          ],
        },
      ],
      modeC: [
        {
          id: 'mw_prop_sa_1',
          moduleId,
          mode: 'C',
          questionVi:
            'Một sóng cơ có tần số $f = 5\\text{ Hz}$ lan truyền với tốc độ $v = 12\\text{ m/s}$. Tính bước sóng $\\lambda$ theo đơn vị mét ($\\text{m}$).',
          unitLabel: 'm',
          expectedValue: 2.4,
          relativeTolerance: 0.02,
          absoluteTolerance: 0.02,
          explanationVi: 'Áp dụng công thức $\\lambda = \\frac{v}{f} = \\frac{12}{5} = 2{,}4\\text{ m}$.',
        },
        {
          id: 'mw_prop_sa_2',
          moduleId,
          mode: 'C',
          questionVi:
            'Sóng truyền dọc theo trục $Ox$ với bước sóng $\\lambda = 2{,}4\\text{ m}$. Hai điểm $M_1$ và $M_2$ trên trục $Ox$ cách nhau $\\Delta d = 0{,}9\\text{ m}$. Độ lệch pha $\\Delta\\varphi$ giữa hai điểm đó bằng bao nhiêu lần $\\pi$ ($\\text{rad}$)? (Nhập hệ số trước $\\pi$).',
          unitLabel: 'π rad',
          expectedValue: 0.75,
          relativeTolerance: 0.02,
          absoluteTolerance: 0.01,
          explanationVi:
            'Ta có $\\frac{\\Delta\\varphi}{\\pi} = \\frac{2\\Delta d}{\\lambda} = \\frac{2 \\times 0{,}9}{2{,}4} = 0{,}75$. Vậy $\\Delta\\varphi = 0{,}75\\pi\\text{ rad}$.',
        },
        {
          id: 'mw_prop_sa_3',
          moduleId,
          mode: 'C',
          questionVi:
            'Một sóng cơ có biên độ $A = 4\\text{ cm}$, bước sóng $\\lambda = 2\\text{ m}$. Tỉ số giữa tốc độ dao động cực đại của phần tử môi trường $v_{u,\\max}$ và tốc độ truyền sóng $v$ là $\\frac{v_{u,\\max}}{v} = \\frac{2\\pi A}{\\lambda}$. Tính giá trị số của tỉ số này (làm tròn 3 chữ số thập phân).',
          unitLabel: '',
          expectedValue: 0.1257,
          relativeTolerance: 0.03,
          absoluteTolerance: 0.005,
          explanationVi:
            'Đổi $A = 0{,}04\\text{ m}$. Tỉ số $\\frac{v_{u,\\max}}{v} = \\frac{\\omega A}{\\lambda f} = \\frac{2\\pi A}{\\lambda} = \\frac{2\\pi \\times 0{,}04}{2} = 0{,}04\\pi \\approx 0{,}126$.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g11_wave_interference') {
    return {
      moduleId,
      modeA: [
        {
          id: 'mw_int_mc_1',
          moduleId,
          mode: 'A',
          questionVi:
            'Trên mặt nước có hai nguồn kết hợp $S_1, S_2$ dao động cùng pha theo phương thẳng đứng với bước sóng $\\lambda = 4\\text{ cm}$. Tại điểm $M$ cách $S_1, S_2$ lần lượt là $d_1 = 14\\text{ cm}$ và $d_2 = 22\\text{ cm}$ sẽ có:',
          optionsVi: [
            'Cực đại giao thoa bậc $k = 2$',
            'Cực tiểu giao thoa thứ 2',
            'Cực đại giao thoa bậc $k = 4$',
            'Cực tiểu giao thoa thứ 3',
          ],
          correctIndex: 0,
          explanationVi:
            'Hai nguồn cùng pha ($\\Delta\\varphi_0 = 0$) nên hiệu đường đi $\\Delta d = d_2 - d_1 = 22 - 14 = 8\\text{ cm} = 2\\lambda = k\\lambda$ với $k = 2$, thuộc vân cực đại giao thoa bậc 2.',
        },
        {
          id: 'mw_int_mc_2',
          moduleId,
          mode: 'A',
          questionVi:
            'Hai nguồn sóng kết hợp $S_1, S_2$ có cùng tần số và cùng biên độ $A$ nhưng dao động NGƯỢC PHA nhau ($\\Delta\\varphi_0 = \\pi$). Các điểm nằm trên đường trung trực của đoạn $S_1 S_2$ ($d_1 = d_2$) sẽ:',
          optionsVi: [
            'Dao động với biên độ cực tiểu bằng $0$ (đường trung trực là vân cực tiểu)',
            'Dao động với biên độ cực đại bằng $2A$ (đường trung trực là vân cực đại)',
            'Dao động với biên độ bằng $A\\sqrt{2}$',
            'Không có sóng truyền tới',
          ],
          correctIndex: 0,
          explanationVi:
            'Khi hai nguồn ngược pha ($\\Delta\\varphi_0 = \\pi$), tại đường trung trực có $\\Delta d = d_2 - d_1 = 0 \\Rightarrow \\Delta\\varphi = \\frac{2\\pi \\Delta d}{\\lambda} - \\pi = -\\pi$, hai sóng thành phần ngược pha nhau nên triệt tiêu nhau ($A_M = |A - A| = 0$).',
        },
        {
          id: 'mw_int_mc_3',
          moduleId,
          mode: 'A',
          questionVi:
            'Hai nguồn kết hợp cùng pha có biên độ lần lượt là $A_1 = 5\\text{ cm}$ và $A_2 = 2\\text{ cm}$. Tại một điểm cực tiểu giao thoa (hai sóng tới ngược pha nhau), biên độ dao động tổng hợp $A_{\\min}$ có giá trị là:',
          optionsVi: [
            '$A_{\\min} = |A_1 - A_2| = 3\\text{ cm}$ (không triệt tiêu hoàn toàn bằng $0$)',
            '$A_{\\min} = 0\\text{ cm}$',
            '$A_{\\min} = A_1 + A_2 = 7\\text{ cm}$',
            '$A_{\\min} = \\sqrt{A_1^2 + A_2^2} = \\sqrt{29}\\text{ cm}$',
          ],
          correctIndex: 0,
          explanationVi:
            'Theo công thức tổng hợp dao động $A_M = \\sqrt{A_1^2 + A_2^2 + 2A_1 A_2\\cos\\Delta\\varphi}$, khi $\\cos\\Delta\\varphi = -1$ (cực tiểu ngược pha) thì $A_{\\min} = |A_1 - A_2| = |5 - 2| = 3\\text{ cm} > 0$. Chỉ khi $A_1 = A_2$ thì cực tiểu mới đứng yên ($A_{\\min} = 0$).',
        },
      ],
      modeB: [
        {
          id: 'mw_int_tf_1',
          moduleId,
          mode: 'B',
          stemVi:
            'Trên mặt nước có hai nguồn sóng kết hợp $S_1, S_2$ cách nhau $d = 14\\text{ cm}$ dao động điều hòa cùng biên độ $A = 2\\text{ cm}$, cùng tần số $f = 10\\text{ Hz}$ và tốc độ truyền sóng $v = 40\\text{ cm/s}$. Xét tính đúng/sai của các nhận định sau:',
          statements: [
            {
              id: 'a',
              textVi: 'Bước sóng trên mặt nước là $\\lambda = \\frac{v}{f} = 4\\text{ cm}$.',
              isTrue: true,
              explanationVi: 'Đúng vì $\\lambda = \\frac{40}{10} = 4\\text{ cm}$.',
            },
            {
              id: 'b',
              textVi:
                'Nếu hai nguồn dao động cùng pha, số đường cực đại giao thoa cắt đoạn thẳng nối hai nguồn $S_1 S_2$ (không tính hai nguồn) là $7$ đường.',
              isTrue: true,
              explanationVi:
                'Đúng vì $-d < k\\lambda < d \\Leftrightarrow -3{,}5 < k < 3{,}5 \\Rightarrow k \\in \\{-3,-2,-1,0,1,2,3\\}$ có $7$ cực đại.',
            },
            {
              id: 'c',
              textVi:
                'Nếu đổi hai nguồn thành dao động ngược pha ($\\Delta\\varphi_0 = \\pi$), số đường cực đại trên đoạn $S_1 S_2$ vẫn giữ nguyên là $7$ đường.',
              isTrue: false,
              explanationVi:
                'Sai vì khi hai nguồn ngược pha, cực đại thỏa mãn $-d < (k + 0{,}5)\\lambda < d \\Leftrightarrow -3{,}5 < k + 0{,}5 < 3{,}5 \\Leftrightarrow -4 < k < 3 \\Rightarrow k \\in \\{-3,-2,-1,0,1,2\\}$ chỉ có $6$ cực đại.',
            },
            {
              id: 'd',
              textVi:
                'Trên đoạn thẳng nối hai nguồn $S_1 S_2$, khoảng cách giữa hai cực đại giao thoa liên tiếp bằng một nửa bước sóng ($\\frac{\\lambda}{2} = 2\\text{ cm}$).',
              isTrue: true,
              explanationVi:
                'Đúng vì trên đoạn nối hai nguồn $x = -\\frac{\\Delta d}{2}$, khi $\\Delta d$ tăng thêm $\\lambda$ thì tọa độ $x$ dịch một đoạn $\\frac{\\lambda}{2} = 2\\text{ cm}$.',
            },
          ],
        },
        {
          id: 'mw_int_tf_2',
          moduleId,
          mode: 'B',
          stemVi:
            'Xét điều kiện giao thoa sóng cơ và sự phụ thuộc của biên độ tổng hợp $A_M = \\sqrt{A_1^2 + A_2^2 + 2A_1 A_2\\cos\\Delta\\varphi}$ tại điểm $M(d_1, d_2)$. Xét tính đúng/sai của các nhận định sau:',
          statements: [
            {
              id: 'a',
              textVi:
                'Hai nguồn sóng có tần số khác nhau ($f_1 \\ne f_2$) vẫn tạo ra hệ vân giao thoa cực đại và cực tiểu cố định trong không gian.',
              isTrue: false,
              explanationVi:
                'Sai vì để có hệ vân giao thoa dừng ổn định, hai nguồn bắt buộc phải là hai nguồn kết hợp (cùng tần số và hiệu số pha không đổi theo thời gian).',
            },
            {
              id: 'b',
              textVi:
                'Độ lệch pha tổng quát giữa hai sóng tới tại $M$ phụ thuộc cả vào hiệu đường đi $\\Delta d = d_2 - d_1$ và độ lệch pha ban đầu $\\Delta\\varphi_0 = \\varphi_2 - \\varphi_1$ của hai nguồn.',
              isTrue: true,
              explanationVi:
                'Đúng theo công thức tổng quát $\\Delta\\varphi = \\frac{2\\pi(d_2 - d_1)}{\\lambda} - (\\varphi_2 - \\varphi_1)$.',
            },
            {
              id: 'c',
              textVi:
                'Nếu hai nguồn có biên độ không bằng nhau ($A_1 = 4\\text{ cm},\\ A_2 = 1\\text{ cm}$), thì tại các vân cực đại biên độ là $5\\text{ cm}$ và tại các vân cực tiểu biên độ là $3\\text{ cm}$.',
              isTrue: true,
              explanationVi:
                'Đúng vì $A_{\\max} = A_1 + A_2 = 5\\text{ cm}$ và $A_{\\min} = |A_1 - A_2| = 3\\text{ cm}$.',
            },
            {
              id: 'd',
              textVi:
                'Khi hai nguồn vuông pha ($\\Delta\\varphi_0 = \\frac{\\pi}{2}$) và cùng biên độ $A$, các điểm trên đường trung trực ($d_1 = d_2$) dao động với biên độ $A\\sqrt{2}$.',
              isTrue: true,
              explanationVi:
                'Đúng vì tại trung trực $\\Delta d = 0 \\Rightarrow \\cos\\Delta\\varphi = \\cos(-\\pi/2) = 0 \\Rightarrow A_M = \\sqrt{A^2 + A^2} = A\\sqrt{2}$.',
            },
          ],
        },
      ],
      modeC: [
        {
          id: 'mw_int_sa_1',
          moduleId,
          mode: 'C',
          questionVi:
            'Hai nguồn kết hợp cùng pha $S_1, S_2$ cách nhau $d = 18\\text{ cm}$ phát sóng có bước sóng $\\lambda = 4\\text{ cm}$. Trên đoạn thẳng $S_1 S_2$ (không kể hai nguồn) có bao nhiêu điểm cực đại giao thoa?',
          unitLabel: 'điểm',
          expectedValue: 9,
          relativeTolerance: 0.01,
          absoluteTolerance: 0.1,
          explanationVi:
            'Điều kiện cực đại cùng pha trên đoạn $S_1 S_2$: $-d < k\\lambda < d \\Leftrightarrow -4{,}5 < k < 4{,}5 \\Rightarrow k \\in \\{-4, -3, -2, -1, 0, 1, 2, 3, 4\\}$, có tất cả $9$ điểm cực đại.',
        },
        {
          id: 'mw_int_sa_2',
          moduleId,
          mode: 'C',
          questionVi:
            'Hai nguồn kết hợp cùng pha có biên độ $A_1 = 3\\text{ cm}$ và $A_2 = 3\\text{ cm}$, bước sóng $\\lambda = 6\\text{ cm}$. Tại điểm $M$ có hiệu đường đi $d_2 - d_1 = 1\\text{ cm}$, biên độ dao động tổng hợp $A_M$ bằng bao nhiêu $\\text{cm}$?',
          unitLabel: 'cm',
          expectedValue: 5.196,
          relativeTolerance: 0.02,
          absoluteTolerance: 0.05,
          explanationVi:
            'Ta có $\\Delta\\varphi = \\frac{2\\pi \\Delta d}{\\lambda} = \\frac{2\\pi \\times 1}{6} = \\frac{\\pi}{3}\\text{ rad}$. Biên độ $A_M = 2A\\left|\\cos\\frac{\\Delta\\varphi}{2}\\right| = 2 \\times 3 \\times \\cos\\frac{\\pi}{6} = 3\\sqrt{3} \\approx 5{,}20\\text{ cm}$.',
        },
        {
          id: 'mw_int_sa_3',
          moduleId,
          mode: 'C',
          questionVi:
            'Hai nguồn kết hợp $S_1, S_2$ cách nhau $d = 18\\text{ cm}$ dao động NGƯỢC PHA ($\\Delta\\varphi_0 = \\pi$) với bước sóng $\\lambda = 4\\text{ cm}$. Trên đoạn thẳng $S_1 S_2$ (không kể hai nguồn) có bao nhiêu điểm cực đại giao thoa?',
          unitLabel: 'điểm',
          expectedValue: 8,
          relativeTolerance: 0.01,
          absoluteTolerance: 0.1,
          explanationVi:
            'Với hai nguồn ngược pha, cực đại thỏa mãn $-18 < (k + 0{,}5)\\times 4 < 18 \\Leftrightarrow -4{,}5 < k + 0{,}5 < 4{,}5 \\Leftrightarrow -5 < k < 4 \\Rightarrow k \\in \\{-4,-3,-2,-1,0,1,2,3\\}$, có $8$ điểm cực đại.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g11_standing_waves') {
    return {
      moduleId,
      modeA: [
        {
          id: 'mw_sw_mc_1',
          moduleId,
          mode: 'A',
          questionVi:
            'Một sợi dây đàn hồi dài $L = 1{,}2\\text{ m}$ có hai đầu cố định. Khi trên dây hình thành sóng dừng với $3$ bó sóng ($n = 3$) thì bước sóng $\\lambda$ trên dây là:',
          optionsVi: [
            '$\\lambda = 0{,}8\\text{ m}$',
            '$\\lambda = 0{,}4\\text{ m}$',
            '$\\lambda = 1{,}2\\text{ m}$',
            '$\\lambda = 2{,}4\\text{ m}$',
          ],
          correctIndex: 0,
          explanationVi:
            'Dây hai đầu cố định có điều kiện sóng dừng $L = n\\frac{\\lambda}{2} \\Rightarrow \\lambda = \\frac{2L}{n} = \\frac{2 \\times 1{,}2}{3} = 0{,}8\\text{ m}$.',
        },
        {
          id: 'mw_sw_mc_2',
          moduleId,
          mode: 'A',
          questionVi:
            'Trong một ống khí có một đầu kín và một đầu hở chiều dài $L$, sóng dừng âm thanh chỉ hình thành khi chiều dài ống thỏa mãn điều kiện nào sau đây (với $n = 1, 2, 3, \\dots$)?',
          optionsVi: [
            '$L = (2n - 1)\\frac{\\lambda}{4}$ (chỉ tồn tại các họa âm bậc lẻ $f_m = (2n - 1)f_1$)',
            '$L = n\\frac{\\lambda}{2}$ (tồn tại mọi họa âm chẵn và lẻ)',
            '$L = n\\lambda$',
            '$L = (2n + 1)\\frac{\\lambda}{2}$',
          ],
          correctIndex: 0,
          explanationVi:
            'Đầu kín là nút dao động và đầu hở là bụng dao động, nên chiều dài cột khí bằng một số lẻ lần một phần tư bước sóng: $L = (2n - 1)\\frac{\\lambda}{4}$, tương ứng các tần số $f = (2n - 1)\\frac{v}{4L}$.',
        },
        {
          id: 'mw_sw_mc_3',
          moduleId,
          mode: 'A',
          questionVi:
            'Khi có sóng dừng trên dây đàn hồi, khoảng cách giữa một nút sóng và một bụng sóng liên tiếp bằng:',
          optionsVi: [
            'Một phần tư bước sóng ($\\frac{\\lambda}{4}$)',
            'Một nửa bước sóng ($\\frac{\\lambda}{2}$)',
            'Một bước sóng ($\\lambda$)',
            'Hai bước sóng ($2\\lambda$)',
          ],
          correctIndex: 0,
          explanationVi:
            'Khoảng cách giữa hai nút liên tiếp hoặc hai bụng liên tiếp là $\\frac{\\lambda}{2}$, còn khoảng cách giữa một nút và một bụng kế tiếp là $\\frac{\\lambda}{4}$.',
        },
      ],
      modeB: [
        {
          id: 'mw_sw_tf_1',
          moduleId,
          mode: 'B',
          stemVi:
            'Một sợi dây căng ngang dài $L = 1{,}2\\text{ m}$ có hai đầu cố định, tốc độ truyền sóng trên dây là $v = 60\\text{ m/s}$. Kích thích cho dây dao động ở tần số cộng hưởng ứng với $n = 3$ bó sóng. Xét tính đúng/sai của các nhận định sau:',
          statements: [
            {
              id: 'a',
              textVi: 'Tần số cơ bản (ứng với $1$ bó sóng) của sợi dây là $f_1 = \\frac{v}{2L} = 25\\text{ Hz}$.',
              isTrue: true,
              explanationVi: 'Đúng vì $f_1 = \\frac{60}{2 \\times 1{,}2} = 25\\text{ Hz}$.',
            },
            {
              id: 'b',
              textVi: 'Ở chế độ $n = 3$ bó sóng, tần số rung của dây là $f_3 = 75\\text{ Hz}$ và trên dây có $4$ nút sóng (kể cả hai đầu dây) cùng $3$ bụng sóng.',
              isTrue: true,
              explanationVi:
                'Đúng vì dây hai đầu cố định có $f_3 = 3f_1 = 75\\text{ Hz}$, số nút bằng $n + 1 = 4$ và số bụng bằng $n = 3$.',
            },
            {
              id: 'c',
              textVi: 'Mọi điểm không phải là nút trên sợi dây khi có sóng dừng đều dao động cùng pha với nhau.',
              isTrue: false,
              explanationVi:
                'Sai vì các điểm thuộc cùng một bó sóng thì dao động cùng pha, nhưng hai điểm thuộc hai bó sóng kề nhau (ở hai phía của một nút) luôn dao động ngược pha nhau.',
            },
            {
              id: 'd',
              textVi: 'Nếu sóng tới và sóng phản xạ đều có biên độ $A = 2\\text{ cm}$ thì biên độ dao động của điểm bụng là $2A = 4\\text{ cm}$.',
              isTrue: true,
              explanationVi:
                'Đúng vì từ phương trình giao thoa sóng tới và sóng phản xạ $u(x,t) = 2A\\sin(kx)\\cos(\\omega t)$, biên độ cực đại tại bụng sóng là $A_{\\text{bụng}} = 2A = 4\\text{ cm}$.',
            },
          ],
        },
        {
          id: 'mw_sw_tf_2',
          moduleId,
          mode: 'B',
          stemVi:
            'So sánh hai ống khí cùng chiều dài $L = 0{,}85\\text{ m}$ đặt trong không khí có tốc độ truyền âm $v = 340\\text{ m/s}$: Ống (1) có hai đầu hở và Ống (2) có một đầu kín – một đầu hở. Xét tính đúng/sai của các nhận định sau:',
          statements: [
            {
              id: 'a',
              textVi: 'Tần số âm cơ bản của Ống (1) hai đầu hở là $f_{1,\\text{hở-hở}} = \\frac{v}{2L} = 200\\text{ Hz}$.',
              isTrue: true,
              explanationVi: 'Đúng vì $f_1 = \\frac{340}{2 \\times 0{,}85} = 200\\text{ Hz}$.',
            },
            {
              id: 'b',
              textVi: 'Tần số âm cơ bản của Ống (2) một kín – một hở là $f_{1,\\text{kín-hở}} = \\frac{v}{4L} = 100\\text{ Hz}$.',
              isTrue: true,
              explanationVi: 'Đúng vì $f_1 = \\frac{340}{4 \\times 0{,}85} = 100\\text{ Hz}$.',
            },
            {
              id: 'c',
              textVi: 'Ống (2) một kín – một hở có thể cộng hưởng ở tần số họa âm bậc hai $f = 200\\text{ Hz}$.',
              isTrue: false,
              explanationVi:
                'Sai vì ống một kín – một hở chỉ có các họa âm bậc lẻ $(2n - 1)f_1 = 100\\text{ Hz}, 300\\text{ Hz}, 500\\text{ Hz}, \\dots$, không có họa âm chẵn $200\\text{ Hz}$.',
            },
            {
              id: 'd',
              textVi: 'Ở chế độ cơ bản ($n = 1$), Ống (1) hai đầu hở có $2$ bụng sóng ở hai đầu và $1$ nút sóng ở chính giữa ống.',
              isTrue: true,
              explanationVi:
                'Đúng vì hai đầu hở là hai bụng sóng, cách nhau $\\frac{\\lambda}{2} = L$, nên chính giữa ống ($x = L/2$) là một nút sóng.',
            },
          ],
        },
      ],
      modeC: [
        {
          id: 'mw_sw_sa_1',
          moduleId,
          mode: 'C',
          questionVi:
            'Một sợi dây dài $L = 1{,}5\\text{ m}$ có hai đầu cố định, tốc độ truyền sóng trên dây là $v = 90\\text{ m/s}$. Tính tần số cộng hưởng $f_4$ (theo $\\text{Hz}$) khi trên dây có $4$ bó sóng ($n = 4$).',
          unitLabel: 'Hz',
          expectedValue: 120,
          relativeTolerance: 0.01,
          absoluteTolerance: 0.5,
          explanationVi:
            'Áp dụng công thức $f_n = n\\frac{v}{2L} = 4 \\times \\frac{90}{2 \\times 1{,}5} = 120\\text{ Hz}$.',
        },
        {
          id: 'mw_sw_sa_2',
          moduleId,
          mode: 'C',
          questionVi:
            'Dây đàn có khối lượng riêng dài $\\mu = 0{,}01\\text{ kg/m}$ được căng bằng lực $T = 36\\text{ N}$. Tính tốc độ truyền sóng ngang $v = \\sqrt{\\frac{T}{\\mu}}$ trên dây theo đơn vị $\\text{m/s}$.',
          unitLabel: 'm/s',
          expectedValue: 60,
          relativeTolerance: 0.01,
          absoluteTolerance: 0.2,
          explanationVi:
            'Ta có $v = \\sqrt{\\frac{T}{\\mu}} = \\sqrt{\\frac{36}{0{,}01}} = \\sqrt{3600} = 60\\text{ m/s}$.',
        },
        {
          id: 'mw_sw_sa_3',
          moduleId,
          mode: 'C',
          questionVi:
            'Một ống khí một đầu kín, một đầu hở dài $L = 0{,}75\\text{ m}$ đặt trong không khí có tốc độ âm $v = 345\\text{ m/s}$. Tính tần số họa âm bậc 3 ($n = 2$, ứng với $m = 2n - 1 = 3$) theo đơn vị $\\text{Hz}$.',
          unitLabel: 'Hz',
          expectedValue: 345,
          relativeTolerance: 0.01,
          absoluteTolerance: 0.5,
          explanationVi:
            'Tần số cộng hưởng của ống một kín – một hở là $f = (2n - 1)\\frac{v}{4L} = 3 \\times \\frac{345}{4 \\times 0{,}75} = 345\\text{ Hz}$.',
        },
      ],
    };
  }

  // Module 4: problem_g11_sound_waves_acoustic_resonance
  return {
    moduleId,
    modeA: [
      {
        id: 'mw_snd_mc_1',
        moduleId,
        mode: 'A',
        questionVi:
          'Biết cường độ âm chuẩn là $I_0 = 10^{-12}\\text{ W/m}^2$. Tại một điểm có cường độ âm $I = 10^{-5}\\text{ W/m}^2$ thì mức cường độ âm $L$ tại điểm đó là:',
        optionsVi: ['$70\\text{ dB}$', '$50\\text{ dB}$', '$7\\text{ dB}$', '$120\\text{ dB}$'],
        correctIndex: 0,
        explanationVi:
          'Áp dụng công thức $L(\\text{dB}) = 10\\log_{10}\\left(\\frac{I}{I_0}\\right) = 10\\log_{10}\\left(\\frac{10^{-5}}{10^{-12}}\\right) = 10\\log_{10}(10^7) = 70\\text{ dB}$.',
      },
      {
        id: 'mw_snd_mc_2',
        moduleId,
        mode: 'A',
        questionVi:
          'Một nguồn âm điểm phát sóng âm đẳng hướng trong không gian không hấp thụ âm. Khi khoảng cách từ điểm khảo sát đến nguồn tăng gấp $10$ lần ($r_2 = 10 r_1$) thì cường độ âm $I$ và mức cường độ âm $L$ thay đổi như thế nào?',
        optionsVi: [
          'Cường độ âm giảm $100$ lần và mức cường độ âm giảm đi $20\\text{ dB}$',
          'Cường độ âm giảm $10$ lần và mức cường độ âm giảm đi $10\\text{ dB}$',
          'Cường độ âm giảm $100$ lần và mức cường độ âm giảm đi $100\\text{ dB}$',
          'Cường độ âm giảm $20$ lần và mức cường độ âm giảm đi $2\\text{ dB}$',
        ],
        correctIndex: 0,
        explanationVi:
          'Vì $I = \\frac{P}{4\\pi r^2} \\propto \\frac{1}{r^2}$ nên khi $r_2 = 10r_1$ thì $\\frac{I_2}{I_1} = \\left(\\frac{r_1}{r_2}\\right)^2 = \\frac{1}{100}$. Hiệu mức cường độ âm $\\Delta L = L_2 - L_1 = 10\\log_{10}\\left(\\frac{I_2}{I_1}\\right) = 20\\log_{10}\\left(\\frac{r_1}{r_2}\\right) = -20\\text{ dB}$.',
      },
      {
        id: 'mw_snd_mc_3',
        moduleId,
        mode: 'A',
        questionVi:
          'Khi một sóng âm truyền từ không khí ($v_{\\text{kk}} \\approx 343\\text{ m/s}$) đi vào nước ($v_{\\text{nước}} \\approx 1480\\text{ m/s}$) thì đại lượng nào không đổi và đại lượng nào thay đổi?',
        optionsVi: [
          'Tần số $f$ không đổi, còn tốc độ truyền âm $v$ và bước sóng $\\lambda = \\frac{v}{f}$ đều tăng lên',
          'Bước sóng $\\lambda$ không đổi, còn tần số $f$ tăng lên',
          'Cả tần số $f$ và bước sóng $\\lambda$ đều không đổi',
          'Tốc độ truyền âm giảm xuống và bước sóng giảm xuống',
        ],
        correctIndex: 0,
        explanationVi:
          'Khi sóng cơ truyền qua mặt phân cách giữa hai môi trường, tần số dao động $f$ luôn được bảo toàn theo tần số nguồn; do $v_{\\text{nước}} > v_{\\text{kk}}$ nên bước sóng $\\lambda = \\frac{v}{f}$ tăng tỉ lệ thuận với tốc độ truyền âm.',
      },
    ],
    modeB: [
      {
        id: 'mw_snd_tf_1',
        moduleId,
        mode: 'B',
        stemVi:
          'Một nguồn âm điểm có công suất phát âm không đổi $P = 0{,}12566\\text{ W}$ ($\\approx 0{,}04\\pi\\text{ W}$) truyền âm đẳng hướng trong không khí ở nhiệt độ $20^\\circ\\text{C}$. Lấy $I_0 = 10^{-12}\\text{ W/m}^2$. Xét tính đúng/sai của các nhận định sau:',
        statements: [
          {
            id: 'a',
            textVi:
              'Tốc độ truyền âm trong không khí ở $20^\\circ\\text{C}$ theo công thức $v = 331 + 0{,}6 T_C$ là $343\\text{ m/s}$.',
            isTrue: true,
            explanationVi: 'Đúng vì $v = 331 + 0{,}6 \\times 20 = 343\\text{ m/s}$.',
          },
          {
            id: 'b',
            textVi:
              'Tại điểm $A$ cách nguồn $r_1 = 10\\text{ m}$, cường độ âm là $I_1 = \\frac{P}{4\\pi r_1^2} = 10^{-4}\\text{ W/m}^2$ và mức cường độ âm là $L_1 = 80\\text{ dB}$.',
            isTrue: true,
            explanationVi:
              'Đúng vì $I_1 = \\frac{0{,}04\\pi}{4\\pi \\times 10^2} = 10^{-4}\\text{ W/m}^2 \\Rightarrow L_1 = 10\\log_{10}(10^{-4}/10^{-12}) = 80\\text{ dB}$.',
          },
          {
            id: 'c',
            textVi:
              'Tại điểm $B$ cách nguồn $r_2 = 100\\text{ m}$, mức cường độ âm giảm một nửa còn $L_2 = 40\\text{ dB}$.',
            isTrue: false,
            explanationVi:
              'Sai vì mức cường độ âm phụ thuộc hàm logarit: $L_2 = L_1 + 20\\log_{10}(r_1/r_2) = 80 + 20\\log_{10}(10/100) = 60\\text{ dB}$ (chứ không giảm tuyến tính thành $40\\text{ dB}$).',
          },
          {
            id: 'd',
            textVi:
              'Nếu đặt nguồn âm này trong bình chân không tuyệt đối, sóng âm vẫn truyền đi nhưng với tốc độ nhỏ hơn trong không khí.',
            isTrue: false,
            explanationVi:
              'Sai vì sóng âm là sóng cơ học, cần môi trường vật chất đàn hồi để lan truyền và hoàn toàn KHÔNG truyền được trong chân không ($v = 0,\\ I = 0$).',
          },
        ],
      },
      {
        id: 'mw_snd_tf_2',
        moduleId,
        mode: 'B',
        stemVi:
          'Xét sự phân loại sóng âm theo tần số và hiện tượng cộng hưởng âm trong ống khí. Xét tính đúng/sai của các nhận định sau:',
        statements: [
          {
            id: 'a',
            textVi:
              'Tai người bình thường chỉ cảm nhận được sóng âm có tần số trong khoảng từ $20\\text{ Hz}$ đến $20\\,000\\text{ Hz}$.',
            isTrue: true,
            explanationVi:
              'Đúng: $f < 20\\text{ Hz}$ là hạ âm, $20\\text{ Hz} \\le f \\le 20\\,000\\text{ Hz}$ là âm nghe được, và $f > 20\\,000\\text{ Hz}$ là siêu âm.',
          },
          {
            id: 'b',
            textVi:
              'Sóng siêu âm ($f > 20\\,000\\text{ Hz}$) có bản chất là sóng điện từ nên truyền đi rất nhanh trong nước và mô cơ thể.',
            isTrue: false,
            explanationVi:
              'Sai vì cả hạ âm, âm nghe được và siêu âm đều có cùng bản chất là sóng cơ học, không phải sóng điện từ.',
          },
          {
            id: 'c',
            textVi:
              'Trong thí nghiệm đo tốc độ truyền âm bằng ống cộng hưởng có cột nước thay đổi chiều cao (một đầu kín ở mặt nước, một đầu hở ở miệng ống), hai vị trí mực nước liên tiếp cho âm cộng hưởng to nhất cách nhau một đoạn $\\Delta L = \\frac{\\lambda}{2}$.',
            isTrue: true,
            explanationVi:
              'Đúng vì $L_n = (2n - 1)\\frac{\\lambda}{4} \\Rightarrow L_{n+1} - L_n = \\frac{\\lambda}{2}$.',
          },
          {
            id: 'd',
            textVi:
              'Tốc độ truyền âm thông thường thỏa mãn $v_{\\text{rắn}} > v_{\\text{lỏng}} > v_{\\text{khí}}$ (ví dụ $v_{\\text{thép}} > v_{\\text{nước}} > v_{\\text{không khí}}$).',
            isTrue: true,
            explanationVi:
              'Đúng vì lực liên kết đàn hồi giữa các phần tử trong chất rắn và chất lỏng lớn hơn nhiều so với chất khí.',
          },
        ],
      },
    ],
    modeC: [
      {
        id: 'mw_snd_sa_1',
        moduleId,
        mode: 'C',
        questionVi:
          'Tại một điểm có cường độ âm $I = 10^{-4}\\text{ W/m}^2$. Với cường độ âm chuẩn $I_0 = 10^{-12}\\text{ W/m}^2$, mức cường độ âm $L$ tại điểm đó bằng bao nhiêu $\\text{dB}$?',
        unitLabel: 'dB',
        expectedValue: 80,
        relativeTolerance: 0.01,
        absoluteTolerance: 0.2,
        explanationVi:
          'Ta có $L = 10\\log_{10}\\left(\\frac{10^{-4}}{10^{-12}}\\right) = 10\\log_{10}(10^8) = 80\\text{ dB}$.',
      },
      {
        id: 'mw_snd_sa_2',
        moduleId,
        mode: 'C',
        questionVi:
          'Tính tốc độ truyền âm trong không khí ở nhiệt độ $T_C = 30^\\circ\\text{C}$ theo công thức thực nghiệm $v = 331 + 0{,}6 T_C$ (đơn vị $\\text{m/s}$).',
        unitLabel: 'm/s',
        expectedValue: 349,
        relativeTolerance: 0.01,
        absoluteTolerance: 0.2,
        explanationVi: 'Thay $T_C = 30^\\circ\\text{C}$: $v = 331 + 0{,}6 \\times 30 = 349\\text{ m/s}$.',
      },
      {
        id: 'mw_snd_sa_3',
        moduleId,
        mode: 'C',
        questionVi:
          'Một nguồn âm điểm đẳng hướng đặt tại $O$. Tại điểm $A$ cách nguồn $r_1 = 5\\text{ m}$ có mức cường độ âm $L_1 = 76\\text{ dB}$. Tại điểm $B$ cách nguồn $r_2 = 50\\text{ m}$ (trong môi trường không hấp thụ âm) có mức cường độ âm $L_2$ bằng bao nhiêu $\\text{dB}$?',
        unitLabel: 'dB',
        expectedValue: 56,
        relativeTolerance: 0.01,
        absoluteTolerance: 0.2,
        explanationVi:
          'Áp dụng $L_2 = L_1 + 20\\log_{10}\\left(\\frac{r_1}{r_2}\\right) = 76 + 20\\log_{10}\\left(\\frac{5}{50}\\right) = 76 - 20 = 56\\text{ dB}$.',
      },
    ],
  };
}

// ============================================================================
// 8-STEP GUIDED SOLUTIONS FOR ALL 4 MECHANICAL WAVES MODULES
// ============================================================================

export interface MechanicalWaveGuidedStep {
  stepNumber: number;
  titleVi: string;
  contentVi: string;
  formulaLatex: string;
}

export interface MechanicalWaveMistakeCard {
  id: string;
  mistakeTitleVi: string;
  whyWrongVi: string;
  correctPrincipleVi: string;
}

export interface MechanicalWaveGuidedSolution {
  moduleId: MechanicalWaveModuleId;
  problemTitleVi: string;
  steps: MechanicalWaveGuidedStep[];
  commonMistakes: MechanicalWaveMistakeCard[];
}

export function generateMechanicalWaveGuidedSolution(
  moduleId: MechanicalWaveModuleId,
  params: {
    propagation?: MechanicalWavePropagationOutput;
    interference?: ProblemWaveInterferenceOutput;
    standingWave?: ProblemStandingWaveOutput;
    soundWave?: ProblemSoundWaveOutput;
  }
): MechanicalWaveGuidedSolution {
  if (moduleId === 'problem_g11_mechanical_wave_propagation') {
    const out =
      params.propagation ??
      solveProblemMechanicalWavePropagation({
        amplitudeCm: 4,
        frequencyHz: 2,
        waveSpeedMps: 4,
        initialPhaseDeg: 0,
        direction: 'positive_x',
        point1XMeters: 1.0,
        point2XMeters: 2.0,
        evaluatedTimeSec: 0.25,
      });
    const signSymbol = out.direction === 'positive_x' ? '-' : '+';

    return {
      moduleId,
      problemTitleVi:
        'Phương pháp giải bài toán Sự truyền sóng cơ, phương trình sóng và độ lệch pha',
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Nhận diện hiện tượng sóng cơ và chiều truyền sóng',
          contentVi: `Sóng cơ lan truyền dọc theo trục Ox theo chiều ${out.direction === 'positive_x' ? 'dương (+Ox)' : 'âm (-Ox)'} với tốc độ truyền pha không đổi v = ${out.waveSpeedMps.toFixed(2)} m/s, biên độ A = ${out.amplitudeCm.toFixed(2)} cm, tần số f = ${out.frequencyHz.toFixed(2)} Hz.`,
          formulaLatex: `u_O(t) = A\\cos(\\omega t + \\varphi_0) = ${out.amplitudeCm.toFixed(2)}\\cos(${out.angularFrequencyRadPerS.toFixed(2)}t + ${out.initialPhaseRad.toFixed(2)})\\text{ (cm)}`,
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Tính chu kỳ T, tần số góc ω, bước sóng λ và số sóng k',
          contentVi: `Chu kỳ T = 1/f = ${out.periodSec.toFixed(3)} s. Bước sóng λ là quãng đường sóng truyền đi trong một chu kỳ T:`,
          formulaLatex: `\\lambda = v T = \\frac{v}{f} = \\frac{${out.waveSpeedMps.toFixed(2)}}{${out.frequencyHz.toFixed(2)}} = ${out.wavelengthMeters.toFixed(3)}\\text{ m},\\quad k = \\frac{2\\pi}{\\lambda} = ${out.waveNumberRadPerM.toFixed(3)}\\text{ rad/m}`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Thiết lập phương trình sóng tổng quát u(x, t)',
          contentVi: `Do sóng truyền từ nguồn O đến tọa độ x mất thời gian trễ Δt = x/v, pha dao động tại M(x) trễ hơn (hoặc sớm hơn nếu truyền theo -Ox) một lượng kx = 2πx/λ:`,
          formulaLatex: `u(x, t) = A\\cos\\left(\\omega t ${signSymbol} \\frac{2\\pi x}{\\lambda} + \\varphi_0\\right) \\implies ${out.waveEquationStringVi}`,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Tính li độ tức thời tại nguồn O và hai điểm khảo sát M₁, M₂',
          contentVi: `Tại thời điểm t = ${out.evaluatedTimeSec.toFixed(3)} s, thay tọa độ x₁ = ${out.point1XMeters.toFixed(2)} m và x₂ = ${out.point2XMeters.toFixed(2)} m vào phương trình sóng:`,
          formulaLatex: `u(0, t) = ${out.uSourceCm.toFixed(2)}\\text{ cm},\\quad u(x_1, t) = ${out.uPoint1Cm.toFixed(2)}\\text{ cm},\\quad u(x_2, t) = ${out.uPoint2Cm.toFixed(2)}\\text{ cm}`,
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Tính độ lệch pha Δφ giữa hai điểm M₁(x₁) và M₂(x₂)',
          contentVi: `Khoảng cách giữa hai điểm trên phương truyền sóng là Δd = |x₂ - x₁| = ${out.distanceBetweenPointsMeters.toFixed(3)} m. Độ lệch pha giữa chúng:`,
          formulaLatex: `\\Delta\\varphi = \\frac{2\\pi |x_2 - x_1|}{\\lambda} = \\frac{2\\pi \\times ${out.distanceBetweenPointsMeters.toFixed(3)}}{${out.wavelengthMeters.toFixed(3)}} = ${out.phaseDifferencePiMultiple.toFixed(3)}\\pi\\text{ rad} \\ (${out.phaseRelationLabelVi})`,
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Tính vận tốc và gia tốc dao động của phần tử môi trường tại M₁',
          contentVi: `Đạo hàm li độ u(x, t) theo thời gian t tại vị trí cố định x₁ = ${out.point1XMeters.toFixed(2)} m cho vận tốc và gia tốc dao động của phần tử:`,
          formulaLatex: `v_u(x_1, t) = \\frac{\\partial u}{\\partial t} = -\\omega A\\sin(\\omega t ${signSymbol} kx_1 + \\varphi_0) = ${out.vOscPoint1CmPerS.toFixed(2)}\\text{ cm/s},\\quad a_u(x_1, t) = -\\omega^2 u = ${out.aOscPoint1CmPerS2.toFixed(1)}\\text{ cm/s}^2`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Phân biệt tốc độ dao động cực đại v_{u,max} và tốc độ truyền sóng v',
          contentVi: `Tốc độ dao động cực đại của phần tử môi trường là v_{u,max} = ωA, hoàn toàn khác bản chất với tốc độ truyền sóng v = λf:`,
          formulaLatex: `v_{u,\\max} = \\omega A = ${out.maxParticleVelocityMps.toFixed(3)}\\text{ m/s}\\ (${out.maxParticleVelocityCmPerS.toFixed(1)}\\text{ cm/s}) \\ne v = \\lambda f = ${out.waveSpeedMps.toFixed(3)}\\text{ m/s},\\quad \\frac{v_{u,\\max}}{v} = \\frac{2\\pi A}{\\lambda} = ${out.particleToWaveSpeedRatio.toFixed(3)}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kiểm tra tính tuần hoàn không gian (λ) và tuần hoàn thời gian (T)',
          contentVi: `Hai điểm gần nhất cùng pha cách nhau λ = ${out.nearestInPhaseDistanceMeters.toFixed(3)} m; hai điểm gần nhất ngược pha cách nhau λ/2 = ${out.nearestAntiPhaseDistanceMeters.toFixed(3)} m.`,
          formulaLatex: `\\Delta d_{\\text{cùng pha, min}} = \\lambda = ${out.nearestInPhaseDistanceMeters.toFixed(3)}\\text{ m},\\quad \\Delta d_{\\text{ngược pha, min}} = \\frac{\\lambda}{2} = ${out.nearestAntiPhaseDistanceMeters.toFixed(3)}\\text{ m}`,
        },
      ],
      commonMistakes: [
        {
          id: 'mw_prop_mistake_speed_confusion',
          mistakeTitleVi: 'Đồng nhất tốc độ truyền sóng v = λf với vận tốc dao động của phần tử v_u = ∂u/∂t',
          whyWrongVi:
            'Tốc độ truyền sóng v là tốc độ lan truyền pha dao động dọc theo phương truyền (hằng số trong môi trường đồng tính), còn phần tử môi trường chỉ dao động điều hòa quanh vị trí cân bằng với tốc độ cực đại ωA.',
          correctPrincipleVi:
            'Luôn dùng v = λf cho sự truyền pha sóng và v_{u,max} = ωA = 2πfA cho dao động của phần tử vật chất.',
        },
        {
          id: 'mw_prop_mistake_unit_mismatch',
          mistakeTitleVi: 'Không đồng nhất đơn vị của tọa độ x và bước sóng λ trong biểu thức kx = 2πx/λ',
          whyWrongVi:
            'Trong đề thi THPTQG, li độ u và biên độ A thường tính bằng cm nhưng tọa độ x và bước sóng λ tính bằng m. Nếu lấy A (cm) nhân trực tiếp hoặc trộn cm với m trong 2πx/λ sẽ sai kết quả.',
          correctPrincipleVi:
            'Đảm bảo x và λ cùng đơn vị (cùng là m hoặc cùng là cm) khi tính Δφ = 2πΔd/λ.',
        },
      ],
    };
  }

  if (moduleId === 'problem_g11_wave_interference') {
    const out =
      params.interference ??
      solveProblemWaveInterference({
        sourceSeparationCm: 16,
        frequencyHz: 10,
        waveSpeedCmPerS: 40,
        amplitude1Cm: 2,
        amplitude2Cm: 2,
        initialPhase1Deg: 0,
        initialPhase2Deg: 0,
        isCoherent: true,
        pointXCm: 3,
        pointYCm: 8,
        evaluatedTimeSec: 0.1,
      });

    return {
      moduleId,
      problemTitleVi:
        'Phương pháp giải bài toán Giao thoa sóng cơ từ hai nguồn kết hợp tổng quát',
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Kiểm tra điều kiện kết hợp và chế độ pha của hai nguồn S₁, S₂',
          contentVi: `${out.isCoherent ? 'Hai nguồn S₁, S₂ là hai nguồn kết hợp (cùng tần số f và độ lệch pha ban đầu không đổi theo thời gian).' : 'Hai nguồn KHÔNG kết hợp nên không tạo được hệ vân giao thoa dừng ổn định.'} Chế độ pha nguồn: ${out.sourcePhaseRegimeLabelVi}.`,
          formulaLatex: `\\Delta\\varphi_0 = \\varphi_2 - \\varphi_1 = ${out.sourcePhaseDiffDeg.toFixed(1)}^\\circ = ${(out.sourcePhaseDiffRad / Math.PI).toFixed(2)}\\pi\\text{ rad}`,
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Tính bước sóng λ và tần số góc ω',
          contentVi: `Với tần số f = ${out.frequencyHz.toFixed(2)} Hz và tốc độ truyền sóng v = ${out.waveSpeedCmPerS.toFixed(1)} cm/s:`,
          formulaLatex: `\\lambda = \\frac{v}{f} = \\frac{${out.waveSpeedCmPerS.toFixed(1)}}{${out.frequencyHz.toFixed(2)}} = ${out.wavelengthCm.toFixed(2)}\\text{ cm},\\quad \\omega = 2\\pi f = ${out.angularFrequencyRadPerS.toFixed(2)}\\text{ rad/s}`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Xác định khoảng cách d₁, d₂ từ hai nguồn tới điểm khảo sát M(x_M, y_M)',
          contentVi: `Hai nguồn đặt tại S₁(-d/2, 0) và S₂(+d/2, 0) với d = ${out.sourceSeparationCm.toFixed(1)} cm. Tại M(${out.pointXCm.toFixed(1)} cm, ${out.pointYCm.toFixed(1)} cm):`,
          formulaLatex: `d_1 = \\sqrt{\\left(x_M + \\frac{d}{2}\\right)^2 + y_M^2} = ${out.d1Cm.toFixed(2)}\\text{ cm},\\quad d_2 = \\sqrt{\\left(x_M - \\frac{d}{2}\\right)^2 + y_M^2} = ${out.d2Cm.toFixed(2)}\\text{ cm}`,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Tính hiệu đường đi Δd và độ lệch pha tổng hợp Δφ tại M',
          contentVi: `Hiệu đường đi có dấu Δd = d₂ - d₁ = ${out.signedPathDifferenceCm.toFixed(2)} cm (|Δd|/λ = ${(out.absPathDifferenceCm / out.wavelengthCm).toFixed(2)}). Độ lệch pha giữa hai sóng tới tại M:`,
          formulaLatex: `\\Delta\\varphi = \\frac{2\\pi(d_2 - d_1)}{\\lambda} - (\\varphi_2 - \\varphi_1) = ${out.totalPhaseDifferencePiMultiple.toFixed(3)}\\pi\\text{ rad}`,
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Tính biên độ dao động tổng hợp A_M theo công thức chồng chất tổng quát',
          contentVi: `Áp dụng công thức tổng hợp hai dao động điều hòa cùng tần số tại điểm M với biên độ thành phần A₁ = ${out.amplitude1Cm.toFixed(2)} cm, A₂ = ${out.amplitude2Cm.toFixed(2)} cm:`,
          formulaLatex: `A_M = \\sqrt{A_1^2 + A_2^2 + 2A_1 A_2\\cos(\\Delta\\varphi)} = ${out.resultantAmplitudeCm.toFixed(2)}\\text{ cm}\\quad (A_{\\max} = ${out.maxPossibleAmplitudeCm.toFixed(2)}\\text{ cm},\\ A_{\\min} = ${out.minPossibleAmplitudeCm.toFixed(2)}\\text{ cm})`,
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Kết luận tính chất cực đại / cực tiểu tại điểm M và trên đường trung trực',
          contentVi: `Tại điểm M: ${out.pointInterferenceLabelVi}. Trên đường trung trực (d₁ = d₂ ⇒ Δd = 0): ${out.perpendicularBisectorTypeVi} với biên độ A_TT = ${out.perpendicularBisectorAmplitudeCm.toFixed(2)} cm.`,
          formulaLatex: `\\text{Trung trực } (\\Delta d = 0):\\ A_{\\text{TT}} = \\sqrt{A_1^2 + A_2^2 + 2A_1 A_2\\cos(\\Delta\\varphi_0)} = ${out.perpendicularBisectorAmplitudeCm.toFixed(2)}\\text{ cm}`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Thiết lập điều kiện bậc k để đếm số vân cực đại và cực tiểu trên đoạn S₁S₂',
          contentVi: `Trên đoạn thẳng nối hai nguồn (không kể S₁, S₂) có -d < Δd < d. Thay điều kiện Δφ = 2kπ (cực đại) và Δφ = (2k+1)π (cực tiểu):`,
          formulaLatex: `-\\frac{d}{\\lambda} - \\frac{\\Delta\\varphi_0}{2\\pi} < k_{\\text{cđ}} < \\frac{d}{\\lambda} - \\frac{\\Delta\\varphi_0}{2\\pi},\\quad -\\frac{d}{\\lambda} - \\frac{1}{2} - \\frac{\\Delta\\varphi_0}{2\\pi} < k_{\\text{ct}} < \\frac{d}{\\lambda} - \\frac{1}{2} - \\frac{\\Delta\\varphi_0}{2\\pi}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Kết quả tổng số đường cực đại và cực tiểu cắt đoạn S₁S₂',
          contentVi: `Với d/λ = ${(out.sourceSeparationCm / out.wavelengthCm).toFixed(2)} và Δφ₀ = ${out.sourcePhaseDiffDeg.toFixed(0)}°, số vân giao thoa trên đoạn mở S₁S₂ là:`,
          formulaLatex: `N_{\\text{cực đại}} = ${out.totalConstructiveLinesOnSegment}\\text{ vân},\\quad N_{\\text{cực tiểu}} = ${out.totalDestructiveLinesOnSegment}\\text{ vân}`,
        },
      ],
      commonMistakes: [
        {
          id: 'mw_int_mistake_antiphase_shortcut',
          mistakeTitleVi: 'Áp dụng công thức Δd = kλ cho cực đại của hai nguồn ngược pha hoặc lệch pha bất kỳ',
          whyWrongVi:
            'Công thức Δd = kλ chỉ đúng cho cực đại khi hai nguồn CÙNG PHA (Δφ₀ = 0). Khi hai nguồn ngược pha (Δφ₀ = π), điều kiện cực đại và cực tiểu đổi chỗ cho nhau!',
          correctPrincipleVi:
            'Luôn xuất phát từ độ lệch pha tổng quát Δφ = 2π(d₂ - d₁)/λ - Δφ₀ = 2kπ (cực đại) hoặc (2k + 1)π (cực tiểu).',
        },
        {
          id: 'mw_int_mistake_unequal_amplitude_zero',
          mistakeTitleVi: 'Cho rằng tại vân cực tiểu giao thoa biên độ luôn bằng 0 ngay cả khi A₁ ≠ A₂',
          whyWrongVi:
            'Khi hai sóng tới ngược pha nhau nhưng có biên độ khác nhau (A₁ ≠ A₂), chúng không triệt tiêu hoàn toàn mà còn dư biên độ A_min = |A₁ - A₂| > 0.',
          correctPrincipleVi:
            'Biên độ cực tiểu là A_min = |A₁ - A₂|, chỉ bằng 0 khi hai sóng thành phần tại M có cùng biên độ (A₁ = A₂).',
        },
      ],
    };
  }

  if (moduleId === 'problem_g11_standing_waves') {
    const out =
      params.standingWave ??
      solveProblemStandingWaves({
        lengthMeters: 1.2,
        boundaryMode: 'string_both_fixed',
        modeIndexN: 3,
        incidentAmplitudeCm: 2,
        useStringTensionModel: false,
        tensionNewton: 36,
        linearMassDensityKgPerM: 0.01,
        directWaveSpeedMps: 60,
        evaluatedTimeSec: 0,
      });

    const conditionFormula =
      out.boundaryMode === 'pipe_open_closed'
        ? `L = (2n - 1)\\frac{\\lambda_n}{4} \\implies \\lambda_n = \\frac{4L}{2n - 1}`
        : `L = n\\frac{\\lambda_n}{2} \\implies \\lambda_n = \\frac{2L}{n}`;

    return {
      moduleId,
      problemTitleVi:
        'Phương pháp giải bài toán Sóng dừng trên dây đàn hồi và trong cột khí',
      steps: [
        {
          stepNumber: 1,
          titleVi: 'Bước 1 — Xác định điều kiện biên (hai đầu cố định, hai đầu hở, hoặc một kín – một hở)',
          contentVi: `Hệ đang xét có chiều dài L = ${out.lengthMeters.toFixed(2)} m với điều kiện biên: ${out.boundaryModeLabelVi}. Chế độ cộng hưởng hiện tại: ${out.harmonicDescriptionVi}.`,
          formulaLatex: conditionFormula,
        },
        {
          stepNumber: 2,
          titleVi: 'Bước 2 — Xác định tốc độ truyền sóng v trên dây hoặc trong cột khí',
          contentVi: out.useStringTensionModel
            ? `Tính tốc độ truyền sóng ngang trên dây từ lực căng T = ${out.tensionNewton.toFixed(1)} N và khối lượng riêng dài μ = ${out.linearMassDensityKgPerM.toFixed(4)} kg/m:`
            : `Tốc độ truyền sóng trong môi trường được xác định trực tiếp là v = ${out.waveSpeedMps.toFixed(2)} m/s:`,
          formulaLatex: out.useStringTensionModel
            ? `v = \\sqrt{\\frac{T}{\\mu}} = \\sqrt{\\frac{${out.tensionNewton.toFixed(1)}}{${out.linearMassDensityKgPerM.toFixed(4)}}} = ${out.waveSpeedMps.toFixed(2)}\\text{ m/s}`
            : `v = ${out.waveSpeedMps.toFixed(2)}\\text{ m/s}`,
        },
        {
          stepNumber: 3,
          titleVi: 'Bước 3 — Tổng hợp sóng tới và sóng phản xạ để lập phương trình sóng dừng',
          contentVi: `Sự chồng chất của sóng tới và sóng phản xạ cùng biên độ A = ${out.incidentAmplitudeCm.toFixed(2)} cm tạo ra phương trình sóng dừng tách biến không gian x và thời gian t:`,
          formulaLatex: out.standingWaveEquationVi,
        },
        {
          stepNumber: 4,
          titleVi: 'Bước 4 — Tính bước sóng cộng hưởng λ_n của chế độ n hiện tại',
          contentVi: `Với chiều dài L = ${out.lengthMeters.toFixed(2)} m và chỉ số chế độ n = ${out.modeIndexN} (bậc họa âm m = ${out.harmonicNumberM}):`,
          formulaLatex: `\\lambda_{${out.modeIndexN}} = ${out.wavelengthMeters.toFixed(4)}\\text{ m}`,
        },
        {
          stepNumber: 5,
          titleVi: 'Bước 5 — Tính tần số âm cơ bản f₁ và tần số cộng hưởng f_n',
          contentVi: `Tần số cơ bản ứng với n = 1 là f₁ = ${out.fundamentalFrequencyHz.toFixed(2)} Hz. Tần số cộng hưởng hiện tại:`,
          formulaLatex: `f = m f_1 = ${out.harmonicNumberM} \\times ${out.fundamentalFrequencyHz.toFixed(2)} = ${out.resonantFrequencyHz.toFixed(2)}\\text{ Hz}`,
        },
        {
          stepNumber: 6,
          titleVi: 'Bước 6 — Đếm số nút sóng, số bụng sóng và khoảng cách đặc trưng',
          contentVi: `Khoảng cách giữa hai nút liên tiếp (hoặc hai bụng liên tiếp) là λ/2; giữa một nút và một bụng kế tiếp là λ/4:`,
          formulaLatex: `N_{\\text{nút}} = ${out.nodesCount},\\quad N_{\\text{bụng}} = ${out.antinodesCount},\\quad \\Delta x_{\\text{nút-nút}} = \\frac{\\lambda}{2} = ${out.nodeToNodeDistanceMeters.toFixed(3)}\\text{ m},\\quad \\Delta x_{\\text{nút-bụng}} = \\frac{\\lambda}{4} = ${out.nodeToAntinodeDistanceMeters.toFixed(3)}\\text{ m}`,
        },
        {
          stepNumber: 7,
          titleVi: 'Bước 7 — Xác định biên độ dao động tại điểm bụng và điểm bất kỳ cách nút đoạn d',
          contentVi: `Biên độ tại bụng sóng bằng 2 lần biên độ sóng tới: A_bụng = 2A = ${out.antinodeMaxAmplitudeCm.toFixed(2)} cm. Tại điểm M cách một nút sóng khoảng d:`,
          formulaLatex: `A_M(d) = 2A\\left|\\sin\\left(\\frac{2\\pi d}{\\lambda}\\right)\\right| = ${out.antinodeMaxAmplitudeCm.toFixed(2)}\\left|\\sin\\left(\\frac{2\\pi d}{${out.wavelengthMeters.toFixed(3)}}\\right)\\right|\\text{ (cm)}`,
        },
        {
          stepNumber: 8,
          titleVi: 'Bước 8 — Nhận xét quan hệ pha giữa các bó sóng trong sóng dừng',
          contentVi: `Khác với sóng chạy, trong sóng dừng mọi điểm trong cùng một bó sóng luôn dao động CÙNG PHA với nhau, còn hai điểm thuộc hai bó sóng liền kề (ở hai phía một nút) luôn dao động NGƯỢC PHA nhau.`,
          formulaLatex: `\\Delta\\varphi_{\\text{cùng bó}} = 0,\\quad \\Delta\\varphi_{\\text{hai bó kề nhau}} = \\pi\\text{ rad}`,
        },
      ],
      commonMistakes: [
        {
          id: 'mw_sw_mistake_open_closed_even_harmonics',
          mistakeTitleVi: 'Dùng công thức L = nλ/2 cho ống khí một đầu kín – một đầu hở',
          whyWrongVi:
            'Ống khí một đầu kín – một đầu hở có một đầu là nút và một đầu là bụng nên chiều dài ống phải là số lẻ lần λ/4: L = (2n - 1)λ/4, chỉ tạo được các họa âm bậc lẻ (1, 3, 5, ...).',
          correctPrincipleVi:
            'Phân biệt rõ: Hai đầu giống nhau (cố định-cố định hoặc hở-hở) dùng L = nλ/2; hai đầu khác nhau (kín-hở hoặc cố định-tự do) dùng L = (2n - 1)λ/4.',
        },
        {
          id: 'mw_sw_mistake_traveling_phase_formula',
          mistakeTitleVi: 'Áp dụng công thức lệch pha sóng chạy Δφ = 2πΔx/λ cho hai điểm trên dây có sóng dừng',
          whyWrongVi:
            'Trong sóng dừng không có sự truyền pha liên tục theo tọa độ x; dấu của hàm không gian sin(kx) chỉ giữ nguyên trong từng bó sóng và đổi dấu khi đi qua mỗi nút sóng.',
          correctPrincipleVi:
            'Hai điểm trong sóng dừng chỉ có thể cùng pha (cùng bó, hoặc hai bó cùng chẵn / cùng lẻ) hoặc ngược pha (một bó chẵn, một bó lẻ).',
        },
      ],
    };
  }

  // Module 4: problem_g11_sound_waves_acoustic_resonance
  const out =
    params.soundWave ??
    solveProblemSoundWavesResonance({
      medium: 'air',
      airTemperatureCelsius: 20,
      frequencyHz: 680,
      sourcePowerWatts: 0.1256637,
      distance1Meters: 10,
      distance2Meters: 100,
      tubeBoundaryCondition: 'pipe_open_closed',
      tubeLengthMeters: 0.75,
      modeIndexN: 1,
    });

  return {
    moduleId,
    problemTitleVi:
      'Phương pháp giải bài toán Sóng âm, cường độ âm, mức cường độ âm (dB) và cộng hưởng âm',
    steps: [
      {
        stepNumber: 1,
        titleVi: 'Bước 1 — Kiểm tra môi trường truyền âm và phân loại dải tần số âm',
        contentVi: `Môi trường: ${out.mediumLabelVi}. Tần số nguồn f = ${out.frequencyHz.toFixed(1)} Hz thuộc dải: ${out.frequencyBandLabelVi}.`,
        formulaLatex: out.canPropagate
          ? `v = ${out.waveSpeedMps.toFixed(1)}\\text{ m/s},\\quad \\lambda = \\frac{v}{f} = \\frac{${out.waveSpeedMps.toFixed(1)}}{${out.frequencyHz.toFixed(1)}} = ${out.wavelengthMeters.toFixed(4)}\\text{ m}`
          : `v = 0\\text{ m/s (Sóng âm không truyền được trong chân không)}`,
      },
      {
        stepNumber: 2,
        titleVi: 'Bước 2 — Tính cường độ âm I₁, I₂ từ nguồn điểm đẳng hướng theo quy luật nghịch đảo bình phương',
        contentVi: `Với nguồn điểm công suất P = ${out.sourcePowerWatts.toExponential(3)} W phát âm đẳng hướng ra mặt cầu diện tích S = 4πr² tại r₁ = ${out.distance1Meters.toFixed(1)} m và r₂ = ${out.distance2Meters.toFixed(1)} m:`,
        formulaLatex: `I(r) = \\frac{P}{4\\pi r^2} \\implies I_1 = ${out.intensity1Wm2.toExponential(3)}\\text{ W/m}^2,\\quad I_2 = ${out.intensity2Wm2.toExponential(3)}\\text{ W/m}^2`,
      },
      {
        stepNumber: 3,
        titleVi: 'Bước 3 — Tính mức cường độ âm L₁, L₂ theo đơn vị decibel (dB)',
        contentVi: `So sánh cường độ âm I với cường độ âm chuẩn I₀ = 10⁻¹² W/m² theo thang logarit cơ số 10:`,
        formulaLatex: `L(\\text{dB}) = 10\\log_{10}\\left(\\frac{I}{I_0}\\right) \\implies L_1 = ${out.level1Db.toFixed(2)}\\text{ dB},\\quad L_2 = ${out.level2Db.toFixed(2)}\\text{ dB}`,
      },
      {
        stepNumber: 4,
        titleVi: 'Bước 4 — Thiết lập công thức hiệu mức cường độ âm ΔL = L₂ - L₁ giữa hai khoảng cách',
        contentVi: `Tỉ số cường độ âm I₁/I₂ = (r₂/r₁)² = ${out.intensityRatioI1OverI2.toFixed(2)}. Hiệu mức cường độ âm khi đi từ r₁ đến r₂:`,
        formulaLatex: `L_2 - L_1 = 10\\log_{10}\\left(\\frac{I_2}{I_1}\\right) = 20\\log_{10}\\left(\\frac{r_1}{r_2}\\right) = ${out.levelDifferenceDb.toFixed(2)}\\text{ dB}`,
      },
      {
        stepNumber: 5,
        titleVi: 'Bước 5 — Phân tích điều kiện cộng hưởng âm trong ống khí chiều dài L',
        contentVi: `Xét cột khí dài L = ${out.tubeLengthMeters.toFixed(2)} m với điều kiện biên: ${out.tubeBoundaryLabelVi}:`,
        formulaLatex:
          out.tubeBoundaryCondition === 'pipe_open_closed'
            ? `L = (2n - 1)\\frac{\\lambda_n}{4} \\implies f_n = (2n - 1)\\frac{v}{4L}\\quad (n = 1, 2, 3, \\dots)`
            : `L = n\\frac{\\lambda_n}{2} \\implies f_n = n\\frac{v}{2L}\\quad (n = 1, 2, 3, \\dots)`,
      },
      {
        stepNumber: 6,
        titleVi: 'Bước 6 — Tính tần số âm cơ bản f₁ và tần số cộng hưởng của ống khí ở chế độ n',
        contentVi: `Tại chỉ số chế độ n = ${out.modeIndexN} (bậc họa âm m = ${out.harmonicMultipleM}):`,
        formulaLatex: `f_1 = ${out.fundamentalFrequencyHz.toFixed(2)}\\text{ Hz},\\quad f_{${out.modeIndexN}} = ${out.harmonicMultipleM} f_1 = ${out.resonantFrequencyHz.toFixed(2)}\\text{ Hz},\\quad \\lambda_{${out.modeIndexN}} = ${out.resonantWavelengthMeters.toFixed(3)}\\text{ m}`,
      },
      {
        stepNumber: 7,
        titleVi: 'Bước 7 — Liệt kê 5 tần số họa âm cộng hưởng đầu tiên của cột khí',
        contentVi: `Dãy 5 tần số cộng hưởng đầu tiên của ống khí trong môi trường hiện tại là:`,
        formulaLatex: `\\{f\\} = \\{${out.firstFiveHarmonicsHz.map((f) => f.toFixed(1)).join(';\\ ')}\\}\\text{ Hz}`,
      },
      {
        stepNumber: 8,
        titleVi: 'Bước 8 — Kiểm tra quy luật biến thiên khi sóng âm đổi môi trường truyền',
        contentVi: `Khi sóng âm truyền từ môi trường này sang môi trường khác, tần số f không đổi, còn bước sóng λ = v/f tỉ lệ thuận với tốc độ truyền âm v của môi trường (v_thép > v_nước > v_không khí; trong chân không v = 0).`,
        formulaLatex: `f = \\text{const} \\implies \\frac{\\lambda_2}{\\lambda_1} = \\frac{v_2}{v_1}`,
      },
    ],
    commonMistakes: [
      {
        id: 'mw_snd_mistake_linear_db',
        mistakeTitleVi: 'Cộng hoặc chia tuyến tính mức cường độ âm L (dB) theo khoảng cách hoặc số nguồn âm',
        whyWrongVi:
          'Mức cường độ âm L = 10 log₁₀(I/I₀) là hàm logarit. Khi cường độ âm tăng gấp đôi (2 nguồn giống nhau) thì L chỉ tăng thêm 10 log₁₀(2) ≈ 3,01 dB chứ không tăng gấp đôi; khi khoảng cách tăng gấp 10 lần thì L giảm 20 dB chứ không chia 10.',
        correctPrincipleVi:
          'Luôn quy đổi về cường độ âm I (W/m²) trước khi cộng công suất hoặc dùng công thức L₂ - L₁ = 10 log₁₀(I₂/I₁) = 20 log₁₀(r₁/r₂).',
      },
      {
        id: 'mw_snd_mistake_natural_log',
        mistakeTitleVi: 'Dùng logarit tự nhiên ln(x) thay vì logarit thập phân log₁₀(x) khi tính decibel',
        whyWrongVi:
          'Trong JavaScript/máy tính, hàm Math.log(x) là ln(x). Nếu không chia cho ln(10) hoặc dùng Math.log10(x) thì giá trị dB bị sai lệch 2,3026 lần.',
        correctPrincipleVi:
          'Luôn dùng logarit cơ số 10: L(dB) = 10 · log₁₀(I / I₀) với I₀ = 10⁻¹² W/m².',
      },
    ],
  };
}




