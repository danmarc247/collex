/**
 * One run through a campaign Zone: from the first deployment until its boss is dead. Closing the game,
 * dying and leaving for the outpost do not end it. During a run every floor keeps its seed, and a
 * container that was opened pays nothing again.
 */
import { z } from 'zod';
import { deriveSeed } from '../core';
import type { Sim } from '../world/sim';

export interface ZoneRunRecord {
  /** Seed of the open run; null between two runs. */
  seed: number | null;
  /** Runs finished so far; each one gives the next run other floors. */
  finished: number;
  /** Opened containers of the open run: floor, then places in the floor's prop list. */
  opened: Record<string, number[]>;
}

export type ZoneRuns = Record<string, ZoneRunRecord>;

export const MAX_ZONE_RUN_KEY_LENGTH = 64;
export const MAX_ZONE_RUN_ENTRIES = 32;

const ZoneRunOpenedSchema = z
  .record(z.string().min(1).max(MAX_ZONE_RUN_KEY_LENGTH), z.array(z.number().int().min(0)).max(2000))
  .refine((floors) => Object.keys(floors).length <= MAX_ZONE_RUN_ENTRIES, {
    error: `zoneRuns opened map must have at most ${MAX_ZONE_RUN_ENTRIES} floors`,
  });

export const ZoneRunsSchema = z
  .record(
    z.string().min(1).max(MAX_ZONE_RUN_KEY_LENGTH),
    z.object({
      seed: z.number().int().nullable(),
      finished: z.number().int().min(0),
      opened: ZoneRunOpenedSchema,
    }),
  )
  .refine((zones) => Object.keys(zones).length <= MAX_ZONE_RUN_ENTRIES, {
    error: `zoneRuns must have at most ${MAX_ZONE_RUN_ENTRIES} zones`,
  });

type SimWithZoneRuns = Sim & { zoneRuns?: ZoneRuns };

function recordOf(sim: Sim, zoneId: string): ZoneRunRecord {
  const s = sim as SimWithZoneRuns;
  s.zoneRuns ??= {};
  s.zoneRuns[zoneId] ??= { seed: null, finished: 0, opened: {} };
  return s.zoneRuns[zoneId];
}

/** Seed of the Zone's open run. Without one, a run starts and gets its seed from `label`. */
export function zoneRunSeed(sim: Sim, zoneId: string, worldSeed: number, label: string): number {
  const record = recordOf(sim, zoneId);
  const firstSeed = deriveSeed(worldSeed, label);
  record.seed ??= record.finished === 0 ? firstSeed : deriveSeed(firstSeed, `run:${record.finished}`);
  return record.seed;
}

/** True from the first deployment into the Zone until its boss is dead. */
export function isZoneRunOpen(sim: Sim, zoneId: string): boolean {
  const record = (sim as SimWithZoneRuns).zoneRuns?.[zoneId];
  return record !== undefined && record.seed !== null;
}

export function endZoneRun(sim: Sim, zoneId: string): void {
  const record = recordOf(sim, zoneId);
  record.seed = null;
  record.finished++;
  record.opened = {};
}

/** Marks a container as opened. False when it was opened before in this run and so pays nothing. */
export function openContainer(sim: Sim, zoneId: string, floor: number, place: number): boolean {
  const record = recordOf(sim, zoneId);
  const opened = record.opened[floor] ?? [];
  if (opened.includes(place)) return false;
  if (record.seed !== null) record.opened[floor] = [...opened, place];
  return true;
}

/** True when the container was opened before in the open run. */
export function isContainerOpen(sim: Sim, zoneId: string, floor: number, place: number): boolean {
  return recordOf(sim, zoneId).opened[floor]?.includes(place) ?? false;
}

/** Zone runs for the save; undefined when there are none. */
export function zoneRunsToSave(sim: Sim): ZoneRuns | undefined {
  const runs = (sim as SimWithZoneRuns).zoneRuns;
  return runs && Object.keys(runs).length > 0 ? structuredClone(runs) : undefined;
}

export function applyZoneRuns(sim: Sim, runs: ZoneRuns | undefined): void {
  (sim as SimWithZoneRuns).zoneRuns = runs ? structuredClone(runs) : undefined;
}
