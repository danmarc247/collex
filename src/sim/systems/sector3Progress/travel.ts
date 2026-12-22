/** Which hub may be entered, and the reason if not. */

import type { HubId } from '../../level/hubs/types';
import { OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID } from '../sectorProgress';
import { collectRemainingSector3ZoneIds } from './gate';
import type { Sector3HubTravelCheckResult, Sector3ProgressState } from './types';
import { OUTPOST_3_HUB_ID, OUTPOST_4_HUB_ID, OUTPOST4_AWAITING_EXIT_LORE_PROMPT } from './zones.data';

/**
 * Strict Sector 3 -> Outpost IV hub travel gate.
 * Requires Outpost III authorization for `hub_gallery`, and blocks Outpost IV (`hub_bleach`) and
 * later hubs until all 3 Sector 3 zones reach `'cleared'` AND both pre-exit briefing & optic
 * telemetry authorizations are completed (`'authorized_open'`).
 */
export function canTravelFromSector3ToHub(
  state: Sector3ProgressState,
  hubId: HubId | string,
): Sector3HubTravelCheckResult {
  if (hubId === OUTPOST_1_HUB_ID || hubId === OUTPOST_2_HUB_ID) {
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  const remainingZoneIds = collectRemainingSector3ZoneIds(state.zones);

  if (hubId === OUTPOST_3_HUB_ID) {
    if (!state.outpost3Authorized) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: 'OUTPOST3_NOT_AUTHORIZED',
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if (hubId === OUTPOST_4_HUB_ID) {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Outpost IV locked until Sector 3 zones clear: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost4GateState === 'awaiting_exit_lore' || !state.canAccessOutpost4) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if (hubId === 'hub_collapse') {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Sector 3 incomplete; remaining zones: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost4GateState === 'awaiting_exit_lore' || !state.canAccessOutpost4) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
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
