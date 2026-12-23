import { Paint } from '../events';
import { Surface } from '../level';
import { DODGE } from '../tuning/player';

/** Fixed simulation step duration in seconds (60 Hz). */
export const LOCOMOTION_STEP_S = 1 / 60;

/** Input buffer lifetime in fixed steps (~133 ms at 60 Hz). */
export const DODGE_BUFFER_STEPS = 8;

/** Named surface traction categories for pure locomotion tests and runtime tuning. */
export type SurfaceKind = 'concrete' | 'wet_asphalt' | 'cyan_paint' | 'ferrofluid';

export interface SurfaceTraction {
  readonly speedMult: number;
  readonly accelMult: number;
  readonly decelMult: number;
}

export const SURFACE_TRACTION = {
  concrete: { speedMult: 1, accelMult: 1, decelMult: 1 },
  wet_asphalt: { speedMult: 1, accelMult: 0.96, decelMult: 0.78 },
  cyan_paint: { speedMult: 1.25, accelMult: 1.2, decelMult: 1 },
  ferrofluid: { speedMult: 0.68, accelMult: 0.65, decelMult: 1.25 },
} as const satisfies Record<SurfaceKind, SurfaceTraction>;

/** Tunable locomotion constants matching the hero movement design. */
export const LOCOMOTION_TUNING = {
  baseSpeed: 7.8,
  /** Share of target top speed reached on step 1 from rest (>= 55%). */
  startSnapShare: 0.58,
  /** Steps required to reach 100% top speed from rest on concrete. */
  accelSteps: 3,
  /** Steps required to come to a full stop from top speed on dry concrete. */
  decelSteps: 3,
  /** Velocity magnitude below which ground speed snaps cleanly to zero. */
  stopEpsilon: 0.05,
  /** Braking multiplier applied during sharp reversals (> 90 deg). */
  pivotBrakeMult: 2.2,
  /** Maximum angle (rad) treated as a zero-penalty speed-preserving micro-turn (35 deg). */
  microTurnMaxRad: (35 * Math.PI) / 180,
  /** Minimum speed retention fraction across smooth turns (< 90 deg). */
  turnSpeedRetention: 0.94,
  /** Angular turn rate in rad/s for direction rotation. */
  turnRateRadPerSec: 42,
  /** Maximum lateral corner-glide positional nudge in metres per step. */
  cornerGlideNudge: 0.14,
  /** Maximum corner clip depth in metres eligible for automatic corner-glide. */
  cornerGlideMaxOverlap: 0.25,
  /** Distance in metres between alternating footstep triggers. */
  strideDistance: 0.95,
  dodgeBufferSteps: DODGE_BUFFER_STEPS,
  surfaces: SURFACE_TRACTION,
} as const;

export type FootSide = 'l' | 'r';

export interface Velocity2D {
  readonly vx: number;
  readonly vz: number;
}

export interface CornerGlideResult {
  readonly active: boolean;
  readonly nudgeX: number;
  readonly nudgeZ: number;
  readonly vx: number;
  readonly vz: number;
  readonly clipDepth: number;
}

export interface DodgeBufferResult {
  readonly triggerDodge: boolean;
  readonly cancelAttack: boolean;
  readonly bufferSteps: number;
}

export interface StrideStepResult {
  readonly triggered: boolean;
  readonly foot: FootSide | null;
  readonly nextFoot: FootSide;
  readonly strideAccum: number;
}

/**
 * Resolves a level cell surface id, floor paint id, and ferrofluid zone flag to a
 * locomotion surface category.
 */
export function resolveLocomotionSurface(
  surface: number,
  paint: number,
  isFerrofluidZone = false,
): SurfaceKind {
  if ((isFerrofluidZone && surface === Surface.FLOODED) || paint === Paint.OCHRE) {
    return 'ferrofluid';
  }
  if (paint === Paint.CYAN) {
    return 'cyan_paint';
  }
  if (surface === Surface.ASPHALT) {
    return 'wet_asphalt';
  }
  return 'concrete';
}

