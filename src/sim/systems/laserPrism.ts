/**
 * Pure simulation `polarized_prism` rotating crystal prisms, deterministic 2D XZ
 * raycast laser beam reflection / splitting / wall interception, and fixed-step (1/60 s)
 * laser beam hazard damage, optic buildup, and cooldown management.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 */

import { createRng, deriveSeed } from '../rng';
import { MIRROR_FLOOR_PHYSICS } from '../zones/opticZones';

export const LASER_PRISM_STEP_SECONDS = 1 / 60;
export const LASER_PRISM_MAX_BOUNCES = 6;
export const LASER_PRISM_DEFAULT_BEAM_RANGE = 40;
export const LASER_PRISM_DEFAULT_BEAM_RADIUS = 0.35;
export const LASER_PRISM_DEFAULT_DAMAGE_PER_HIT = 12;
export const LASER_PRISM_DEFAULT_OPTIC_BUILDUP = 18;
export const LASER_PRISM_DEFAULT_HIT_COOLDOWN_TICKS = 15;
export const LASER_PRISM_BUILDUP_DECAY_PER_STEP = 0.25;
export const LASER_PRISM_MAX_BUILDUP = 100;

export const POLARIZED_PRISM_FLOOR_MATERIAL = MIRROR_FLOOR_PHYSICS;

const TWO_PI = Math.PI * 2;
const RAY_EPSILON = 1e-4;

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
  readonly buildupPerHit: number;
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
  readonly buildupPerHit: number;
}

export interface LaserTargetInput {
  readonly id: string;
  readonly position: Vec2;
  readonly radius: number;
  readonly hp: number;
}

export interface LaserPrismTargetCooldown {
  readonly cooldownTicks: number;
  readonly opticBuildup: number;
}

export interface LaserHazardHitEvent {
  readonly type: 'laserBeamHit';
  readonly targetId: string;
  readonly emitterId: string;
  readonly bounceIndex: number;
  readonly damageApplied: number;
  readonly buildupApplied: number;
  readonly remainingHp: number;
  readonly totalBuildup: number;
  readonly overexposed: boolean;
  readonly tick: number;
}

export interface LaserTargetStepResult {
  readonly targetId: string;
  readonly hp: number;
  readonly damageTaken: number;
  readonly opticBuildup: number;
  readonly hitThisStep: boolean;
  readonly overexposed: boolean;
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
  readonly targetCooldowns: Readonly<Record<string, LaserPrismTargetCooldown>>;
  readonly hitCooldownTicks: number;
  readonly maxBounces: number;
}

export interface LaserPrismStepResult {
  readonly state: LaserPrismSystemState;
  readonly events: readonly LaserHazardHitEvent[];
  readonly targetResults: Readonly<Record<string, LaserTargetStepResult>>;
}

function wrapToFullTurnRad(angle: number): number {
  const mod = angle % TWO_PI;
  return mod < 0 ? mod + TWO_PI : mod;
}

function normalizeVec2(x: number, z: number): Vec2 {
  const len = Math.hypot(x, z);
  if (len <= 1e-12) return { x: 1, z: 0 };
  return { x: x / len, z: z / len };
}

function rotateVec2(v: Vec2, angleRad: number): Vec2 {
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
 * Computes squared shortest distance from `point` to line segment `a -> b`.
 */
export function pointToSegmentDistanceSq(point: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const apx = point.x - a.x;
  const apz = point.z - a.z;
  const abLenSq = abx * abx + abz * abz;
  if (abLenSq <= 1e-12) {
    return apx * apx + apz * apz;
  }
  const t = Math.max(0, Math.min(1, (apx * abx + apz * abz) / abLenSq));
  const cx = a.x + abx * t;
  const cz = a.z + abz * t;
  const dx = point.x - cx;
  const dz = point.z - cz;
  return dx * dx + dz * dz;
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
    const distSq = pointToSegmentDistanceSq(point, beam.start, beam.end);
    if (distSq <= combinedRadius * combinedRadius) {
      return beam;
    }
  }
  return null;
}

interface PendingRay {
  readonly emitterId: string;
  readonly origin: Vec2;
  readonly dir: Vec2;
  readonly remainingRange: number;
  readonly bounceIndex: number;
  readonly ignorePrismId: string | null;
  readonly beamRadius: number;
  readonly damagePerHit: number;
  readonly buildupPerHit: number;
}

/**
 * Deterministically traces all active laser emitters through opaque walls and rotating
 * crystal prisms, producing ordered `LaserBeamSegment` geometry.
 */
