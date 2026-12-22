/** From floor to floor in a Zone of Sector I. There is no way back up. */
import type { Sim } from '../../../sim';
import { Position, Run } from '../../../traits';
import {
  collectLiveHostiles,
  type DescendSector1FloorResult,
  ensureSector1State,
  enterLevel,
  getCachedWalkableTiles,
} from '../../flowState';
import { must, run, type SimInternal } from '../../internal';
import {
  attemptBacktrackToFloor,
  type BacktrackAttemptResult,
  computeFloorDifficultyProfile,
  deriveFloorSeed,
  descendToNextFloor,
} from '../../sectorFloorDescent';
import { buildSector1Floor } from './floor';

/**
 * Advances one-way through an open Descent Gate to the next sequential floor of the active
 * Sector 1 zone, sealing the previous floor and spawning escalated enemies.
 */
export function descendSector1Floor(sim: Sim): DescendSector1FloorResult {
  const s = sim as SimInternal;
  const s1 = ensureSector1State(s);
  const descent = s1.descent;
  const zoneId = s1.activeZoneId;

  if (!descent || !zoneId) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      fromFloor: 0,
      toFloor: 0,
      totalFloors: 0,
      floorSeed: 0,
      events: [],
      descent: null,
    };
  }

  if (descent.currentFloor >= descent.totalFloors) {
    return {
      ok: false,
      reason: 'already_on_final_floor',
      zoneId,
      fromFloor: descent.currentFloor,
      toFloor: descent.currentFloor,
      totalFloors: descent.totalFloors,
      floorSeed: descent.currentFloorSeed,
      events: [],
      descent,
    };
  }

  if (!descent.descentGateOpen) {
    return {
      ok: false,
      reason: 'descent_gate_locked',
      zoneId,
      fromFloor: descent.currentFloor,
      toFloor: descent.currentFloor,
      totalFloors: descent.totalFloors,
      floorSeed: descent.currentFloorSeed,
      events: [],
      descent,
    };
  }

  const fromFloor = descent.currentFloor;
  const toFloor = fromFloor + 1;
  const floorSeed = deriveFloorSeed(descent.zoneSeed, toFloor);

  s1.transitioningSector1 = true;
  s1.pendingDifficultyProfile = computeFloorDifficultyProfile(toFloor, descent.totalFloors, zoneId);
  try {
    enterLevel(s, buildSector1Floor(zoneId, floorSeed, toFloor), 'tenement', toFloor);
  } finally {
    s1.transitioningSector1 = false;
    s1.pendingDifficultyProfile = null;
  }

  const pe = s.player;
  const pPos = pe ? must(pe.get(Position)) : s.level.start;
  const hostiles = collectLiveHostiles(s);
  const walkableTiles = getCachedWalkableTiles(s);
  const events = descendToNextFloor(descent, hostiles, {
    playerPos: { x: pPos.x, z: pPos.z },
    walkableTiles,
  });

  s1.bossEntity = null;
  s1.lastDescentEvents = [...events];
  const rr = run(s.world);
  rr.exitOpen = false;
  s.world.set(Run, rr);

  return {
    ok: true,
    zoneId,
    fromFloor,
    toFloor,
    totalFloors: descent.totalFloors,
    floorSeed,
    events,
    descent,
  };
}

/** Enforces strict one-way descent by rejecting any attempt to backtrack to an earlier floor. */
export function attemptSector1Backtrack(sim: Sim, targetFloor: number): BacktrackAttemptResult {
  const s1 = ensureSector1State(sim);
  if (!s1.descent) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: 0,
      reason: 'FLOOR_NOT_REACHED',
    };
  }
  return attemptBacktrackToFloor(s1.descent, targetFloor);
}
