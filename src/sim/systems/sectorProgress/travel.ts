/** Whether a trip to another outpost or to the last Sector is allowed. */
import type { HubId } from '../../level/hubs/types';
import { collectRemainingSector1ZoneIds } from './gate';
import type { HubTravelCheckResult, SectorProgressState } from './types';
import { AWAITING_EXIT_LORE_PROMPT, OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID } from './zones.data';

/**
 * Strict hub travel gate. Blocks Outpost II (`hub_foundry`) and later hubs until all Sector 1
 * zones reach `'cleared'` AND both pre-exit lore authorizations are completed (`'authorized_open'`).
 */
export function canTravelToHub(state: SectorProgressState, hubId: HubId | string): HubTravelCheckResult {
  if (hubId === OUTPOST_1_HUB_ID) {
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  const remainingZoneIds = collectRemainingSector1ZoneIds(state.zones);

  if (hubId === OUTPOST_2_HUB_ID) {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Outpost II locked until Sector 1 zones clear: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost2GateState === 'awaiting_exit_lore' || !state.canAccessOutpost2) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: AWAITING_EXIT_LORE_PROMPT,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if (hubId === 'hub_gallery' || hubId === 'hub_bleach' || hubId === 'hub_collapse') {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Sector 1 incomplete; remaining zones: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost2GateState === 'awaiting_exit_lore' || !state.canAccessOutpost2) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: AWAITING_EXIT_LORE_PROMPT,
      };
    }
    if (!state.unlockedHubs.includes(hubId)) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: `Hub ${hubId} has not been unlocked yet`,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  return {
    allowed: false,
    hubId,
    remainingZoneIds,
    reason: `Unknown hub destination: ${hubId}`,
  };
}

/**
 * Pure read-only final-map lock invariant predicate.
 * Remains `false` until every sector in `requiredSectors` is present in `completedSectors`.
 */
export function isFinalSectorUnlocked(
  completedSectors: Iterable<string>,
  requiredSectors: Iterable<string>,
): boolean {
  const required = Array.from(requiredSectors);
  if (required.length === 0) {
    return false;
  }
  const completed = new Set(completedSectors);
  return required.every((sectorId) => completed.has(sectorId));
}
