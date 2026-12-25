import { ENEMY_ROSTER, type Sector1EnemyKind } from '../enemies';
import type { NavGrid } from '../world/sim';
import { moveEnemy } from './collide';
import {
  getSurfaceTraction,
  LOCOMOTION_STEP_S,
  SURFACE_TRACTION,
  type SurfaceTraction,
  type Velocity2D,
} from './heroLocomotion';

/** Fixed simulation step duration in seconds (60 Hz). */
export const ENEMY_LOCOMOTION_STEP_S = LOCOMOTION_STEP_S;

/** Supported enemy locomotion archetypes matching the Sector 01 roster. */
export const ENEMY_LOCOMOTION_ARCHETYPES = [
  'standin',
  'runner',
  'enforcer',
  'heretic',
  'drone',
] as const satisfies readonly Sector1EnemyKind[];

export type EnemyLocomotionArchetype = (typeof ENEMY_LOCOMOTION_ARCHETYPES)[number];

export interface EnemyInertiaProfile {
  readonly id: EnemyLocomotionArchetype;
  /** Relative inertia mass (1.0 = baseline humanoid, >1 = heavy, <1 = light). */
  readonly mass: number;
  /** Surface/thruster braking friction coefficient (higher = shorter stopping distance). */
  readonly friction: number;
  /** Base top movement speed in m/s. */
  readonly maxSpeed: number;
  /** Collision circle radius in metres. */
  readonly radius: number;
  /** Logarithmic acceleration rate (1/s): v approaches target via 1 - exp(-accelRate * dt). */
  readonly accelRate: number;
  /** Base logarithmic deceleration rate (1/s), scaled by friction / mass. */
  readonly decelRate: number;
  /** Maximum angular turn rate in rad/s for smooth turn-arc steering. */
  readonly turnRateRadPerSec: number;
  /** Minimum speed retention fraction across smooth turns (< 90 deg). */
  readonly turnSpeedRetention: number;
  /** Maximum heading delta (rad) treated as a zero-penalty micro-turn. */
  readonly microTurnMaxRad: number;
  /** Braking rate multiplier during sharp direction reversals (> 90 deg). */
  readonly pivotBrakeMult: number;
  /** True for hovering archetypes unaffected by ground surface drag. */
  readonly flying: boolean;
}

export interface EnemyMoveResult {
  readonly x: number;
  readonly z: number;
  readonly vx: number;
  readonly vz: number;
  readonly collided: boolean;
  readonly wallNormalX: number;
  readonly wallNormalZ: number;
}

export interface MutableVelocity2D {
  vx: number;
  vz: number;
}

export interface MutableEnemyMoveResult {
  x: number;
  z: number;
  vx: number;
  vz: number;
  collided: boolean;
  wallNormalX: number;
  wallNormalZ: number;
}

const DEG = Math.PI / 180;

