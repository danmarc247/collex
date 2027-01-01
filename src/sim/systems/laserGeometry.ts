import { TAU } from '../math/angles';
import { pointToSegmentDistSq } from '../math/segments';
import { MIRROR_FLOOR_PHYSICS } from './zones/opticZones';

export const LASER_PRISM_STEP_SECONDS = 1 / 60;
export const LASER_PRISM_MAX_BOUNCES = 6;
export const LASER_PRISM_DEFAULT_BEAM_RANGE = 40;
export const LASER_PRISM_DEFAULT_BEAM_RADIUS = 0.35;
export const LASER_PRISM_DEFAULT_DAMAGE_PER_HIT = 12;
/** Burn build-up of one landed hit, before resistances. */
export const LASER_PRISM_BURN_BUILDUP = 18;
export const LASER_PRISM_DEFAULT_HIT_COOLDOWN_TICKS = 15;

export const POLARIZED_PRISM_FLOOR_MATERIAL = MIRROR_FLOOR_PHYSICS;

export const RAY_EPSILON = 1e-4;

export interface Vec2 {
  readonly x: number;
  readonly z: number;
}

export interface LaserEmitterDef {
  readonly id: string;
  readonly origin: Vec2;
  readonly directionRad: number;
  readonly angularVelocityRadPerSec: number;
  readonly maxRange: number;
  readonly beamRadius: number;
  readonly damagePerHit: number;
  readonly active: boolean;
  readonly colorHex: string;
}

export type CrystalPrismMode = 'reflect' | 'refract' | 'split';

export interface CrystalPrismDef {
  readonly id: string;
  readonly position: Vec2;
  readonly radius: number;
  readonly normalAngleRad: number;
  readonly angularVelocityRadPerSec: number;
  readonly mode: CrystalPrismMode;
  readonly deflectionAngleRad: number;
}

export interface OpaqueWallSegment {
  readonly id: string;
  readonly a: Vec2;
  readonly b: Vec2;
}

export type LaserBeamHitKind = 'max_range' | 'wall' | 'prism';

export interface LaserBeamSegment {
  readonly emitterId: string;
  readonly bounceIndex: number;
  readonly start: Vec2;
  readonly end: Vec2;
  readonly length: number;
  readonly beamRadius: number;
  readonly hitKind: LaserBeamHitKind;
  readonly hitTargetId: string | null;
  readonly damagePerHit: number;
}

export interface LaserTargetInput {
  readonly id: string;
  readonly position: Vec2;
  readonly radius: number;
  readonly hp: number;
}

export interface LaserHazardHitEvent {
  readonly type: 'laserBeamHit';
  readonly targetId: string;
  readonly emitterId: string;
  readonly bounceIndex: number;
  readonly damageApplied: number;
  readonly remainingHp: number;
  readonly tick: number;
}

export interface LaserTargetStepResult {
  readonly targetId: string;
  readonly hp: number;
  readonly damageTaken: number;
  readonly hitThisStep: boolean;
}

export interface CreatePolarizedPrismOptions {
  readonly emitters?: readonly LaserEmitterDef[];
  readonly prisms?: readonly CrystalPrismDef[];
  readonly walls?: readonly OpaqueWallSegment[];
  readonly hitCooldownTicks?: number;
  readonly maxBounces?: number;
}

export interface LaserPrismSystemState {
  readonly zoneId: 'polarized_prism';
  readonly seed: number;
  readonly tick: number;
  readonly floorMaterial: typeof POLARIZED_PRISM_FLOOR_MATERIAL;
  readonly emitters: readonly LaserEmitterDef[];
  readonly prisms: readonly CrystalPrismDef[];
  readonly walls: readonly OpaqueWallSegment[];
  readonly beams: readonly LaserBeamSegment[];
  /** Steps until a beam can hit this target again. */
  readonly targetCooldowns: Readonly<Record<string, number>>;
  readonly hitCooldownTicks: number;
  readonly maxBounces: number;
}

export interface LaserPrismStepResult {
  readonly state: LaserPrismSystemState;
  readonly events: readonly LaserHazardHitEvent[];
  readonly targetResults: Readonly<Record<string, LaserTargetStepResult>>;
}

export function wrapToFullTurnRad(angle: number): number {
  const mod = angle % TAU;
  return mod < 0 ? mod + TAU : mod;
}

export function normalizeVec2(x: number, z: number): Vec2 {
  const len = Math.hypot(x, z);
  if (len <= 1e-12) return { x: 1, z: 0 };
  return { x: x / len, z: z / len };
}

export function rotateVec2(v: Vec2, angleRad: number): Vec2 {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return normalizeVec2(v.x * c - v.z * s, v.x * s + v.z * c);
}

/**
 * Reflects a unit ray direction `dir` across a double-sided crystal facet normal.
 */
export function reflectDirection(dir: Vec2, normalAngleRad: number): Vec2 {
  let nx = Math.cos(normalAngleRad);
  let nz = Math.sin(normalAngleRad);
  let dot = dir.x * nx + dir.z * nz;
  if (dot > 0) {
    nx = -nx;
    nz = -nz;
    dot = -dot;
  }
  return normalizeVec2(dir.x - 2 * dot * nx, dir.z - 2 * dot * nz);
}

/**
 * Exact 2D parametric ray vs line-segment intersection.
 * Returns ray distance `t >= RAY_EPSILON` if intersecting, otherwise `null`.
 */
export function raySegmentIntersection(origin: Vec2, dir: Vec2, a: Vec2, b: Vec2): number | null {
  const sx = b.x - a.x;
  const sz = b.z - a.z;
  const denom = dir.x * sz - dir.z * sx;
  if (Math.abs(denom) < 1e-9) return null;

  const qpx = a.x - origin.x;
  const qpz = a.z - origin.z;
  const t = (qpx * sz - qpz * sx) / denom;
  const u = (qpx * dir.z - qpz * dir.x) / denom;

  if (t >= RAY_EPSILON && u >= 0 && u <= 1) {
    return t;
  }
  return null;
}

/**
 * Exact 2D ray vs circle intersection.
 * Returns closest positive ray distance `t >= RAY_EPSILON` if intersecting, otherwise `null`.
 */
export function rayCircleIntersection(origin: Vec2, dir: Vec2, center: Vec2, radius: number): number | null {
  if (radius <= 0) return null;
  const ocx = origin.x - center.x;
  const ocz = origin.z - center.z;
  const b = ocx * dir.x + ocz * dir.z;
  const c = ocx * ocx + ocz * ocz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const t1 = -b - sqrtDisc;
  if (t1 >= RAY_EPSILON) return t1;
  const t2 = -b + sqrtDisc;
  if (t2 >= RAY_EPSILON) return t2;
  return null;
}

/**
 * Returns the first laser beam segment intersecting a circular entity at `point` with `pointRadius`,
 * or `null` when clear.
 */
export function checkPointInLaserBeam(
  point: Vec2,
  pointRadius: number,
  beams: readonly LaserBeamSegment[],
): LaserBeamSegment | null {
  for (const beam of beams) {
    const combinedRadius = Math.max(0, pointRadius) + beam.beamRadius;
    const distSq = pointToSegmentDistSq(point.x, point.z, beam.start.x, beam.start.z, beam.end.x, beam.end.z);
    if (distSq <= combinedRadius * combinedRadius) {
      return beam;
    }
  }
  return null;
}
