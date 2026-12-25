/** Generic zone overview aggregator shared by sectors with canonical zone specs. */
import type { HubId } from '../../level/hubs/types';
import { isZoneEntryCleared } from './gate';
import type {
  SectorOverviewCore,
  SectorProgressConfig,
  SectorProgressStateBase,
  ZoneOverviewEntryOf,
  ZoneOverviewSpec,
} from './types';
import { isZoneUnlockedFor } from './zoneRules';

/** Aggregates zone labels, levels, floor counts, statuses, and remaining zone IDs. */
export function buildSectorOverviewCore<
  Z extends string,
  H extends HubId,
  S extends SectorProgressStateBase<Z>,
  N extends number,
  B extends string,
>(
  config: SectorProgressConfig<Z, H, S>,
  specs: Readonly<Record<Z, ZoneOverviewSpec<Z, N, B>>>,
  state: S,
): SectorOverviewCore<Z, N> {
  const zones: ZoneOverviewEntryOf<Z, N>[] = [];
  const remainingZoneIds: Z[] = [];
  let clearedCount = 0;
  let inProgressCount = 0;
  let unclearedCount = 0;

  for (const zoneId of config.zoneIds) {
    const entry = state.zones[zoneId];
    const spec = specs[zoneId];
    if (isZoneEntryCleared(entry, config.requireBossDefeatedForClearance)) {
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
      unlocked: isZoneUnlockedFor(config, state, zoneId),
      status: entry.status,
      bossDefeated: entry.bossDefeated,
      mapEmptied: entry.mapEmptied,
    });
  }

  const totalCount = config.zoneIds.length;
  const allCleared = clearedCount === totalCount;

  return {
    zones,
    clearedCount,
    inProgressCount,
    unclearedCount,
    totalCount,
    remainingZoneIds,
    allCleared,
    summaryLabel: `${clearedCount} / ${totalCount} ZONES CLEARED`,
  };
}
