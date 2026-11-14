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
