/** Which zones are still open, the state of the gate to Outpost IV, and the unlocked hubs. */

import type { HubId } from '../../level/hubs/types';
import { OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID, type ZoneProgress } from '../sectorProgress';
import {
  OUTPOST_3_HUB_ID,
  OUTPOST_4_HUB_ID,
  type Outpost4GateState,
  SECTOR3_ZONE_IDS,
  type Sector3ZoneId,
} from './zones.data';

export function areAllSector3ZonesCleared(zones: Readonly<Record<Sector3ZoneId, ZoneProgress>>): boolean {
  return SECTOR3_ZONE_IDS.every((id) => zones[id].status === 'cleared' && zones[id].bossDefeated);
}

export function collectRemainingSector3ZoneIds(
  zones: Readonly<Record<Sector3ZoneId, ZoneProgress>>,
): Sector3ZoneId[] {
  const remaining: Sector3ZoneId[] = [];
  for (const id of SECTOR3_ZONE_IDS) {
    if (zones[id].status !== 'cleared' || !zones[id].bossDefeated) {
      remaining.push(id);
    }
  }
  return remaining;
}

export function buildSector3UnlockedHubs(
  existing: readonly HubId[],
  outpost3Authorized: boolean,
  outpost4Authorized: boolean,
): HubId[] {
  const unlocked = new Set<HubId>([OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID]);
  for (const hub of existing) {
    if (hub !== OUTPOST_3_HUB_ID && hub !== OUTPOST_4_HUB_ID) {
      unlocked.add(hub);
    }
  }
  if (outpost3Authorized) {
    unlocked.add(OUTPOST_3_HUB_ID);
  }
  if (outpost4Authorized) {
    unlocked.add(OUTPOST_3_HUB_ID);
    unlocked.add(OUTPOST_4_HUB_ID);
  }
  return Array.from(unlocked);
}

export function resolveOutpost4Gate(
  zones: Readonly<Record<Sector3ZoneId, ZoneProgress>>,
  galleryTransitAuthorized: boolean,
  galleryTelemetrySealSigned: boolean,
): { readonly outpost4GateState: Outpost4GateState; readonly canAccessOutpost4: boolean } {
  if (!areAllSector3ZonesCleared(zones)) {
    return {
      outpost4GateState: 'locked_zones',
      canAccessOutpost4: false,
    };
  }
  if (galleryTransitAuthorized && galleryTelemetrySealSigned) {
    return {
      outpost4GateState: 'authorized_open',
      canAccessOutpost4: true,
    };
  }
  return {
    outpost4GateState: 'awaiting_exit_lore',
    canAccessOutpost4: false,
  };
}
