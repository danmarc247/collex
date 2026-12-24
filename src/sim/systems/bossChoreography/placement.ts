import { hexToWorld } from '../../core';
import { DEG } from '../../math/angles';
import { ENEMY_STATS } from '../../tuning';
import { lineOfSight, walkable } from '../../world/nav';
import { Facing, Position } from '../../world/traits';
import { circleFree } from '../collide';
import type { SimInternal } from '../internal';
import { BOSS_SPAWN_AHEAD_MAX_M, BOSS_SPAWN_AHEAD_MIN_M } from './specs';

export interface BossSpawnAheadOptions {
  /** Minimum distance in metres ahead of K-04. Default `6`. */
  readonly minDistM?: number;
  /** Maximum distance in metres ahead of K-04. Default `8`. */
  readonly maxDistM?: number;
  /** Optional override for K-04 facing angle (radians). */
  readonly preferredAngle?: number;
  /** Boss collision radius in metres. Default `ENEMY_STATS.understudy.radius`. */
  readonly bodyRadius?: number;
}

export interface BossSpawnPlacementResult {
  readonly x: number;
  readonly z: number;
  readonly distanceM: number;
  readonly angleFromPlayer: number;
  readonly facingToPlayer: number;
  readonly walkable: boolean;
  readonly inRange: boolean;
  readonly hasLoS: boolean;
  readonly usedFallback: boolean;
}

const FORWARD_ANGLE_OFFSETS_DEG = [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75] as const;
const REAR_ANGLE_OFFSETS_DEG = [90, -90, 105, -105, 120, -120, 135, -135, 150, -150, 165, -165, 180] as const;

function buildCandidateDistances(minDistM: number, maxDistM: number): number[] {
  const ideal = (minDistM + maxDistM) * 0.5;
  const raw = [
    ideal,
    ideal - 0.5,
    ideal + 0.5,
    minDistM,
    maxDistM,
    (minDistM + ideal) * 0.5,
    (ideal + maxDistM) * 0.5,
  ];
  const out: number[] = [];
  for (const d of raw) {
    const clamped = Math.max(minDistM, Math.min(maxDistM, Number(d.toFixed(3))));
    if (!out.includes(clamped)) out.push(clamped);
  }
  return out;
}

/**
 * Finds a deterministic walkable floor position `6–8 m` ahead of K-04 (`minDistM..maxDistM`)
 * suitable for spawning a Sector 1 Zone Boss (`understudy`).
 */
