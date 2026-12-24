/** The telemetry wall of Outpost I: where it hangs, who stands in front of it and which plaques are lit. */
import { SECTOR_01_ZONE_IDS, type Sector01ZoneId } from '../../sim/npc/hubProgression';
import { observeRun } from '../../sim/observations';
import { getSector1Progress } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';

/** On the north wall of the west wing, right of Kroll's desk and outside the reach of that station. */
export const TELEMETRY_WALL_SPOT = Object.freeze({ x: 8.9, z: 13.26 });
const REACH_M = 2.2;

/** Only Outpost I has the wall itself; the shortcut opens the panel in every outpost. */
export function nearTelemetryWall(
  run: { readonly scene: string; readonly depth: number },
  at: { readonly x: number; readonly z: number },
): boolean {
  if (run.scene !== 'hub' || run.depth !== 0) return false;
  return Math.hypot(at.x - TELEMETRY_WALL_SPOT.x, at.z - TELEMETRY_WALL_SPOT.z) <= REACH_M;
}

/** The Sector 01 Zones whose boss is down. Old saves know only how many, so those light in order. */
export function clearedSector1Zones(sim: Sim): Sector01ZoneId[] {
  const { zones } = getSector1Progress(sim);
  const cleared = SECTOR_01_ZONE_IDS.filter((id) => zones[id].status === 'cleared');
  if (cleared.length > 0) return cleared;
  return SECTOR_01_ZONE_IDS.slice(0, Math.max(0, Math.floor(observeRun(sim)?.sectorsCleared ?? 0)));
}
