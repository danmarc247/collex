/** The floor a Zone starts from at the next visit. */
import type { SectorProgressState } from './types';
import { SECTOR1_ZONE_MAX_FLOORS, type Sector1ZoneId } from './zones.data';

export function clampFloorCheckpoint(zoneId: Sector1ZoneId, floorIndex: number): number {
  const maxFloors = SECTOR1_ZONE_MAX_FLOORS[zoneId];
  if (!Number.isFinite(floorIndex)) {
    return 1;
  }
  return Math.max(1, Math.min(maxFloors, Math.floor(floorIndex)));
}

/** Returns the saved extraction floor checkpoint for `zoneId` (defaults to Floor `1`). */
export function getFloorCheckpoint(state: SectorProgressState, zoneId: Sector1ZoneId): number {
  const saved = state.floorCheckpoints[zoneId];
  return saved === undefined ? 1 : clampFloorCheckpoint(zoneId, saved);
}

/**
 * Saves the player's current floor (`1..N`) on extraction so the next run in `zoneId`
 * resumes at that floor.
 */
export function saveFloorCheckpoint(
  state: SectorProgressState,
  zoneId: Sector1ZoneId,
  floorIndex: number,
): SectorProgressState {
  const clamped = clampFloorCheckpoint(zoneId, floorIndex);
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
export function resetFloorCheckpointOnDeath(
  state: SectorProgressState,
  zoneId: Sector1ZoneId,
): SectorProgressState {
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
