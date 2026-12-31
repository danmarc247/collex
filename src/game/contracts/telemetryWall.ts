/** The telemetry wall of Outpost I: where it hangs, who stands in front of it and which plaques are lit. */
import { SECTOR_01_ZONE_IDS, type Sector01ZoneId } from '../../sim/npc/hubProgression';
import { observeRun } from '../../sim/observations';
import { getSector1Progress } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';

export { nearTelemetryWall, TELEMETRY_WALL_SPOT } from '../../sim/level';

/** 3-bit mask of cleared Sector 01 Zones (bit i = SECTOR_01_ZONE_IDS[i]), zero allocations. */
export function clearedSector1ZoneMask(sim: Sim): number {
  const { zones } = getSector1Progress(sim);
  let mask = 0;
  for (let i = 0; i < SECTOR_01_ZONE_IDS.length; i++) {
    const id = SECTOR_01_ZONE_IDS[i] as Sector01ZoneId;
    if (zones[id].status === 'cleared') mask |= 1 << i;
  }
  if (mask !== 0) return mask;
  const raw = observeRun(sim)?.sectorsCleared ?? 0;
  const legacy = Number.isFinite(raw) ? Math.min(SECTOR_01_ZONE_IDS.length, Math.max(0, Math.floor(raw))) : 0;
  return legacy > 0 ? (1 << legacy) - 1 : 0;
}

/** The Sector 01 Zones whose boss is down. Old saves know only how many, so those light in order. */
export function clearedSector1Zones(sim: Sim): Sector01ZoneId[] {
  const { zones } = getSector1Progress(sim);
  const cleared = SECTOR_01_ZONE_IDS.filter((id) => zones[id].status === 'cleared');
  if (cleared.length > 0) return cleared;
  return SECTOR_01_ZONE_IDS.slice(0, Math.max(0, Math.floor(observeRun(sim)?.sectorsCleared ?? 0)));
}
