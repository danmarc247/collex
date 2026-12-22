/** When the gate to Outpost II opens, and which outposts can be reached. */
import type { HubId } from '../../level/hubs/types';
import type { ZoneProgress } from './types';
import {
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  type Outpost2GateState,
  SECTOR1_ZONE_IDS,
  type Sector1ZoneId,
} from './zones.data';

export function areAllSector1ZonesCleared(zones: Readonly<Record<Sector1ZoneId, ZoneProgress>>): boolean {
  return SECTOR1_ZONE_IDS.every((id) => zones[id].status === 'cleared');
}

export function collectRemainingSector1ZoneIds(
  zones: Readonly<Record<Sector1ZoneId, ZoneProgress>>,
): Sector1ZoneId[] {
  const remaining: Sector1ZoneId[] = [];
  for (const id of SECTOR1_ZONE_IDS) {
    if (zones[id].status !== 'cleared') {
      remaining.push(id);
    }
  }
  return remaining;
}

export function buildUnlockedHubs(existing: readonly HubId[], outpost2Authorized: boolean): HubId[] {
  const unlocked = new Set<HubId>([OUTPOST_1_HUB_ID]);
  for (const hub of existing) {
    if (hub !== OUTPOST_2_HUB_ID) {
      unlocked.add(hub);
    }
  }
  if (outpost2Authorized) {
    unlocked.add(OUTPOST_2_HUB_ID);
  }
  return Array.from(unlocked);
}

export function resolveOutpost2Gate(
  zones: Readonly<Record<Sector1ZoneId, ZoneProgress>>,
  krollTransitAuthorized: boolean,
  telemetrySealSigned: boolean,
): { readonly outpost2GateState: Outpost2GateState; readonly canAccessOutpost2: boolean } {
  if (!areAllSector1ZonesCleared(zones)) {
    return {
      outpost2GateState: 'locked_zones',
      canAccessOutpost2: false,
    };
  }
  if (krollTransitAuthorized && telemetrySealSigned) {
    return {
      outpost2GateState: 'authorized_open',
      canAccessOutpost2: true,
    };
  }
  return {
    outpost2GateState: 'awaiting_exit_lore',
    canAccessOutpost2: false,
  };
}