/** Archetype-specific inertia, friction, and logarithmic ramp profiles. */
export const ENEMY_INERTIA_PROFILES = {
  standin: {
    id: 'standin',
    mass: 1.0,
    friction: 1.0,
    maxSpeed: ENEMY_ROSTER.standin.speed,
    radius: ENEMY_ROSTER.standin.radius,
    accelRate: 10.0,
    decelRate: 7.2,
    turnRateRadPerSec: 12.0,
    turnSpeedRetention: 0.9,
    microTurnMaxRad: 30 * DEG,
    pivotBrakeMult: 1.8,
    flying: ENEMY_ROSTER.standin.flying,
  },
  runner: {
    id: 'runner',
    mass: 0.7,
    friction: 1.15,
    maxSpeed: ENEMY_ROSTER.runner.speed,
    radius: ENEMY_ROSTER.runner.radius,
    accelRate: 14.0,
    decelRate: 10.0,
    turnRateRadPerSec: 18.0,
    turnSpeedRetention: 0.94,
    microTurnMaxRad: 35 * DEG,
    pivotBrakeMult: 2.1,
    flying: ENEMY_ROSTER.runner.flying,
  },
  enforcer: {
    id: 'enforcer',
    mass: 2.0,
    friction: 0.8,
    maxSpeed: ENEMY_ROSTER.enforcer.speed,
    radius: ENEMY_ROSTER.enforcer.radius,
    accelRate: 5.5,
    decelRate: 5.5,
    turnRateRadPerSec: 5.5,
    turnSpeedRetention: 0.82,
    microTurnMaxRad: 22 * DEG,
    pivotBrakeMult: 1.4,
    flying: ENEMY_ROSTER.enforcer.flying,
  },
  heretic: {
    id: 'heretic',
    mass: 1.05,
    friction: 0.95,
    maxSpeed: ENEMY_ROSTER.heretic.speed,
    radius: ENEMY_ROSTER.heretic.radius,
    accelRate: 8.5,
    decelRate: 6.5,
    turnRateRadPerSec: 10.5,
    turnSpeedRetention: 0.88,
    microTurnMaxRad: 28 * DEG,
    pivotBrakeMult: 1.65,
    flying: ENEMY_ROSTER.heretic.flying,
  },
  drone: {
    id: 'drone',
    mass: 0.65,
    friction: 0.55,
    maxSpeed: ENEMY_ROSTER.drone.speed,
    radius: ENEMY_ROSTER.drone.radius,
    accelRate: 11.0,
    decelRate: 5.5,
    turnRateRadPerSec: 16.0,
    turnSpeedRetention: 0.95,
    microTurnMaxRad: 35 * DEG,
    pivotBrakeMult: 1.75,
    flying: ENEMY_ROSTER.drone.flying,
  },
} as const satisfies Record<EnemyLocomotionArchetype, EnemyInertiaProfile>;

/** Shared tuning constants for enemy logarithmic locomotion. */
export const ENEMY_LOCOMOTION_TUNING = {
  stepS: ENEMY_LOCOMOTION_STEP_S,
  /** Speed threshold below which decelerating enemies snap cleanly to zero. */
  stopEpsilon: 0.02,
  profiles: ENEMY_INERTIA_PROFILES,
} as const;

/** Resolves either an archetype id or an explicit inertia profile to an `EnemyInertiaProfile`. */
export function getEnemyInertiaProfile(
  archetype: EnemyLocomotionArchetype | EnemyInertiaProfile,
): EnemyInertiaProfile {
  return typeof archetype === 'string' ? ENEMY_INERTIA_PROFILES[archetype] : archetype;
}

/**
 * Resolves surface traction for an enemy archetype. Flying archetypes (`drone`) hover above
 * ground hazards and therefore use neutral baseline traction.
 */
export function resolveEnemySurfaceTraction(
  archetype: EnemyLocomotionArchetype | EnemyInertiaProfile,
  surface: number,
  paint: number,
  isFerrofluidZone = false,
): SurfaceTraction {
  const profile = getEnemyInertiaProfile(archetype);
  if (profile.flying) {
    return SURFACE_TRACTION.concrete;
  }
  return getSurfaceTraction(surface, paint, isFerrofluidZone);
}

/**
 * Computes the effective logarithmic deceleration rate (1/s) from an archetype's `decelRate`,
 * `friction`, `mass`, and active surface traction.
 */
export function getEffectiveEnemyDecelRate(
  archetype: EnemyLocomotionArchetype | EnemyInertiaProfile,
  traction: SurfaceTraction = SURFACE_TRACTION.concrete,
): number {
  const profile = getEnemyInertiaProfile(archetype);
  const safeMass = Math.max(1e-4, profile.mass);
  return ((profile.decelRate * Math.max(0, profile.friction)) / safeMass) * traction.decelMult;
}

const _rotScratch = { x: 0, z: 0 };
const _movePosScratch = { x: 0, z: 0 };
const _stepVelScratch: MutableVelocity2D = { vx: 0, vz: 0 };
const _slidPrevScratch: MutableVelocity2D = { vx: 0, vz: 0 };
const _tanWishScratch: MutableVelocity2D = { vx: 0, vz: 0 };
const _tanStepScratch: MutableVelocity2D = { vx: 0, vz: 0 };

