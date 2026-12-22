/** whole_map: roamers that cross the sector and keep away from the entry and from each other. */

import type { Rng } from '../../rng';
import {
  clampVectorLength,
  distXZ,
  integrateVelocity,
  normalizeAngleRad,
  rotateHeadingToward,
} from './motion';
import { ROAMING_STEP_S, ROAMING_TUNING } from './tuning.data';
import type { Vec2XZ } from './types';

export interface WholeMapWaypoint {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly roomId: number | string;
  readonly neighbors: readonly string[];
}

export interface WholeMapRoamerConfig {
  readonly id: string;
  readonly position: Vec2XZ;
  readonly currentWaypointId: string;
  readonly targetWaypointId?: string;
  readonly moveSpeed?: number;
  readonly turnRateRadPerSec?: number;
  readonly arrivalRadiusM?: number;
  readonly heading?: number;
}

export interface WholeMapRoamerState {
  readonly id: string;
  readonly behavior: 'whole_map';
  readonly position: Vec2XZ;
  readonly velocity: Vec2XZ;
  readonly heading: number;
  readonly currentWaypointId: string;
  readonly targetWaypointId: string;
  readonly visitedWaypointIds: readonly string[];
  readonly moveSpeed: number;
  readonly turnRateRadPerSec: number;
  readonly arrivalRadiusM: number;
}

export interface WholeMapOptions {
  readonly entrySafeBufferM?: number;
  readonly entryPerimeterRadiusM?: number;
  readonly entryPerimeterMaxCount?: number;
  readonly separationRadiusM?: number;
}

/** Creates an initialized `whole_map` roamer state. */
export function createWholeMapRoamerState(config: WholeMapRoamerConfig): WholeMapRoamerState {
  return {
    id: config.id,
    behavior: 'whole_map',
    position: { x: config.position.x, z: config.position.z },
    velocity: { x: 0, z: 0 },
    heading: normalizeAngleRad(config.heading ?? 0),
    currentWaypointId: config.currentWaypointId,
    targetWaypointId: config.targetWaypointId ?? config.currentWaypointId,
    visitedWaypointIds: [config.currentWaypointId],
    moveSpeed: Math.max(0.5, config.moveSpeed ?? 3.4),
    turnRateRadPerSec: Math.max(0.5, config.turnRateRadPerSec ?? 6.0),
    arrivalRadiusM: Math.max(0.1, config.arrivalRadiusM ?? ROAMING_TUNING.wholeMapArrivalRadiusM),
  };
}

/** Returns only sector waypoints outside the entry safe buffer. */
export function filterSafeGlobalWaypoints(
  waypoints: readonly WholeMapWaypoint[],
  entryPoint: Vec2XZ,
  safeBufferM = ROAMING_TUNING.entrySafeBufferM,
): WholeMapWaypoint[] {
  const safeDist = Math.max(ROAMING_TUNING.entrySafeBufferM, safeBufferM);
  return waypoints.filter((wp) => distXZ(wp, entryPoint) >= safeDist);
}

/**
 * Selects the next sector-wide waypoint for a `whole_map` roamer while avoiding the entry safe
 * buffer, entry perimeter congestion, and waypoints already claimed by other roamers.
 */