/** Returns the `SurfaceTraction` profile for a cell surface and paint state. */
export function getSurfaceTraction(
  surface: number,
  paint: number,
  isFerrofluidZone = false,
): SurfaceTraction {
  return SURFACE_TRACTION[resolveLocomotionSurface(surface, paint, isFerrofluidZone)];
}

function rotateUnit2D(ux: number, uz: number, tx: number, tz: number, maxRad: number): [number, number] {
  const dot = Math.max(-1, Math.min(1, ux * tx + uz * tz));
  const angle = Math.acos(dot);
  if (angle <= maxRad || angle < 1e-6) {
    return [tx, tz];
  }
  const cross = ux * tz - uz * tx;
  const stepAngle = cross >= 0 ? maxRad : -maxRad;
  const c = Math.cos(stepAngle);
  const s = Math.sin(stepAngle);
  const rx = ux * c - uz * s;
  const rz = ux * s + uz * c;
  const len = Math.hypot(rx, rz) || 1;
  return [rx / len, rz / len];
}

/**
 * Advances ground velocity for one fixed simulation step using asymmetric start/stop ramps,
 * speed-preserving micro-turns (< 35 deg), smooth directional turns (< 90 deg), and crisp
 * pivot braking (> 90 deg).
 */
export function stepVelocityRamp(
  vx: number,
  vz: number,
  wishX: number,
  wishZ: number,
  maxSpeed: number,
  traction: SurfaceTraction = SURFACE_TRACTION.concrete,
  dtS: number = LOCOMOTION_STEP_S,
): Velocity2D {
  if (!Number.isFinite(dtS) || dtS <= 0) {
    return { vx, vz };
  }
  const effectiveMax = Math.max(0, maxSpeed) * traction.speedMult;
  if (effectiveMax <= 0) {
    return { vx: 0, vz: 0 };
  }

  const stepScale = dtS / LOCOMOTION_STEP_S;
  const curSpeed = Math.hypot(vx, vz);
  const wishLen = Math.hypot(wishX, wishZ);

  // No movement intent: zero-overshoot deceleration with dry-floor snap below stopEpsilon.
  if (wishLen <= 1e-4) {
    if (curSpeed <= LOCOMOTION_TUNING.stopEpsilon) {
      return { vx: 0, vz: 0 };
    }
    const decelRate = (effectiveMax / LOCOMOTION_TUNING.decelSteps) * traction.decelMult * stepScale;
    const nextSpeed = curSpeed - decelRate;
    if (nextSpeed <= LOCOMOTION_TUNING.stopEpsilon) {
      return { vx: 0, vz: 0 };
    }
    const ratio = nextSpeed / curSpeed;
    return { vx: vx * ratio, vz: vz * ratio };
  }

  const dirX = wishX / wishLen;
  const dirZ = wishZ / wishLen;
  const inputMag = Math.min(1, wishLen);
  const targetSpeed = effectiveMax * inputMag;
  const startBurstSpeed = Math.min(
    targetSpeed,
    targetSpeed *
      LOCOMOTION_TUNING.startSnapShare *
      Math.min(1.25, traction.accelMult) *
      Math.min(1, stepScale),
  );
  const accelDelta = (targetSpeed / LOCOMOTION_TUNING.accelSteps) * traction.accelMult * stepScale;

  // Starting from rest or near-rest: immediate step-1 burst.
  if (curSpeed < LOCOMOTION_TUNING.stopEpsilon) {
    const nextSpeed = Math.max(startBurstSpeed, Math.min(targetSpeed, accelDelta));
    return { vx: dirX * nextSpeed, vz: dirZ * nextSpeed };
  }

  const curDirX = vx / curSpeed;
  const curDirZ = vz / curSpeed;
  const dot = Math.max(-1, Math.min(1, curDirX * dirX + curDirZ * dirZ));
  const turnAngle = Math.acos(dot);

  // Sharp reversal (> 90 deg): brake aggressively along velocity, then snap into new heading.
  if (dot < 0) {
    const brakeRate =
      (effectiveMax / LOCOMOTION_TUNING.decelSteps) *
      traction.decelMult *
      LOCOMOTION_TUNING.pivotBrakeMult *
      stepScale;
    if (curSpeed > brakeRate + LOCOMOTION_TUNING.stopEpsilon) {
      const remSpeed = curSpeed - brakeRate;
      const ratio = remSpeed / curSpeed;
      return { vx: vx * ratio, vz: vz * ratio };
    }
    const usedFrac = brakeRate > 1e-6 ? Math.min(1, curSpeed / brakeRate) : 1;
    const remainFrac = Math.max(0, 1 - usedFrac);
    const pivotSpeed = remainFrac > 1e-4 ? startBurstSpeed * remainFrac : 0;
    return { vx: dirX * pivotSpeed, vz: dirZ * pivotSpeed };
  }

  // Forward / lateral turn (< 90 deg): rotate heading and preserve momentum.
  const maxTurn = LOCOMOTION_TUNING.turnRateRadPerSec * dtS;
  const [nextDirX, nextDirZ] = rotateUnit2D(curDirX, curDirZ, dirX, dirZ, maxTurn);

  let nextSpeed: number;
  if (curSpeed <= targetSpeed) {
    const retainedFloor =
      turnAngle <= LOCOMOTION_TUNING.microTurnMaxRad
        ? curSpeed
        : curSpeed * LOCOMOTION_TUNING.turnSpeedRetention;
    const ramped = Math.min(targetSpeed, curSpeed + accelDelta);
    nextSpeed = Math.min(targetSpeed, Math.max(retainedFloor, ramped));
  } else {
    const decelDelta = (effectiveMax / LOCOMOTION_TUNING.decelSteps) * traction.decelMult * stepScale;
    nextSpeed = Math.max(targetSpeed, curSpeed - decelDelta);
  }

  return { vx: nextDirX * nextSpeed, vz: nextDirZ * nextSpeed };
}