export function traceLaserBeams(
  emitters: readonly LaserEmitterDef[],
  prisms: readonly CrystalPrismDef[],
  walls: readonly OpaqueWallSegment[],
  maxBounces = LASER_PRISM_MAX_BOUNCES,
): LaserBeamSegment[] {
  const segments: LaserBeamSegment[] = [];
  const queue: PendingRay[] = [];

  for (const emitter of emitters) {
    if (!emitter.active || emitter.maxRange <= 0) continue;
    queue.push({
      emitterId: emitter.id,
      origin: emitter.origin,
      dir: normalizeVec2(Math.cos(emitter.directionRad), Math.sin(emitter.directionRad)),
      remainingRange: emitter.maxRange,
      bounceIndex: 0,
      ignorePrismId: null,
      beamRadius: emitter.beamRadius,
      damagePerHit: emitter.damagePerHit,
      buildupPerHit: emitter.buildupPerHit,
    });
  }

  let head = 0;
  while (head < queue.length) {
    const ray = queue[head];
    head += 1;
    if (!ray || ray.remainingRange <= RAY_EPSILON) continue;

    let closestT = ray.remainingRange;
    let hitKind: LaserBeamHitKind = 'max_range';
    let hitTargetId: string | null = null;
    let hitPrism: CrystalPrismDef | null = null;

    for (const wall of walls) {
      const t = raySegmentIntersection(ray.origin, ray.dir, wall.a, wall.b);
      if (t !== null && t < closestT) {
        closestT = t;
        hitKind = 'wall';
        hitTargetId = wall.id;
        hitPrism = null;
      }
    }

    for (const prism of prisms) {
      if (prism.id === ray.ignorePrismId) continue;
      const t = rayCircleIntersection(ray.origin, ray.dir, prism.position, prism.radius);
      if (t !== null && t < closestT) {
        closestT = t;
        hitKind = 'prism';
        hitTargetId = prism.id;
        hitPrism = prism;
      }
    }

    const end: Vec2 = {
      x: ray.origin.x + ray.dir.x * closestT,
      z: ray.origin.z + ray.dir.z * closestT,
    };

    segments.push({
      emitterId: ray.emitterId,
      bounceIndex: ray.bounceIndex,
      start: ray.origin,
      end,
      length: closestT,
      beamRadius: ray.beamRadius,
      hitKind,
      hitTargetId,
      damagePerHit: ray.damagePerHit,
      buildupPerHit: ray.buildupPerHit,
    });

    if (hitPrism && ray.bounceIndex < maxBounces) {
      const remainingRange = ray.remainingRange - closestT;
      if (remainingRange <= RAY_EPSILON) continue;

      const nextOrigin = hitPrism.position;
      if (hitPrism.mode === 'reflect') {
        const reflected = reflectDirection(ray.dir, hitPrism.normalAngleRad);
        queue.push({
          emitterId: ray.emitterId,
          origin: nextOrigin,
          dir: reflected,
          remainingRange,
          bounceIndex: ray.bounceIndex + 1,
          ignorePrismId: hitPrism.id,
          beamRadius: ray.beamRadius,
          damagePerHit: ray.damagePerHit,
          buildupPerHit: ray.buildupPerHit,
        });
      } else if (hitPrism.mode === 'refract') {
        const refracted = rotateVec2(ray.dir, hitPrism.deflectionAngleRad + hitPrism.normalAngleRad * 0.25);
        queue.push({
          emitterId: ray.emitterId,
          origin: nextOrigin,
          dir: refracted,
          remainingRange,
          bounceIndex: ray.bounceIndex + 1,
          ignorePrismId: hitPrism.id,
          beamRadius: ray.beamRadius,
          damagePerHit: ray.damagePerHit,
          buildupPerHit: ray.buildupPerHit,
        });
      } else {
        // 'split' crystal prism emits two polarized beams at +/- deflectionAngleRad
        const leftDir = rotateVec2(ray.dir, hitPrism.deflectionAngleRad);
        const rightDir = rotateVec2(ray.dir, -hitPrism.deflectionAngleRad);
        queue.push(
          {
            emitterId: ray.emitterId,
            origin: nextOrigin,
            dir: leftDir,
            remainingRange,
            bounceIndex: ray.bounceIndex + 1,
            ignorePrismId: hitPrism.id,
            beamRadius: ray.beamRadius,
            damagePerHit: ray.damagePerHit,
            buildupPerHit: ray.buildupPerHit,
          },
          {
            emitterId: ray.emitterId,
            origin: nextOrigin,
            dir: rightDir,
            remainingRange,
            bounceIndex: ray.bounceIndex + 1,
            ignorePrismId: hitPrism.id,
            beamRadius: ray.beamRadius,
            damagePerHit: ray.damagePerHit,
            buildupPerHit: ray.buildupPerHit,
          },
        );
      }
    }
  }

  return segments;
}