function rotateUnit2DInto(
  ux: number,
  uz: number,
  tx: number,
  tz: number,
  maxRad: number,
  out: { x: number; z: number },
): void {
  const dot = Math.max(-1, Math.min(1, ux * tx + uz * tz));
  const angle = Math.acos(dot);
  if (angle <= maxRad || angle < 1e-6) {
    out.x = tx;
    out.z = tz;
    return;
  }
  const cross = ux * tz - uz * tx;
  const stepAngle = cross >= 0 ? maxRad : -maxRad;
  const c = Math.cos(stepAngle);
  const s = Math.sin(stepAngle);
  const rx = ux * c - uz * s;
  const rz = ux * s + uz * c;
  const len = Math.hypot(rx, rz) || 1;
  out.x = rx / len;
  out.z = rz / len;
}

function setVel(out: MutableVelocity2D, vx: number, vz: number): MutableVelocity2D {
  out.vx = vx;
  out.vz = vz;
  return out;
}

function setNoWall(
  out: MutableEnemyMoveResult,
  x: number,
  z: number,
  vx: number,
  vz: number,
): MutableEnemyMoveResult {
  out.x = x;
  out.z = z;
  out.vx = vx;
  out.vz = vz;
  out.collided = false;
  out.wallNormalX = 0;
  out.wallNormalZ = 0;
  return out;
}

function projectTangentialSlideInto(
  vx: number,
  vz: number,
  normalX: number,
  normalZ: number,
  out: MutableVelocity2D,
): void {
  const nLen = Math.hypot(normalX, normalZ);
  if (nLen <= 1e-8) {
    setVel(out, vx, vz);
    return;
  }
  const nx = normalX / nLen;
  const nz = normalZ / nLen;
  const vn = vx * nx + vz * nz;
  if (vn >= 0) {
    setVel(out, vx, vz);
    return;
  }
  setVel(out, vx - vn * nx, vz - vn * nz);
}

