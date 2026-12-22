/** From floor to floor in a Zone of Sector II. There is no way back up. */
import type { Sim } from '../../../sim';
import { Position, Run } from '../../../traits';
import {
  collectLiveHostiles,
  type DescendSector2FloorResult,
  ensureSector2State,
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
import { buildFoundryFloor } from './floor';

/**
 * Advances one-way through an open Descent Gate to the next sequential floor of the active
 * Sector 2 zone, sealing the previous floor and spawning escalated enemies.
 */
export function descendSector2Floor(sim: Sim): DescendSector2FloorResult {
  const s = sim as SimInternal;
  const s2 = ensureSector2State(s);
  const descent = s2.descent;
  const zoneId = s2.activeZoneId;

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

  s2.transitioningSector2 = true;
  s2.pendingDifficultyProfile = computeFloorDifficultyProfile(toFloor, descent.totalFloors, zoneId);
  s2.pendingZoneLevel = s2.zoneLevel;
  s2.pendingZoneId = zoneId;
  try {
    enterLevel(s, buildFoundryFloor(zoneId, floorSeed, toFloor), 'foundry', toFloor);
  } finally {
    s2.transitioningSector2 = false;
    s2.pendingDifficultyProfile = null;
    s2.pendingZoneLevel = null;
    s2.pendingZoneId = null;
  }

  const pe = s.player;
  const pPos = pe ? must(pe.get(Position)) : s.level.start;
  const hostiles = collectLiveHostiles(s);
  const walkableTiles = getCachedWalkableTiles(s);
  const events = descendToNextFloor(descent, hostiles, {
    playerPos: { x: pPos.x, z: pPos.z },
    walkableTiles,
  });

  s2.bossEntity = null;
  s2.lastDescentEvents = [...events];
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

/** Enforces strict one-way descent in Sector 2 by rejecting any attempt to backtrack to an earlier floor. */
export function attemptSector2Backtrack(sim: Sim, targetFloor: number): BacktrackAttemptResult {
  const s2 = ensureSector2State(sim);
  if (!s2.descent) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: 0,
      reason: 'FLOOR_NOT_REACHED',
    };
  }
  return attemptBacktrackToFloor(s2.descent, targetFloor);
}