function createDefaultPolarizedPrismArena(seed: number): {
  emitters: LaserEmitterDef[];
  prisms: CrystalPrismDef[];
  walls: OpaqueWallSegment[];
} {
  const rng = createRng(deriveSeed(seed, 'polarized_prism:default_arena'));
  const emitters: LaserEmitterDef[] = [
    {
      id: 'prism_emitter_west',
      origin: { x: 2, z: 12 },
      directionRad: 0,
      angularVelocityRadPerSec: 0,
      maxRange: LASER_PRISM_DEFAULT_BEAM_RANGE,
      beamRadius: LASER_PRISM_DEFAULT_BEAM_RADIUS,
      damagePerHit: LASER_PRISM_DEFAULT_DAMAGE_PER_HIT,
      buildupPerHit: LASER_PRISM_DEFAULT_OPTIC_BUILDUP,
      active: true,
      colorHex: '#ff2a6d',
    },
    {
      id: 'prism_emitter_north',
      origin: { x: 20, z: 2 },
      directionRad: Math.PI / 2,
      angularVelocityRadPerSec: 0.15,
      maxRange: LASER_PRISM_DEFAULT_BEAM_RANGE,
      beamRadius: LASER_PRISM_DEFAULT_BEAM_RADIUS,
      damagePerHit: LASER_PRISM_DEFAULT_DAMAGE_PER_HIT,
      buildupPerHit: LASER_PRISM_DEFAULT_OPTIC_BUILDUP,
      active: true,
      colorHex: '#05d9e8',
    },
  ];

  const prisms: CrystalPrismDef[] = [
    {
      id: 'crystal_prism_center',
      position: { x: 14, z: 12 },
      radius: 0.9,
      normalAngleRad: wrapToFullTurnRad(Math.PI / 4 + rng.range(-0.15, 0.15)),
      angularVelocityRadPerSec: 0.6,
      mode: 'reflect',
      deflectionAngleRad: Math.PI / 3,
    },
    {
      id: 'crystal_prism_east',
      position: { x: 26, z: 18 },
      radius: 0.9,
      normalAngleRad: wrapToFullTurnRad(rng.range(0, Math.PI)),
      angularVelocityRadPerSec: -0.45,
      mode: 'split',
      deflectionAngleRad: Math.PI / 4,
    },
  ];

  const walls: OpaqueWallSegment[] = [
    { id: 'arena_north', a: { x: 0, z: 0 }, b: { x: 40, z: 0 } },
    { id: 'arena_south', a: { x: 0, z: 32 }, b: { x: 40, z: 32 } },
    { id: 'arena_west', a: { x: 0, z: 0 }, b: { x: 0, z: 32 } },
    { id: 'arena_east', a: { x: 40, z: 0 }, b: { x: 40, z: 32 } },
  ];

  return { emitters, prisms, walls };
}

/**
 * Initializes the deterministic `polarized_prism` rotating crystal prism and laser
 * beam hazard system.
 */
export function createPolarizedPrismState(
  seed: number,
  options: CreatePolarizedPrismOptions = {},
): LaserPrismSystemState {
  const defaults = createDefaultPolarizedPrismArena(seed);
  const emitters = options.emitters ? [...options.emitters] : defaults.emitters;
  const prisms = options.prisms ? [...options.prisms] : defaults.prisms;
  const walls = options.walls ? [...options.walls] : defaults.walls;
  const hitCooldownTicks = Math.max(
    0,
    Math.floor(options.hitCooldownTicks ?? LASER_PRISM_DEFAULT_HIT_COOLDOWN_TICKS),
  );
  const maxBounces = Math.max(0, Math.floor(options.maxBounces ?? LASER_PRISM_MAX_BOUNCES));

  const beams = traceLaserBeams(emitters, prisms, walls, maxBounces);

  return {
    zoneId: 'polarized_prism',
    seed: seed | 0,
    tick: 0,
    floorMaterial: POLARIZED_PRISM_FLOOR_MATERIAL,
    emitters,
    prisms,
    walls,
    beams,
    targetCooldowns: {},
    hitCooldownTicks,
    maxBounces,
  };
}

