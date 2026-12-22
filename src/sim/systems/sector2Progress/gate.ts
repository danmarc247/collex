/** Which zones are still open, the state of the gate to Outpost III, and the unlocked hubs. */

import type { HubId } from '../../level/hubs/types';
import { OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID, type ZoneProgress } from '../sectorProgress';
import { OUTPOST_3_HUB_ID, type Outpost3GateState, SECTOR2_ZONE_IDS, type Sector2ZoneId } from './zones.data';

export function areAllSector2ZonesCleared(zones: Readonly<Record<Sector2ZoneId, ZoneProgress>>): boolean {
  return SECTOR2_ZONE_IDS.every((id) => zones[id].status === 'cleared');
}

export function collectRemainingSector2ZoneIds(
  zones: Readonly<Record<Sector2ZoneId, ZoneProgress>>,
): Sector2ZoneId[] {
  const remaining: Sector2ZoneId[] = [];
  for (const id of SECTOR2_ZONE_IDS) {
    if (zones[id].status !== 'cleared') {
      remaining.push(id);
    }
  }
  return remaining;
}

export function buildSector2UnlockedHubs(existing: readonly HubId[], outpost3Authorized: boolean): HubId[] {
  const unlocked = new Set<HubId>([OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID]);
  for (const hub of existing) {
    if (hub !== OUTPOST_3_HUB_ID) {
      unlocked.add(hub);
    }
  }
  if (outpost3Authorized) {
    unlocked.add(OUTPOST_3_HUB_ID);
  }
  return Array.from(unlocked);
}

export function resolveOutpost3Gate(
  zones: Readonly<Record<Sector2ZoneId, ZoneProgress>>,
  foundryTransitAuthorized: boolean,
  foundryTelemetrySealSigned: boolean,
): { readonly outpost3GateState: Outpost3GateState; readonly canAccessOutpost3: boolean } {
  if (!areAllSector2ZonesCleared(zones)) {
    return {
      outpost3GateState: 'locked_zones',
      canAccessOutpost3: false,
    };
  }
  if (foundryTransitAuthorized && foundryTelemetrySealSigned) {
    return {
      outpost3GateState: 'authorized_open',
      canAccessOutpost3: true,
    };
  }
  return {
    outpost3GateState: 'awaiting_exit_lore',
    canAccessOutpost3: false,
  };
}