/** Zero-allocation variant of `stepEnemyVelocityRamp` that writes the next velocity into `out`. */
export function stepEnemyVelocityRampInto(
  vx: number,
  vz: number,
  wishX: number,
  wishZ: number,
  archetype: EnemyLocomotionArchetype | EnemyInertiaProfile,
  traction: SurfaceTraction,
  dtS: number,
  maxSpeedOverride: number | undefined,
  out: MutableVelocity2D,
): MutableVelocity2D {
  const safeVx = Number.isFinite(vx) ? vx : 0;
  const safeVz = Number.isFinite(vz) ? vz : 0;
  if (!Number.isFinite(dtS) || dtS <= 0) return setVel(out, safeVx, safeVz);

  const profile = getEnemyInertiaProfile(archetype);
  const baseMax = maxSpeedOverride ?? profile.maxSpeed;
  const effectiveMax = Math.max(0, Number.isFinite(baseMax) ? baseMax : 0) * traction.speedMult;
  if (effectiveMax <= 0) return setVel(out, 0, 0);

  const curSpeed = Math.hypot(safeVx, safeVz);
  const safeWishX = Number.isFinite(wishX) ? wishX : 0;
  const safeWishZ = Number.isFinite(wishZ) ? wishZ : 0;
  const wishLen = Math.hypot(safeWishX, safeWishZ);
  const decelRate = getEffectiveEnemyDecelRate(profile, traction);

  // No movement intent: smooth logarithmic deceleration with zero overshoot.
  if (wishLen <= 1e-4) {
    if (curSpeed <= ENEMY_LOCOMOTION_TUNING.stopEpsilon) return setVel(out, 0, 0);
    const nextSpeed = curSpeed * Math.exp(-decelRate * dtS);
    if (nextSpeed <= ENEMY_LOCOMOTION_TUNING.stopEpsilon) return setVel(out, 0, 0);
    const ratio = nextSpeed / curSpeed;
    return setVel(out, safeVx * ratio, safeVz * ratio);
  }

  const dirX = safeWishX / wishLen;
  const dirZ = safeWishZ / wishLen;
  const inputMag = Math.min(1, wishLen);
  const targetSpeed = effectiveMax * inputMag;
  const effectiveAccelRate = Math.max(0, profile.accelRate * traction.accelMult);
  const accelAlpha = 1 - Math.exp(-effectiveAccelRate * dtS);

  // Starting from rest or near-rest: continuous logarithmic start without linear jumps.
  if (curSpeed < ENEMY_LOCOMOTION_TUNING.stopEpsilon) {
    const startSpeed = targetSpeed * accelAlpha;
    return setVel(out, dirX * startSpeed, dirZ * startSpeed);
  }

  const curDirX = safeVx / curSpeed;
  const curDirZ = safeVz / curSpeed;
  const dot = Math.max(-1, Math.min(1, curDirX * dirX + curDirZ * dirZ));
  const turnAngle = Math.acos(dot);
  const maxTurn = Math.max(0, profile.turnRateRadPerSec) * dtS;
  rotateUnit2DInto(curDirX, curDirZ, dirX, dirZ, maxTurn, _rotScratch);
  const nextDirX = _rotScratch.x;
  const nextDirZ = _rotScratch.z;

  // Sharp reversal (> 90 deg): arc heading smoothly while applying logarithmic pivot braking.
  if (dot < 0) {
    const pivotDecelRate = decelRate * Math.max(1, profile.pivotBrakeMult);
    const brakedSpeed = curSpeed * Math.exp(-pivotDecelRate * dtS);
    if (brakedSpeed > ENEMY_LOCOMOTION_TUNING.stopEpsilon) {
      return setVel(out, nextDirX * brakedSpeed, nextDirZ * brakedSpeed);
    }
    // Pivot complete: re-accelerate smoothly along desired heading.
    const pivotStart = targetSpeed * accelAlpha;
    return setVel(out, dirX * pivotStart, dirZ * pivotStart);
  }

  // Forward / lateral turn (< 90 deg): smooth turn-arc steering with logarithmic speed ramp.
  let nextSpeed: number;
  if (curSpeed <= targetSpeed) {
    const turnWeight =
      turnAngle <= profile.microTurnMaxRad
        ? 0
        : Math.min(
            1,
            (turnAngle - profile.microTurnMaxRad) / Math.max(1e-4, Math.PI * 0.5 - profile.microTurnMaxRad),
          );
    const retention = 1 - (1 - profile.turnSpeedRetention) * turnWeight;
    const retainedSpeed = curSpeed * retention;
    nextSpeed = retainedSpeed + (targetSpeed - retainedSpeed) * accelAlpha;
  } else {
    const decelAlpha = 1 - Math.exp(-decelRate * dtS);
    nextSpeed = curSpeed + (targetSpeed - curSpeed) * decelAlpha;
  }

  return setVel(out, nextDirX * nextSpeed, nextDirZ * nextSpeed);
}

/**
 * Advances enemy ground/hover velocity for one fixed simulation step using asymmetric
 * logarithmic acceleration/deceleration ramps and smooth turn-arc steering matched to the
 * archetype's inertia profile.
 */
export function stepEnemyVelocityRamp(
  vx: number,
  vz: number,
  wishX: number,
  wishZ: number,
  archetype: EnemyLocomotionArchetype | EnemyInertiaProfile,
  traction: SurfaceTraction = SURFACE_TRACTION.concrete,
  dtS: number = ENEMY_LOCOMOTION_STEP_S,
  maxSpeedOverride?: number,
): Velocity2D {
  return stepEnemyVelocityRampInto(vx, vz, wishX, wishZ, archetype, traction, dtS, maxSpeedOverride, {
    vx: 0,
    vz: 0,
  });
}

