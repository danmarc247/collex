/** Gate resolution, remaining-zone collection, and unlocked-hub calculation. */
import type { HubId } from '../../level/hubs/types';
import type { OutpostGateState, SectorProgressConfig, SectorProgressStateBase, ZoneProgress } from './types';

export function isZoneEntryCleared(entry: ZoneProgress, requireBossDefeated: boolean): boolean {
  return requireBossDefeated ? entry.status === 'cleared' && entry.bossDefeated : entry.status === 'cleared';
}

export function areAllZonesCleared<Z extends string, H extends HubId, S extends SectorProgressStateBase<Z>>(
  config: SectorProgressConfig<Z, H, S>,
  zones: Readonly<Record<Z, ZoneProgress>>,
): boolean {
  return config.zoneIds.every((id) => isZoneEntryCleared(zones[id], config.requireBossDefeatedForClearance));
}

export function collectRemainingZoneIds<
  Z extends string,
  H extends HubId,
  S extends SectorProgressStateBase<Z>,
>(config: SectorProgressConfig<Z, H, S>, zones: Readonly<Record<Z, ZoneProgress>>): Z[] {
  const remaining: Z[] = [];
  for (const id of config.zoneIds) {
    if (!isZoneEntryCleared(zones[id], config.requireBossDefeatedForClearance)) {
      remaining.push(id);
    }
  }
  return remaining;
}

export function buildUnlockedHubs<Z extends string, H extends HubId, S extends SectorProgressStateBase<Z>>(
  config: SectorProgressConfig<Z, H, S>,
  existing: readonly HubId[],
  entryAuthorized: boolean,
  nextHubAuthorized: boolean,
): HubId[] {
  const unlocked = new Set<HubId>(config.baseHubs);
  const entryHubId = config.entryHub?.hubId;
  for (const hub of existing) {
    if (hub !== config.nextHubId && hub !== entryHubId) {
      unlocked.add(hub);
    }
  }
  if (entryHubId && (entryAuthorized || nextHubAuthorized)) {
    unlocked.add(entryHubId);
  }
  if (nextHubAuthorized) {
    unlocked.add(config.nextHubId);
  }
  return Array.from(unlocked);
}

export function resolveOutpostGate<Z extends string, H extends HubId, S extends SectorProgressStateBase<Z>>(
  config: SectorProgressConfig<Z, H, S>,
  zones: Readonly<Record<Z, ZoneProgress>>,
  transitAuthorized: boolean,
  telemetrySealSigned: boolean,
): { readonly gateState: OutpostGateState; readonly canAccessNextHub: boolean } {
  if (!areAllZonesCleared(config, zones)) {
    return {
      gateState: 'locked_zones',
      canAccessNextHub: false,
    };
  }
  if (transitAuthorized && telemetrySealSigned) {
    return {
      gateState: 'authorized_open',
      canAccessNextHub: true,
    };
  }
  return {
    gateState: 'awaiting_exit_lore',
    canAccessNextHub: false,
  };
}
