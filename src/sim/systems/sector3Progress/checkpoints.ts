/** The floor on which the next run in a zone starts. */

import type { Sector3ProgressState } from './types';
import { SECTOR3_ZONE_MAX_FLOORS, type Sector3ZoneId } from './zones.data';

export function clampSector3FloorCheckpoint(zoneId: Sector3ZoneId, floorIndex: number): number {
  const maxFloors = SECTOR3_ZONE_MAX_FLOORS[zoneId];
  if (!Number.isFinite(floorIndex)) {
    return 1;
  }
  return Math.max(1, Math.min(maxFloors, Math.floor(floorIndex)));
}

/** Returns the saved extraction floor checkpoint for `zoneId` (defaults to Floor `1`). */
export function getSector3FloorCheckpoint(state: Sector3ProgressState, zoneId: Sector3ZoneId): number {
  const saved = state.floorCheckpoints[zoneId];
  return saved === undefined ? 1 : clampSector3FloorCheckpoint(zoneId, saved);
}

/**
 * Saves the player's current floor (`1..N`) on extraction so the next run in `zoneId`
 * resumes at that floor.
 */
export function saveSector3FloorCheckpoint(
  state: Sector3ProgressState,
  zoneId: Sector3ZoneId,
  floorIndex: number,
): Sector3ProgressState {
  const clamped = clampSector3FloorCheckpoint(zoneId, floorIndex);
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
export function resetSector3FloorCheckpointOnDeath(
  state: Sector3ProgressState,
  zoneId: Sector3ZoneId,
): Sector3ProgressState {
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
