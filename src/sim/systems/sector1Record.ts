/** What the telemetry wall of Outpost I records about Sector I: rares killed and the fastest finished run. */
import { aggregateTelemetryWall, type HubTelemetryWall, SECTOR_01_ZONE_IDS } from '../npc/hubProgression';
import type { Sim } from '../world/sim';
import { ensureSector1State, liveSector1States } from './flowState';
import { run, type SimInternal } from './internal';
import { inActivePrologue } from './prologueStep';
import { isZoneRunOpen } from './zoneRuns';

export interface Sector1Record {
  rares: number;
  /** Steps of the shortest run from the first deployment into a Zone until its boss was dead. */
  fastestTicks: number | null;
  /** Steps spent in each open run. `UNKNOWN_START`: it began before runs were timed and is not logged. */
  runTicks: Record<string, number>;
}

const UNKNOWN_START = -1;

declare module '../world/sim' {
  interface Sim {
    sector1Record?: Sector1Record;
  }
}

/** Call after the Zone runs of the save are restored. */
export function initSector1Record(sim: Sim, wall: HubTelemetryWall | undefined): void {
  const runTicks = { ...wall?.runTicks };
  for (const id of SECTOR_01_ZONE_IDS) {
    if (isZoneRunOpen(sim, id)) runTicks[id] ??= UNKNOWN_START;
  }
  sim.sector1Record = {
    rares: wall?.raresNeutralized ?? 0,
    fastestTicks: wall?.fastestExtractionTicks ?? null,
    runTicks,
  };
}

/** Once per step, after the kills of the step. The kill of the Zone boss closes the run. */
export function stepSector1Record(sim: SimInternal): void {
  const record = sim.sector1Record;
  const r = run(sim.world);
  if (!record || r.scene !== 'tenement' || inActivePrologue(sim)) return;
  for (const ev of sim.events) if (ev.type === 'death' && ev.elite) record.rares++;

  const zoneId = liveSector1States.get(sim.world)?.activeZoneId;
  if (!zoneId) return;
  const ticks = record.runTicks[zoneId];
  if (isZoneRunOpen(sim, zoneId)) {
    if (ticks !== UNKNOWN_START) record.runTicks[zoneId] = (ticks ?? 0) + 1;
  } else if (ticks !== undefined) {
    delete record.runTicks[zoneId];
    if (ticks !== UNKNOWN_START) record.fastestTicks = Math.min(record.fastestTicks ?? ticks, ticks);
  }
}

/** The wall for the save; undefined while there is nothing to keep. */
export function sector1RecordToSave(sim: Sim): HubTelemetryWall | undefined {
  const record = sim.sector1Record;
  if (!record) return undefined;
  const timed = Object.keys(record.runTicks).length > 0;
  if (record.rares === 0 && record.fastestTicks === null && !timed) return undefined;
  const { zones } = ensureSector1State(sim).progress;
  return {
    ...aggregateTelemetryWall({
      clearedZoneIds: SECTOR_01_ZONE_IDS.filter((id) => zones[id].status === 'cleared'),
      bossDefeated: SECTOR_01_ZONE_IDS.every((id) => zones[id].bossDefeated),
      raresNeutralized: record.rares,
      fastestExtractionTicks: record.fastestTicks,
    }),
    ...(timed ? { runTicks: { ...record.runTicks } } : {}),
  };
}