export function findBossSpawnAheadOfPlayer(
  sim: SimInternal,
  opts: BossSpawnAheadOptions = {},
): BossSpawnPlacementResult {
  const minDistM = Math.max(1, opts.minDistM ?? BOSS_SPAWN_AHEAD_MIN_M);
  const maxDistM = Math.max(minDistM, opts.maxDistM ?? BOSS_SPAWN_AHEAD_MAX_M);
  const idealDistM = (minDistM + maxDistM) * 0.5;
  const bodyRadius = Math.max(0.25, opts.bodyRadius ?? ENEMY_STATS.understudy.radius);

  const pPos = sim.player && sim.world.has(sim.player) ? sim.player.get(Position) : undefined;
  const pFace = sim.player && sim.world.has(sim.player) ? sim.player.get(Facing) : undefined;
  const px = pPos?.x ?? sim.level.start.x;
  const pz = pPos?.z ?? sim.level.start.z;
  const forwardAngle = opts.preferredAngle ?? pFace?.angle ?? 0;

  const distances = buildCandidateDistances(minDistM, maxDistM);

  const makeResult = (
    x: number,
    z: number,
    hasLoS: boolean,
    usedFallback: boolean,
  ): BossSpawnPlacementResult => {
    const dx = x - px;
    const dz = z - pz;
    const distanceM = Math.hypot(dx, dz);
    const angleFromPlayer = distanceM > 1e-6 ? Math.atan2(dx, dz) : forwardAngle;
    const facingToPlayer = distanceM > 1e-6 ? Math.atan2(-dx, -dz) : forwardAngle + Math.PI;
    return {
      x,
      z,
      distanceM,
      angleFromPlayer,
      facingToPlayer,
      walkable: walkable(sim.nav, x, z),
      inRange: distanceM >= minDistM - 1e-4 && distanceM <= maxDistM + 1e-4,
      hasLoS,
      usedFallback,
    };
  };

  // Pass 1: Forward cone with clear Line of Sight + full body radius clearance.
  for (const offsetDeg of FORWARD_ANGLE_OFFSETS_DEG) {
    const angle = forwardAngle + offsetDeg * DEG;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    for (const d of distances) {
      const cx = px + sin * d;
      const cz = pz + cos * d;
      if (
        walkable(sim.nav, cx, cz) &&
        circleFree(sim.nav, cx, cz, bodyRadius) &&
        lineOfSight(sim.nav, sim.level, px, pz, cx, cz)
      ) {
        return makeResult(cx, cz, true, false);
      }
    }
  }

  // Pass 2: Forward cone walkable + circleFree (without requiring LoS), then 360-degree sweep with LoS.
  for (const offsetDeg of FORWARD_ANGLE_OFFSETS_DEG) {
    const angle = forwardAngle + offsetDeg * DEG;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    for (const d of distances) {
      const cx = px + sin * d;
      const cz = pz + cos * d;
      if (walkable(sim.nav, cx, cz) && circleFree(sim.nav, cx, cz, bodyRadius)) {
        return makeResult(cx, cz, lineOfSight(sim.nav, sim.level, px, pz, cx, cz), false);
      }
    }
  }

  for (const offsetDeg of REAR_ANGLE_OFFSETS_DEG) {
    const angle = forwardAngle + offsetDeg * DEG;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    for (const d of distances) {
      const cx = px + sin * d;
      const cz = pz + cos * d;
      if (walkable(sim.nav, cx, cz) && circleFree(sim.nav, cx, cz, bodyRadius)) {
        return makeResult(cx, cz, lineOfSight(sim.nav, sim.level, px, pz, cx, cz), false);
      }
    }
  }

  // Pass 3: Exhaustive walkable hex scan (in-range preferred, else best fallback tile).
  const fwdX = Math.sin(forwardAngle);
  const fwdZ = Math.cos(forwardAngle);
  let bestInRange: { x: number; z: number; score: number; los: boolean } | null = null;
  let bestFallback: { x: number; z: number; distErr: number; dist: number; los: boolean } | null = null;
  const tmp = { x: 0, z: 0 };

  for (let row = 0; row < sim.nav.h; row++) {
    for (let col = 0; col < sim.nav.w; col++) {
      if (sim.nav.walk[row * sim.nav.w + col] !== 1) continue;
      hexToWorld(col, row, tmp);
      const wx = tmp.x;
      const wz = tmp.z;
      const dx = wx - px;
      const dz = wz - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.5) continue;

      const free = circleFree(sim.nav, wx, wz, bodyRadius);
      if (dist >= minDistM && dist <= maxDistM && free) {
        const align = (dx * fwdX + dz * fwdZ) / dist;
        const los = lineOfSight(sim.nav, sim.level, px, pz, wx, wz);
        const score = (los ? 10 : 0) + align * 4 - Math.abs(dist - idealDistM);
        if (!bestInRange || score > bestInRange.score) {
          bestInRange = { x: wx, z: wz, score, los };
        }
      } else {
        const distErr = dist < minDistM ? minDistM - dist : dist > maxDistM ? dist - maxDistM : 0;
        const penalizedErr = distErr + (free ? 0 : 100);
        if (
          !bestFallback ||
          penalizedErr < bestFallback.distErr ||
          (penalizedErr === bestFallback.distErr && dist > bestFallback.dist)
        ) {
          bestFallback = {
            x: wx,
            z: wz,
            distErr: penalizedErr,
            dist,
            los: lineOfSight(sim.nav, sim.level, px, pz, wx, wz),
          };
        }
      }
    }
  }

  if (bestInRange) {
    return makeResult(bestInRange.x, bestInRange.z, bestInRange.los, false);
  }
  if (bestFallback) {
    return makeResult(bestFallback.x, bestFallback.z, bestFallback.los, true);
  }

  return makeResult(px, pz, false, true);
}
