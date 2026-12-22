/** Which hub may be entered, and the reason if not. */

import type { HubId } from '../../level/hubs/types';
import { OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID } from '../sectorProgress';
import { collectRemainingSector2ZoneIds } from './gate';
import type { Sector2HubTravelCheckResult, Sector2ProgressState } from './types';
import { OUTPOST_3_HUB_ID, OUTPOST3_AWAITING_EXIT_LORE_PROMPT } from './zones.data';

/**
 * Strict Sector 2 -> Outpost III hub travel gate.
 * Blocks Outpost III (`hub_gallery`) and later hubs until all 3 Sector 2 zones reach `'cleared'`
 * AND both pre-exit lore authorizations are completed (`'authorized_open'`).
 */
export function canTravelFromSector2ToHub(
  state: Sector2ProgressState,
  hubId: HubId | string,
): Sector2HubTravelCheckResult {
  if (hubId === OUTPOST_1_HUB_ID || hubId === OUTPOST_2_HUB_ID) {
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  const remainingZoneIds = collectRemainingSector2ZoneIds(state.zones);

  if (hubId === OUTPOST_3_HUB_ID) {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Outpost III locked until Sector 2 zones clear: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost3GateState === 'awaiting_exit_lore' || !state.canAccessOutpost3) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: OUTPOST3_AWAITING_EXIT_LORE_PROMPT,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if (hubId === 'hub_bleach' || hubId === 'hub_collapse') {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Sector 2 incomplete; remaining zones: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost3GateState === 'awaiting_exit_lore' || !state.canAccessOutpost3) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: OUTPOST3_AWAITING_EXIT_LORE_PROMPT,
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
