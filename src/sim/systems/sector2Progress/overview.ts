/** Summary of all zones: levels, status, counts and the zones that are still open. */

import type { Sector2Overview, Sector2ProgressState, Sector2ZoneOverviewEntry } from './types';
import { isSector2ZoneUnlocked } from './zoneRules';
import { SECTOR2_ZONE_IDS, SECTOR2_ZONE_SPECS, type Sector2ZoneId } from './zones.data';

/** Aggregates Sector 2 zone clearance labels, levels, floor counts, statuses, and remaining zone IDs. */
export function getSector2Overview(state: Sector2ProgressState): Sector2Overview {
  const zones: Sector2ZoneOverviewEntry[] = [];
  const remainingZoneIds: Sector2ZoneId[] = [];
  let clearedCount = 0;
  let inProgressCount = 0;
  let unclearedCount = 0;

  for (const zoneId of SECTOR2_ZONE_IDS) {
    const entry = state.zones[zoneId];
    const spec = SECTOR2_ZONE_SPECS[zoneId];
    if (entry.status === 'cleared') {
      clearedCount += 1;
    } else {
      remainingZoneIds.push(zoneId);
      if (entry.status === 'in_progress') {
        inProgressCount += 1;
      } else {
        unclearedCount += 1;
      }
    }

    zones.push({
      zoneId,
      label: spec.label,
      campaignZoneNumber: spec.campaignZoneNumber,
      floors: spec.floors,
      fixedZoneLevel: spec.fixedZoneLevel,
      bossName: spec.bossName,
      fixedBossLevel: spec.fixedBossLevel,
      unlocked: isSector2ZoneUnlocked(state, zoneId),
      status: entry.status,
      bossDefeated: entry.bossDefeated,
      mapEmptied: entry.mapEmptied,
    });
  }

  const totalCount = SECTOR2_ZONE_IDS.length;
  const allCleared = clearedCount === totalCount;

  return {
    zones,
    clearedCount,
    inProgressCount,
    unclearedCount,
    totalCount,
    remainingZoneIds,
    allCleared,
    outpost3GateState: state.outpost3GateState,
    foundryTransitAuthorized: state.foundryTransitAuthorized,
    foundryTelemetrySealSigned: state.foundryTelemetrySealSigned,
    canAccessOutpost3: state.canAccessOutpost3,
    summaryLabel: `${clearedCount} / ${totalCount} ZONES CLEARED`,
  };
}
