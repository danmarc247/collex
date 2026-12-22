/** Progress as the gate panel shows it. */
import type { Sector1Overview, Sector1ZoneOverviewEntry, SectorProgressState } from './types';
import { SECTOR1_ZONE_IDS, SECTOR1_ZONE_LABELS, type Sector1ZoneId } from './zones.data';

/** Aggregates Sector 1 zone clearance labels, statuses, counts, and remaining zone IDs. */
export function getSector1Overview(state: SectorProgressState): Sector1Overview {
  const zones: Sector1ZoneOverviewEntry[] = [];
  const remainingZoneIds: Sector1ZoneId[] = [];
  let clearedCount = 0;
  let inProgressCount = 0;
  let unclearedCount = 0;

  for (const zoneId of SECTOR1_ZONE_IDS) {
    const entry = state.zones[zoneId];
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
      label: SECTOR1_ZONE_LABELS[zoneId],
      status: entry.status,
      bossDefeated: entry.bossDefeated,
      mapEmptied: entry.mapEmptied,
    });
  }

  const totalCount = SECTOR1_ZONE_IDS.length;
  const allCleared = clearedCount === totalCount;

  return {
    zones,
    clearedCount,
    inProgressCount,
    unclearedCount,
    totalCount,
    remainingZoneIds,
    allCleared,
    outpost2GateState: state.outpost2GateState,
    krollTransitAuthorized: state.krollTransitAuthorized,
    telemetrySealSigned: state.telemetrySealSigned,
    canAccessOutpost2: state.canAccessOutpost2,
    summaryLabel: `${clearedCount} / ${totalCount} ZONES CLEARED`,
  };
}
