/** Summary of all zones: levels, status, counts and the zones that are still open. */

import type { Sector3Overview, Sector3ProgressState, Sector3ZoneOverviewEntry } from './types';
import { isSector3ZoneUnlocked } from './zoneRules';
import { SECTOR3_ZONE_CONFIGS, SECTOR3_ZONE_IDS, type Sector3ZoneId } from './zones.data';

/** Aggregates Sector 3 zone clearance labels, levels, floor counts, statuses, and remaining zone IDs. */
export function getSector3Overview(state: Sector3ProgressState): Sector3Overview {
  const zones: Sector3ZoneOverviewEntry[] = [];
  const remainingZoneIds: Sector3ZoneId[] = [];
  let clearedCount = 0;
  let inProgressCount = 0;
  let unclearedCount = 0;

  for (const zoneId of SECTOR3_ZONE_IDS) {
    const entry = state.zones[zoneId];
    const config = SECTOR3_ZONE_CONFIGS[zoneId];
    if (entry.status === 'cleared' && entry.bossDefeated) {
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
      label: config.label,
      campaignZoneNumber: config.campaignZoneNumber,
      floors: config.floors,
      fixedZoneLevel: config.fixedZoneLevel,
      bossName: config.bossName,
      fixedBossLevel: config.fixedBossLevel,
      unlocked: isSector3ZoneUnlocked(state, zoneId),
      status: entry.status,
      bossDefeated: entry.bossDefeated,
      mapEmptied: entry.mapEmptied,
    });
  }

  const totalCount = SECTOR3_ZONE_IDS.length;
  const allCleared = clearedCount === totalCount;

  return {
    zones,
    clearedCount,
    inProgressCount,
    unclearedCount,
    totalCount,
    remainingZoneIds,
    allCleared,
    outpost3Authorized: state.outpost3Authorized,
    outpost4GateState: state.outpost4GateState,
    galleryTransitAuthorized: state.galleryTransitAuthorized,
    galleryTelemetrySealSigned: state.galleryTelemetrySealSigned,
    canAccessOutpost4: state.canAccessOutpost4,
    summaryLabel: `${clearedCount} / ${totalCount} ZONES CLEARED`,
  };
}
