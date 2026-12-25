/** The floor on which the next run in a Zone starts. */
import type { SectorProgressStateBase } from './types';

export function clampFloorCheckpointFor<Z extends string>(
  maxFloorsByZone: Readonly<Record<Z, number>>,
  zoneId: Z,
  floorIndex: number,
): number {
  const maxFloors = maxFloorsByZone[zoneId];
  if (!Number.isFinite(floorIndex)) {
    return 1;
  }
  return Math.max(1, Math.min(maxFloors, Math.floor(floorIndex)));
}

/** Returns the saved extraction floor checkpoint for `zoneId` (defaults to Floor `1`). */
export function getFloorCheckpointFor<Z extends string, S extends SectorProgressStateBase<Z>>(
  maxFloorsByZone: Readonly<Record<Z, number>>,
  state: S,
  zoneId: Z,
): number {
  const saved = state.floorCheckpoints[zoneId];
  return saved === undefined ? 1 : clampFloorCheckpointFor(maxFloorsByZone, zoneId, saved);
}

/**
 * Saves the player's current floor (`1..N`) on extraction so the next run in `zoneId`
 * resumes at that floor.
 */
export function saveFloorCheckpointFor<Z extends string, S extends SectorProgressStateBase<Z>>(
  maxFloorsByZone: Readonly<Record<Z, number>>,
  state: S,
  zoneId: Z,
  floorIndex: number,
): S {
  const clamped = clampFloorCheckpointFor(maxFloorsByZone, zoneId, floorIndex);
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
export function resetFloorCheckpointOnDeathFor<Z extends string, S extends SectorProgressStateBase<Z>>(
  state: S,
  zoneId: Z,
): S {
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
