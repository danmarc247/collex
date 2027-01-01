/**
 * One run through a campaign Zone: from the first deployment until its boss is dead. Closing the game,
 * dying and leaving for the outpost do not end it. During a run every floor keeps its seed, and a
 * container that was opened pays nothing again.
 */
import { z } from 'zod';
import { deriveSeed } from '../core';
import type { Tier } from '../items';
import type { Sim } from '../world/sim';
import { CONTRACT_IDS, type ContractId } from './replayContracts/types';

export interface ZoneRunRecord {
  finds?: { count: number; best: Tier };
  /** Seed of the open run; null between two runs. */
  seed: number | null;
  /** Runs finished so far; each one gives the next run other floors. */
  finished: number;
  /** Opened containers of the open run: floor, then places in the floor's prop list. */
  opened: Record<string, number[]>;
  /** Contracts of the open run; absent in an ordinary run. */
  contracts?: ContractId[] | undefined;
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
      finds: z
        .object({
          count: z.number().int().positive(),
          best: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
        })
        .optional()
        .catch(undefined),
      seed: z.number().int().nullable(),
      finished: z.number().int().min(0),
      opened: ZoneRunOpenedSchema,
      contracts: z.array(z.enum(CONTRACT_IDS)).max(2).optional().catch(undefined),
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

/** Pure lookup for the level generation worker. */
export function previewZoneRunSeed(sim: Sim, zoneId: string, worldSeed: number, label: string): number {
  const record = (sim as SimWithZoneRuns).zoneRuns?.[zoneId];
  // Keep old checkpoints loadable. Every new first Zone uses the same three floor plans.
  if (zoneId === 'corroded_noir') return record?.seed ?? deriveSeed(2, 'sector1:corroded_noir:0');
  const firstSeed = deriveSeed(worldSeed, label);
  return record?.seed ?? (record?.finished ? deriveSeed(firstSeed, `run:${record.finished}`) : firstSeed);
}

/** Seed of the Zone's open run. Without one, a run starts and gets its seed from `label`. */
export function zoneRunSeed(sim: Sim, zoneId: string, worldSeed: number, label: string): number {
  const record = recordOf(sim, zoneId);
  if (record.seed === null) delete record.finds;
  record.seed ??= previewZoneRunSeed(sim, zoneId, worldSeed, label);
  return record.seed;
}

/** True from the first deployment into the Zone until its boss is dead. */
export function isZoneRunOpen(sim: Sim, zoneId: string): boolean {
  const record = (sim as SimWithZoneRuns).zoneRuns?.[zoneId];
  return record !== undefined && record.seed !== null;
}

/** Seed of the Zone's open run; null between two runs. Starts nothing. */
export const openRunSeed = (sim: Sim, zoneId: string): number | null =>
  (sim as SimWithZoneRuns).zoneRuns?.[zoneId]?.seed ?? null;

/** Equipment on the floor counts even when the bag is full. */
export function noteGearDrop(sim: Sim, zone: string, tier: Tier): void {
  const record = (sim as SimWithZoneRuns).zoneRuns?.[zone];
  if (record?.seed == null) return;
  record.finds ??= { count: 0, best: tier };
  const finds = record.finds;
  finds.count++;
  if (tier > finds.best) finds.best = tier;
}

/** The boss death closes the seed before the separate clearance award is created. */
export function takeZoneFinds(sim: Sim, zone: string) {
  const record = recordOf(sim, zone);
  const finds = record.finds;
  delete record.finds;
  return finds;
}

export function endZoneRun(sim: Sim, zoneId: string): void {
  const record = recordOf(sim, zoneId);
  record.seed = null;
  record.finished++;
  record.opened = {};
  delete record.contracts;
}

/** Sets the contracts of the next run. False while a run is open: it keeps what it began with. */
export function setRunContracts(sim: Sim, zoneId: string, contracts: readonly ContractId[]): boolean {
  const record = recordOf(sim, zoneId);
  if (record.seed !== null) return false;
  if (contracts.length > 0) record.contracts = [...contracts];
  else delete record.contracts;
  return true;
}

/** Contracts of the Zone's open run; empty for an ordinary one. */
export function runContracts(sim: Sim, zoneId: string): readonly ContractId[] {
  return (sim as SimWithZoneRuns).zoneRuns?.[zoneId]?.contracts ?? [];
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
