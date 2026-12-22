/** Reads the saved record: which zones count as cleared, and the counter of rares. */

import {
  type HubTelemetryWall,
  SECTOR_01_TOTAL_ZONES,
  SECTOR_01_ZONE_IDS,
  type Sector01ZoneId,
} from '../../../sim/npc/hubProgression';
import { LEGACY_WING_TO_ZONE } from './directory.data';

export function resolveClearedZoneSet(wall: HubTelemetryWall | null | undefined): Set<Sector01ZoneId> {
  const cleared = new Set<Sector01ZoneId>();
  if (!wall) return cleared;

  if (Array.isArray(wall.clearedZoneIds) && wall.clearedZoneIds.length > 0) {
    for (const id of wall.clearedZoneIds) {
      if ((SECTOR_01_ZONE_IDS as readonly string[]).includes(id)) {
        cleared.add(id);
      }
    }
  } else if (Array.isArray(wall.clearedWingIds) && wall.clearedWingIds.length > 0) {
    for (const wid of wall.clearedWingIds) {
      const mapped = LEGACY_WING_TO_ZONE[wid];
      if (mapped) cleared.add(mapped);
    }
  }

  const rawCount = wall.zonesCleared ?? wall.wingsCleared;
  const targetCount = Number.isFinite(rawCount)
    ? Math.max(0, Math.min(SECTOR_01_TOTAL_ZONES, Math.floor(rawCount)))
    : 0;
  for (const id of SECTOR_01_ZONE_IDS) {
    if (cleared.size >= targetCount) break;
    cleared.add(id);
  }
  return cleared;
}

export function formatRaresValue(raresNeutralized: number | undefined): string {
  const clean =
    typeof raresNeutralized === 'number' && Number.isFinite(raresNeutralized)
      ? Math.max(0, Math.floor(raresNeutralized))
      : 0;
  return String(clean).padStart(2, '0');
}
