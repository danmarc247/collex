/** The floor on which the next run in a zone starts. */

import type { Sector2ProgressState } from './types';
import { SECTOR2_ZONE_MAX_FLOORS, type Sector2ZoneId } from './zones.data';

export function clampSector2FloorCheckpoint(zoneId: Sector2ZoneId, floorIndex: number): number {
  const maxFloors = SECTOR2_ZONE_MAX_FLOORS[zoneId];
  if (!Number.isFinite(floorIndex)) {
    return 1;
  }
  return Math.max(1, Math.min(maxFloors, Math.floor(floorIndex)));
}

/** Returns the saved extraction floor checkpoint for `zoneId` (defaults to Floor `1`). */
export function getSector2FloorCheckpoint(state: Sector2ProgressState, zoneId: Sector2ZoneId): number {
  const saved = state.floorCheckpoints[zoneId];
  return saved === undefined ? 1 : clampSector2FloorCheckpoint(zoneId, saved);
}

/**
 * Saves the player's current floor (`1..N`) on extraction so the next run in `zoneId`
 * resumes at that floor.
 */
export function saveSector2FloorCheckpoint(
  state: Sector2ProgressState,
  zoneId: Sector2ZoneId,
  floorIndex: number,
): Sector2ProgressState {
  const clamped = clampSector2FloorCheckpoint(zoneId, floorIndex);
  if (state.floorCheckpoints[zoneId] === clamped) {
    return state;
  }
  return {
    ...state,
    floorCheckpoints: {
      ...state.floorCheckpoints,
      [zoneId]: clamped,
    },
  };
}

/**
 * Resets `zoneId`'s floor checkpoint back to Floor `1` on player death.
 */
export function resetSector2FloorCheckpointOnDeath(
  state: Sector2ProgressState,
  zoneId: Sector2ZoneId,
): Sector2ProgressState {
  if (state.floorCheckpoints[zoneId] === 1) {
    return state;
  }
  return {
    ...state,
    floorCheckpoints: {
      ...state.floorCheckpoints,
      [zoneId]: 1,
    },
  };
}
