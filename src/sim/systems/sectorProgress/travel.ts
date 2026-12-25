/** Strict hub travel gate for a sector's progression state. */
import type { HubId } from '../../level/hubs/types';
import { collectRemainingZoneIds } from './gate';
import type { HubTravelCheckResultOf, SectorProgressConfig, SectorProgressStateBase } from './types';

/**
 * Checks whether travel to `hubId` is allowed under `config` and `state`, returning
 * remaining uncleared zones and diegetic exit-lore prompts when blocked.
 */
export function canTravelToHubFor<Z extends string, H extends HubId, S extends SectorProgressStateBase<Z>>(
  config: SectorProgressConfig<Z, H, S>,
  state: S,
  hubId: HubId | string,
): HubTravelCheckResultOf<Z> {
  if ((config.baseHubs as readonly string[]).includes(hubId)) {
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  const remainingZoneIds = collectRemainingZoneIds(config, state.zones);
  const gate = config.readGate(state);

  if (config.entryHub && hubId === config.entryHub.hubId) {
    if (!gate.entryAuthorized) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: config.entryHub.deniedReason,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if (hubId === config.nextHubId) {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `${config.nextOutpostLabel} locked until ${config.sectorLabel} zones clear: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (gate.gateState === 'awaiting_exit_lore' || !gate.canAccessNextHub) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: config.awaitingExitLorePrompt,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if ((config.laterHubIds as readonly string[]).includes(hubId)) {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `${config.sectorLabel} incomplete; remaining zones: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (gate.gateState === 'awaiting_exit_lore' || !gate.canAccessNextHub) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: config.awaitingExitLorePrompt,
      };
    }
    if (!(state.unlockedHubs as readonly string[]).includes(hubId)) {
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