/** Zero-allocation variant of `stepEnemyHexMove` that writes position, velocity, and wall contact into `out`. */
export function stepEnemyHexMoveInto(
  px: number,
  pz: number,
  vx: number,
  vz: number,
  wishX: number,
  wishZ: number,
  archetype: EnemyLocomotionArchetype | EnemyInertiaProfile,
  nav: NavGrid | null,
  traction: SurfaceTraction,
  dtS: number,
  maxSpeedOverride: number | undefined,
  out: MutableEnemyMoveResult,
): MutableEnemyMoveResult {
  const profile = getEnemyInertiaProfile(archetype);
  stepEnemyVelocityRampInto(vx, vz, wishX, wishZ, profile, traction, dtS, maxSpeedOverride, _stepVelScratch);
  const stepVx = _stepVelScratch.vx;
  const stepVz = _stepVelScratch.vz;

  if (!Number.isFinite(dtS) || dtS <= 0) return setNoWall(out, px, pz, stepVx, stepVz);

  const dx = stepVx * dtS;
  const dz = stepVz * dtS;
  if (!nav) return setNoWall(out, px + dx, pz + dz, stepVx, stepVz);

  const expectedX = px + dx;
  const expectedZ = pz + dz;
  _movePosScratch.x = px;
  _movePosScratch.z = pz;
  moveEnemy(nav, _movePosScratch, dx, dz, profile.radius);

  const pushX = _movePosScratch.x - expectedX;
  const pushZ = _movePosScratch.z - expectedZ;
  const pushLen = Math.hypot(pushX, pushZ);
  if (pushLen <= 1e-6) return setNoWall(out, _movePosScratch.x, _movePosScratch.z, stepVx, stepVz);

  const nx = pushX / pushLen;
  const nz = pushZ / pushLen;
  const wishDotNormal = wishX * nx + wishZ * nz;
  if (wishDotNormal < 0) {
    // Re-evaluate ramp along the wall tangent so pushing diagonally into a wall never
    // triggers repeated turn-retention penalties or artificial speed cancellation.
    projectTangentialSlideInto(vx, vz, nx, nz, _slidPrevScratch);
    projectTangentialSlideInto(wishX, wishZ, nx, nz, _tanWishScratch);
    stepEnemyVelocityRampInto(
      _slidPrevScratch.vx,
      _slidPrevScratch.vz,
      _tanWishScratch.vx,
      _tanWishScratch.vz,
      profile,
      traction,
      dtS,
      maxSpeedOverride,
      _tanStepScratch,
    );
    projectTangentialSlideInto(_tanStepScratch.vx, _tanStepScratch.vz, nx, nz, out);
  } else {
    projectTangentialSlideInto(stepVx, stepVz, nx, nz, out);
  }

  out.x = _movePosScratch.x;
  out.z = _movePosScratch.z;
  out.collided = true;
  out.wallNormalX = nx;
  out.wallNormalZ = nz;
  return out;
}

/**
 * Integrates one fixed step of enemy locomotion: updates velocity via `stepEnemyVelocityRamp`,
 * resolves hex-grid wall collision via `moveEnemy` (when `nav` is provided), and projects any
 * inward wall contact onto the wall tangent so enemies glide smoothly along 60/120-degree walls.
 */
export function stepEnemyHexMove(
  px: number,
  pz: number,
  vx: number,
  vz: number,
  wishX: number,
  wishZ: number,
  archetype: EnemyLocomotionArchetype | EnemyInertiaProfile,
  nav: NavGrid | null = null,
  traction: SurfaceTraction = SURFACE_TRACTION.concrete,
  dtS: number = ENEMY_LOCOMOTION_STEP_S,
  maxSpeedOverride?: number,
): EnemyMoveResult {
  const out: MutableEnemyMoveResult = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    collided: false,
    wallNormalX: 0,
    wallNormalZ: 0,
  };
  return stepEnemyHexMoveInto(
    px,
    pz,
    vx,
    vz,
    wishX,
    wishZ,
    archetype,
    nav,
    traction,
    dtS,
    maxSpeedOverride,
    out,
  );
}
