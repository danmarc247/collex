/**
 * Pure simulation `polarized_prism` rotating crystal prisms, deterministic 2D XZ
 * raycast laser beam reflection / splitting / wall interception, and fixed-step (1/60 s)
 * laser beam hazard damage and cooldown management.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 */

import { createRng, deriveSeed } from '../core';
import {
  type CreatePolarizedPrismOptions,
  type CrystalPrismDef,
  checkPointInLaserBeam,
  LASER_PRISM_DEFAULT_BEAM_RADIUS,
  LASER_PRISM_DEFAULT_BEAM_RANGE,
  LASER_PRISM_DEFAULT_DAMAGE_PER_HIT,
  LASER_PRISM_DEFAULT_HIT_COOLDOWN_TICKS,
  LASER_PRISM_MAX_BOUNCES,
  LASER_PRISM_STEP_SECONDS,
  type LaserBeamHitKind,
  type LaserBeamSegment,
  type LaserEmitterDef,
  type LaserHazardHitEvent,
  type LaserPrismStepResult,
  type LaserPrismSystemState,
  type LaserTargetInput,
  type LaserTargetStepResult,
  normalizeVec2,
  type OpaqueWallSegment,
  POLARIZED_PRISM_FLOOR_MATERIAL,
  RAY_EPSILON,
  rayCircleIntersection,
  raySegmentIntersection,
  reflectDirection,
  rotateVec2,
  type Vec2,
  wrapToFullTurnRad,
} from './laserGeometry';

export {
  type CreatePolarizedPrismOptions,
  type CrystalPrismDef,
  type CrystalPrismMode,
  checkPointInLaserBeam,
  LASER_PRISM_BURN_BUILDUP,
  LASER_PRISM_DEFAULT_BEAM_RADIUS,
  LASER_PRISM_DEFAULT_BEAM_RANGE,
  LASER_PRISM_DEFAULT_DAMAGE_PER_HIT,
  LASER_PRISM_DEFAULT_HIT_COOLDOWN_TICKS,
  LASER_PRISM_MAX_BOUNCES,
  LASER_PRISM_STEP_SECONDS,
  type LaserBeamHitKind,
  type LaserBeamSegment,
  type LaserEmitterDef,
  type LaserHazardHitEvent,
  type LaserPrismStepResult,
  type LaserPrismSystemState,
  type LaserTargetInput,
  type LaserTargetStepResult,
  type OpaqueWallSegment,
  POLARIZED_PRISM_FLOOR_MATERIAL,
  rayCircleIntersection,
  raySegmentIntersection,
  reflectDirection,
  type Vec2,
} from './laserGeometry';

interface PendingRay {
  readonly emitterId: string;
  readonly origin: Vec2;
  readonly dir: Vec2;
  readonly remainingRange: number;
  readonly bounceIndex: number;
  readonly ignorePrismId: string | null;
  readonly beamRadius: number;
  readonly damagePerHit: number;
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
 * and resolves laser beam hazard damage and cooldowns over `steps`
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

    const nextCooldowns: Record<string, number> = {};
    for (const [id, ticks] of Object.entries(current.targetCooldowns)) {
      if (ticks > 1) nextCooldowns[id] = ticks - 1;
    }

    for (const target of targets) {
      if (nextCooldowns[target.id]) continue;
      const hitBeam = checkPointInLaserBeam(target.position, target.radius, nextBeams);

      if (hitBeam) {
        const currentHp = runningHp[target.id] ?? target.hp;
        const damageApplied = Math.min(currentHp, hitBeam.damagePerHit);
        const remainingHp = Math.max(0, currentHp - damageApplied);

        runningHp[target.id] = remainingHp;
        totalDamage[target.id] = (totalDamage[target.id] ?? 0) + damageApplied;
        hitFlags[target.id] = true;

        nextCooldowns[target.id] = current.hitCooldownTicks;

        allEvents.push({
          type: 'laserBeamHit',
          targetId: target.id,
          emitterId: hitBeam.emitterId,
          bounceIndex: hitBeam.bounceIndex,
          damageApplied,
          remainingHp,
          tick: nextTick,
        });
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
    targetResults[target.id] = {
      targetId: target.id,
      hp: runningHp[target.id] ?? target.hp,
      damageTaken: totalDamage[target.id] ?? 0,
      hitThisStep: hitFlags[target.id] ?? false,
    };
  }

  return {
    state: current,
    events: allEvents,
    targetResults,
  };
}