export function pickNextWholeMapWaypoint(
  roamer: WholeMapRoamerState,
  allRoamers: readonly WholeMapRoamerState[],
  waypoints: readonly WholeMapWaypoint[],
  entryPoint: Vec2XZ,
  rng?: Rng,
  options?: WholeMapOptions,
): WholeMapWaypoint | null {
  const safeBufferM = Math.max(
    ROAMING_TUNING.entrySafeBufferM,
    options?.entrySafeBufferM ?? ROAMING_TUNING.entrySafeBufferM,
  );
  const perimeterRadiusM = Math.max(
    safeBufferM,
    options?.entryPerimeterRadiusM ?? ROAMING_TUNING.entryPerimeterRadiusM,
  );
  const perimeterMax = Math.min(
    ROAMING_TUNING.entryPerimeterMaxScouts,
    options?.entryPerimeterMaxCount ?? ROAMING_TUNING.entryPerimeterMaxScouts,
  );

  const byId = new Map<string, WholeMapWaypoint>();
  for (const wp of waypoints) {
    byId.set(wp.id, wp);
  }

  let entryPerimeterOccupants = 0;
  const claimedTargets = new Map<string, number>();
  for (const other of allRoamers) {
    if (other.id === roamer.id) continue;
    claimedTargets.set(other.targetWaypointId, (claimedTargets.get(other.targetWaypointId) ?? 0) + 1);
    const dPos = distXZ(other.position, entryPoint);
    const targetWp = byId.get(other.targetWaypointId);
    const dTarget = targetWp ? distXZ(targetWp, entryPoint) : Infinity;
    if (dPos <= perimeterRadiusM || dTarget <= perimeterRadiusM) {
      entryPerimeterOccupants++;
    }
  }

  const current = byId.get(roamer.currentWaypointId);
  const neighborCandidates = current
    ? current.neighbors.map((id) => byId.get(id)).filter((wp): wp is WholeMapWaypoint => wp !== undefined)
    : [];
  const rawPool = neighborCandidates.length > 0 ? neighborCandidates : waypoints;

  const eligible = rawPool.filter((wp) => {
    if (wp.id === roamer.currentWaypointId && rawPool.length > 1) return false;
    const entryDist = distXZ(wp, entryPoint);
    if (entryDist < safeBufferM) return false;
    if (entryDist <= perimeterRadiusM && entryPerimeterOccupants >= perimeterMax) return false;
    return true;
  });

  const pool =
    eligible.length > 0
      ? eligible
      : waypoints.filter((wp) => {
          const d = distXZ(wp, entryPoint);
          return d >= safeBufferM && (d > perimeterRadiusM || entryPerimeterOccupants < perimeterMax);
        });

  if (pool.length === 0) {
    return null;
  }

  const recentSet = new Set(roamer.visitedWaypointIds.slice(-4));
  let bestScore = Infinity;
  let bestList: WholeMapWaypoint[] = [];

  for (const wp of pool) {
    const claimedPenalty = (claimedTargets.get(wp.id) ?? 0) * 100;
    const recentPenalty = recentSet.has(wp.id) ? 25 : 0;
    const entryProximityPenalty = distXZ(wp, entryPoint) <= perimeterRadiusM ? 15 : 0;
    const score = claimedPenalty + recentPenalty + entryProximityPenalty;

    if (score < bestScore) {
      bestScore = score;
      bestList = [wp];
    } else if (score === bestScore) {
      bestList.push(wp);
    }
  }

  if (bestList.length === 1) {
    return bestList[0] ?? null;
  }
  return rng ? rng.pick(bestList) : (bestList[0] ?? null);
}

/**
 * Advances all `whole_map` roamers across sector waypoints while preventing entry-buffer
 * intrusion, entry-perimeter congestion, and multi-roamer clustering.
 */