/**
 * Projects velocity onto the wall tangent whenever velocity pushes into the surface normal
 * (`dot(v, n) < 0`), preserving 100% of tangential glide speed.
 */
export function projectTangentialSlide(vx: number, vz: number, normalX: number, normalZ: number): Velocity2D {
  const nLen = Math.hypot(normalX, normalZ);
  if (nLen <= 1e-8) {
    return { vx, vz };
  }
  const nx = normalX / nLen;
  const nz = normalZ / nLen;
  const vn = vx * nx + vz * nz;
  if (vn >= 0) {
    return { vx, vz };
  }
  return {
    vx: vx - vn * nx,
    vz: vz - vn * nz,
  };
}

/**
 * Computes a deterministic lateral corner-glide nudge and steered velocity when brushing a
 * protruding hex corner by `<= 0.25` m, eliminating doorframe/wall snagging.
 */
export function computeHexCornerGlide(
  px: number,
  pz: number,
  vx: number,
  vz: number,
  cornerX: number,
  cornerZ: number,
  radius: number,
): CornerGlideResult {
  const speed = Math.hypot(vx, vz);
  if (speed <= 1e-6 || radius <= 0) {
    return { active: false, nudgeX: 0, nudgeZ: 0, vx, vz, clipDepth: 0 };
  }

  const dirX = vx / speed;
  const dirZ = vz / speed;
  const toCornerX = cornerX - px;
  const toCornerZ = cornerZ - pz;
  const forward = toCornerX * dirX + toCornerZ * dirZ;
  const dist = Math.hypot(toCornerX, toCornerZ);

  // Only assist when approaching or grazing the vertex within contact reach.
  if (forward < -radius * 0.25 || dist > radius + LOCOMOTION_TUNING.cornerGlideMaxOverlap) {
    return { active: false, nudgeX: 0, nudgeZ: 0, vx, vz, clipDepth: 0 };
  }

  const perpX = -dirZ;
  const perpZ = dirX;
  const lateral = (px - cornerX) * perpX + (pz - cornerZ) * perpZ;
  const absLateral = Math.abs(lateral);
  const clipDepth = radius - absLateral;

  // Dead-center hits (|lateral| ~ 0) or non-overlapping trajectories do not auto-glide.
  if (absLateral <= 1e-6 || clipDepth <= 0 || clipDepth > LOCOMOTION_TUNING.cornerGlideMaxOverlap) {
    return { active: false, nudgeX: 0, nudgeZ: 0, vx, vz, clipDepth: 0 };
  }

  const sign = lateral > 0 ? 1 : -1;
  const clearX = sign * perpX;
  const clearZ = sign * perpZ;
  const nudgeMag = Math.min(clipDepth + 0.02, LOCOMOTION_TUNING.cornerGlideNudge);

  const steerWeight = Math.max(LOCOMOTION_TUNING.cornerGlideNudge * 2, clipDepth / Math.max(radius, 1e-4));
  let steeredX = dirX + clearX * steerWeight;
  let steeredZ = dirZ + clearZ * steerWeight;

  // If already intersecting the corner circle, also strip any inward radial velocity component.
  if (dist > 1e-6 && dist <= radius) {
    const outNx = (px - cornerX) / dist;
    const outNz = (pz - cornerZ) / dist;
    const projected = projectTangentialSlide(steeredX, steeredZ, outNx, outNz);
    steeredX = projected.vx;
    steeredZ = projected.vz;
  }

  const sLen = Math.hypot(steeredX, steeredZ);
  const outVx = sLen > 1e-6 ? (steeredX / sLen) * speed : clearX * speed;
  const outVz = sLen > 1e-6 ? (steeredZ / sLen) * speed : clearZ * speed;

  return {
    active: true,
    nudgeX: clearX * nudgeMag,
    nudgeZ: clearZ * nudgeMag,
    vx: outVx,
    vz: outVz,
    clipDepth,
  };
}

