/** From floor to floor in a Zone of Sector III. There is no way back up. */
import type { Sim } from '../../../sim';
import { Position, Run } from '../../../traits';
import { readGalleryRuntime } from '../../../zones/galleryRuntime';
import {
  collectLiveHostiles,
  type DescendSector3FloorResult,
  ensureSector3State,
  enterLevel,
  getCachedWalkableTiles,
} from '../../flowState';
import { emit, must, run, type SimInternal } from '../../internal';
import {
  attemptBacktrackToFloor,
  type BacktrackAttemptResult,
  computeFloorDifficultyProfile,
  deriveFloorSeed,
  descendToNextFloor,
} from '../../sectorFloorDescent';
import { buildGalleryFloor } from './floor';

/**
 * Advances one-way through an open Descent Gate to the next sequential floor of the active
 * Sector 3 zone, sealing the previous floor and spawning escalated enemies.
 */
export function descendSector3Floor(sim: Sim): DescendSector3FloorResult {
  const s = sim as SimInternal;
  const s3 = ensureSector3State(s);
  const descent = s3.descent;
  const zoneId = s3.activeZoneId;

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

  if (readGalleryRuntime(s)?.triptych?.gate.blocksPath) {
    if (s.interactPressed) {
      const line = 'The light wall is up. Align the monoliths: left, centre, right.';
      emit(s, { type: 'bark', speaker: 'K-04', line });
    }
    return {
      ok: false,
      reason: 'light_wall_closed',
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

  s3.transitioningSector3 = true;
  s3.pendingDifficultyProfile = computeFloorDifficultyProfile(toFloor, descent.totalFloors, zoneId);
  s3.pendingZoneLevel = s3.zoneLevel;
  try {
    enterLevel(s, buildGalleryFloor(zoneId, floorSeed, toFloor), 'foundry', toFloor);
  } finally {
    s3.transitioningSector3 = false;
    s3.pendingDifficultyProfile = null;
    s3.pendingZoneLevel = null;
  }

  const pe = s.player;
  const pPos = pe ? must(pe.get(Position)) : s.level.start;
  const hostiles = collectLiveHostiles(s);
  const walkableTiles = getCachedWalkableTiles(s);
  const events = descendToNextFloor(descent, hostiles, {
    playerPos: { x: pPos.x, z: pPos.z },
    walkableTiles,
  });

  s3.bossEntity = null;
  s3.lastDescentEvents = [...events];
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

/** Enforces strict one-way descent in Sector 3 by rejecting any attempt to backtrack to an earlier floor. */
export function attemptSector3Backtrack(sim: Sim, targetFloor: number): BacktrackAttemptResult {
  const s3 = ensureSector3State(sim);
  if (!s3.descent) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: 0,
      reason: 'FLOOR_NOT_REACHED',
    };
  }
  return attemptBacktrackToFloor(s3.descent, targetFloor);
}