export function stepWholeMapRoamers(
  roamers: readonly WholeMapRoamerState[],
  waypoints: readonly WholeMapWaypoint[],
  entryPoint: Vec2XZ,
  dt = ROAMING_STEP_S,
  rng?: Rng,
  options?: WholeMapOptions,
): WholeMapRoamerState[] {
  const safeBufferM = Math.max(
    ROAMING_TUNING.entrySafeBufferM,
    options?.entrySafeBufferM ?? ROAMING_TUNING.entrySafeBufferM,
  );
  const sepRadius = Math.max(0.5, options?.separationRadiusM ?? 2.0);
  const byId = new Map<string, WholeMapWaypoint>();
  for (const wp of waypoints) {
    byId.set(wp.id, wp);
  }

  const nextList: WholeMapRoamerState[] = [];
  for (let i = 0; i < roamers.length; i++) {
    const r = roamers[i] as WholeMapRoamerState;
    const workingAll = [...nextList, ...roamers.slice(i)];

    let currentWaypointId = r.currentWaypointId;
    let targetWaypointId = r.targetWaypointId;
    let visited = r.visitedWaypointIds;

    let targetWp = byId.get(targetWaypointId);
    if (!targetWp || distXZ(targetWp, entryPoint) < safeBufferM || targetWaypointId === currentWaypointId) {
      const picked = pickNextWholeMapWaypoint(r, workingAll, waypoints, entryPoint, rng, options);
      if (picked) {
        targetWaypointId = picked.id;
        targetWp = picked;
      }
    }

    if (targetWp && distXZ(r.position, targetWp) <= r.arrivalRadiusM) {
      currentWaypointId = targetWp.id;
      visited = [...visited.slice(-7), currentWaypointId];
      const updatedForPick: WholeMapRoamerState = {
        ...r,
        currentWaypointId,
        targetWaypointId,
        visitedWaypointIds: visited,
      };
      const picked = pickNextWholeMapWaypoint(
        updatedForPick,
        workingAll,
        waypoints,
        entryPoint,
        rng,
        options,
      );
      if (picked) {
        targetWaypointId = picked.id;
        targetWp = picked;
      }
    }

    let vx = 0;
    let vz = 0;
    if (targetWp) {
      const dx = targetWp.x - r.position.x;
      const dz = targetWp.z - r.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1e-5) {
        vx = (dx / dist) * r.moveSpeed;
        vz = (dz / dist) * r.moveSpeed;
      }
    }

    // Entry safe buffer repulsion so trajectories steer around the >= 10 m entry zone.
    const entryDx = r.position.x - entryPoint.x;
    const entryDz = r.position.z - entryPoint.z;
    const entryDist = Math.hypot(entryDx, entryDz);
    if (entryDist < safeBufferM + 1.5 && entryDist > 1e-5) {
      const nx = entryDx / entryDist;
      const nz = entryDz / entryDist;
      const radialInward = vx * -nx + vz * -nz;
      if (radialInward > 0) {
        // Project velocity tangentially around the safe buffer.
        vx += nx * radialInward;
        vz += nz * radialInward;
      }
      if (entryDist < safeBufferM) {
        const push = (safeBufferM - entryDist + 0.5) * r.moveSpeed;
        vx += nx * push;
        vz += nz * push;
      }
    }

    // Separation from other whole-map roamers to avoid waypoint congestion.
    for (const other of workingAll) {
      if (other.id === r.id) continue;
      const sdx = r.position.x - other.position.x;
      const sdz = r.position.z - other.position.z;
      const sd = Math.hypot(sdx, sdz);
      if (sd < sepRadius && sd > 1e-5) {
        const push = ((sepRadius - sd) / sepRadius) * r.moveSpeed * 0.85;
        vx += (sdx / sd) * push;
        vz += (sdz / sd) * push;
      }
    }

    const clampedVel = clampVectorLength(vx, vz, r.moveSpeed);
    let nextPos = integrateVelocity(r.position, clampedVel, dt);
    const nextEntryDx = nextPos.x - entryPoint.x;
    const nextEntryDz = nextPos.z - entryPoint.z;
    const nextEntryDist = Math.hypot(nextEntryDx, nextEntryDz);
    if (nextEntryDist < safeBufferM && nextEntryDist > 1e-6) {
      nextPos = {
        x: entryPoint.x + (nextEntryDx / nextEntryDist) * safeBufferM,
        z: entryPoint.z + (nextEntryDz / nextEntryDist) * safeBufferM,
      };
    }

    const speed = Math.hypot(clampedVel.x, clampedVel.z);
    const nextHeading =
      speed > 0.05
        ? rotateHeadingToward(r.heading, Math.atan2(clampedVel.z, clampedVel.x), r.turnRateRadPerSec * dt)
        : r.heading;

    nextList.push({
      ...r,
      position: nextPos,
      velocity: clampedVel,
      heading: nextHeading,
      currentWaypointId,
      targetWaypointId,
      visitedWaypointIds: visited,
    });
  }

  return nextList;
}