/**
 * Updates the 8-step dodge input buffer and evaluates whether a dodge triggers immediately
 * or cancels out of attack recovery.
 */
export function stepDodgeBuffer(
  bufferSteps: number,
  dodgePressed: boolean,
  canDodgeNow: boolean,
  inAttackRecovery: boolean,
): DodgeBufferResult {
  const available = dodgePressed ? DODGE_BUFFER_STEPS : Math.max(0, bufferSteps);
  if (available > 0 && (canDodgeNow || inAttackRecovery)) {
    return {
      triggerDodge: true,
      cancelAttack: inAttackRecovery,
      bufferSteps: 0,
    };
  }
  const nextBuffer = dodgePressed ? DODGE_BUFFER_STEPS : Math.max(0, available - 1);
  return {
    triggerDodge: false,
    cancelAttack: false,
    bufferSteps: nextBuffer,
  };
}

/**
 * Accumulates stride distance at the current ground speed and emits alternating `'l'`/`'r'`
 * footstep triggers once each `strideDistance` threshold is crossed.
 */
export function stepAlternatingStride(
  strideAccum: number,
  speed: number,
  dtS: number = LOCOMOTION_STEP_S,
  lastFoot: FootSide = 'r',
  strideDistance: number = LOCOMOTION_TUNING.strideDistance,
): StrideStepResult {
  if (!Number.isFinite(speed) || !Number.isFinite(dtS) || speed <= 1e-4 || dtS <= 0 || strideDistance <= 0) {
    return {
      triggered: false,
      foot: null,
      nextFoot: lastFoot,
      strideAccum: 0,
    };
  }

  let nextAccum = Math.max(0, strideAccum) + speed * dtS;
  if (nextAccum < strideDistance) {
    return {
      triggered: false,
      foot: null,
      nextFoot: lastFoot,
      strideAccum: nextAccum,
    };
  }

  let foot: FootSide = lastFoot;
  while (nextAccum >= strideDistance) {
    nextAccum -= strideDistance;
    foot = foot === 'l' ? 'r' : 'l';
  }

  return {
    triggered: true,
    foot,
    nextFoot: foot,
    strideAccum: nextAccum,
  };
}

/** Unobstructed displacement at a zero-based dodge step, before collision resolution. */
export function dodgeStepDistance(i: number, scale: number): number {
  const n = DODGE.steps;
  return (DODGE.distance * scale * (2 * (n - i) - 1)) / (n * n);
}