/**
 * Advances rotating crystal prisms, recomputes deterministic raycast laser beams,
 * and resolves laser beam hazard damage, optic buildup, and cooldowns over `steps`
 * fixed 1/60 s steps.
 */
export function stepLaserPrismSystem(
  state: LaserPrismSystemState,
  targets: readonly LaserTargetInput[] = [],
  steps = 1,
): LaserPrismStepResult {
  const count = Math.max(0, Math.floor(steps));
  const runningHp: Record<string, number> = {};
  const totalDamage: Record<string, number> = {};
  const hitFlags: Record<string, boolean> = {};

  for (const target of targets) {
    runningHp[target.id] = target.hp;
    totalDamage[target.id] = 0;
    hitFlags[target.id] = false;
  }

  let current = state;
  const allEvents: LaserHazardHitEvent[] = [];

  for (let stepIdx = 0; stepIdx < count; stepIdx++) {
    const nextTick = current.tick + 1;

    const nextEmitters = current.emitters.map((emitter) =>
      emitter.angularVelocityRadPerSec === 0
        ? emitter
        : {
            ...emitter,
            directionRad: wrapToFullTurnRad(
              emitter.directionRad + emitter.angularVelocityRadPerSec * LASER_PRISM_STEP_SECONDS,
            ),
          },
    );

    const nextPrisms = current.prisms.map((prism) =>
      prism.angularVelocityRadPerSec === 0
        ? prism
        : {
            ...prism,
            normalAngleRad: wrapToFullTurnRad(
              prism.normalAngleRad + prism.angularVelocityRadPerSec * LASER_PRISM_STEP_SECONDS,
            ),
          },
    );

    const nextBeams = traceLaserBeams(nextEmitters, nextPrisms, current.walls, current.maxBounces);

    const nextCooldowns: Record<string, LaserPrismTargetCooldown> = {};
    for (const [id, entry] of Object.entries(current.targetCooldowns)) {
      nextCooldowns[id] = {
        cooldownTicks: Math.max(0, entry.cooldownTicks - 1),
        opticBuildup: Math.max(0, entry.opticBuildup - LASER_PRISM_BUILDUP_DECAY_PER_STEP),
      };
    }

    for (const target of targets) {
      const existing = nextCooldowns[target.id] ?? { cooldownTicks: 0, opticBuildup: 0 };
      const hitBeam = checkPointInLaserBeam(target.position, target.radius, nextBeams);

      if (hitBeam && existing.cooldownTicks === 0) {
        const currentHp = runningHp[target.id] ?? target.hp;
        const damageApplied = Math.min(currentHp, hitBeam.damagePerHit);
        const remainingHp = Math.max(0, currentHp - damageApplied);
        const totalBuildup = Math.min(LASER_PRISM_MAX_BUILDUP, existing.opticBuildup + hitBeam.buildupPerHit);
        const overexposed = totalBuildup >= LASER_PRISM_MAX_BUILDUP;

        runningHp[target.id] = remainingHp;
        totalDamage[target.id] = (totalDamage[target.id] ?? 0) + damageApplied;
        hitFlags[target.id] = true;

        nextCooldowns[target.id] = {
          cooldownTicks: current.hitCooldownTicks,
          opticBuildup: totalBuildup,
        };

        allEvents.push({
          type: 'laserBeamHit',
          targetId: target.id,
          emitterId: hitBeam.emitterId,
          bounceIndex: hitBeam.bounceIndex,
          damageApplied,
          buildupApplied: hitBeam.buildupPerHit,
          remainingHp,
          totalBuildup,
          overexposed,
          tick: nextTick,
        });
      } else {
        nextCooldowns[target.id] = existing;
      }
    }

    current = {
      ...current,
      tick: nextTick,
      emitters: nextEmitters,
      prisms: nextPrisms,
      beams: nextBeams,
      targetCooldowns: nextCooldowns,
    };
  }

  const targetResults: Record<string, LaserTargetStepResult> = {};
  for (const target of targets) {
    const cd = current.targetCooldowns[target.id] ?? { cooldownTicks: 0, opticBuildup: 0 };
    targetResults[target.id] = {
      targetId: target.id,
      hp: runningHp[target.id] ?? target.hp,
      damageTaken: totalDamage[target.id] ?? 0,
      opticBuildup: cd.opticBuildup,
      hitThisStep: hitFlags[target.id] ?? false,
      overexposed: cd.opticBuildup >= LASER_PRISM_MAX_BUILDUP,
    };
  }

  return {
    state: current,
    events: allEvents,
    targetResults,
  };
}
