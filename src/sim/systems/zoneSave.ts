/** Persistent fields for campaign zone runs. The registered sector owns its resume policy. */

import { z } from 'zod';
import type { ResumePoint } from '../content/sectorTravel';
import type { Sim } from '../world/sim';
import { type PaidEnemies, paidEnemiesToSave } from './campaignXp';
import {
  applyRepairs,
  type OutpostRepairs,
  OutpostRepairsSchema,
  repairsToSave,
} from './outpostRepairs/state';
import {
  applyRelayPartners,
  type RelayPartnersSave,
  RelayPartnersSchema,
  relayPartnersToSave,
} from './relayPartners/state';
import {
  applyReplayContracts,
  type ReplayContractsSave,
  ReplayContractsSchema,
  replayContractsToSave,
} from './replayContracts/state';
import { applyResumePoint, playedFloor } from './resumePoint';
import { applyInspectorTally, InspectorTallySchema, inspectorTallyToSave } from './rogueInspectors/state';
import type { InspectorTally } from './rogueInspectors/types';
import { applyZoneRuns, type ZoneRuns, ZoneRunsSchema, zoneRunsToSave } from './zoneRuns';

export type { ResumePoint };

export interface ZoneSaveFields {
  /** Enemies of open Zone runs that already gave their reward. */
  paidEnemies?: PaidEnemies;
  /** Seeds and opened containers of Zone runs. */
  zoneRuns?: ZoneRuns;
  /** The floor the game was closed on. */
  resume?: ResumePoint;
  /** Finished replays and cleared contracts. */
  replayContracts?: ReplayContractsSave;
  /** The operator on the line and the training of all three. */
  relayPartners?: RelayPartnersSave;
  /** Unused repairs and the restored outpost sites. */
  outpostRepairs?: OutpostRepairs;
  /** Rogue inspectors beaten, and how many of them as asked. */
  rogueInspectors?: InspectorTally;
}

export const MAX_ZONE_SAVE_KEY_LENGTH = 64;
export const MAX_ZONE_SAVE_ENTRIES = 32;

const FORBIDDEN_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const hasSafeOwnKeys = (v: unknown): boolean =>
  typeof v !== 'object' ||
  v === null ||
  Array.isArray(v) ||
  Object.keys(v as Record<string, unknown>).every((k) => !FORBIDDEN_RECORD_KEYS.has(k));

const SafeZoneSaveKeySchema = z
  .string()
  .min(1)
  .max(MAX_ZONE_SAVE_KEY_LENGTH)
  .refine((k) => !FORBIDDEN_RECORD_KEYS.has(k), { error: 'forbidden record key' });

const PaidEnemiesFloorsSchema = z
  .unknown()
  .refine(hasSafeOwnKeys, { error: 'forbidden record key' })
  .pipe(
    z
      .record(SafeZoneSaveKeySchema, z.array(z.number().int()).max(2000))
      .refine((floors) => Object.keys(floors).length <= MAX_ZONE_SAVE_ENTRIES, {
        error: `paidEnemies floor map must have at most ${MAX_ZONE_SAVE_ENTRIES} entries`,
      }),
  );

export const PaidEnemiesSchema = z
  .unknown()
  .refine(hasSafeOwnKeys, { error: 'forbidden record key' })
  .pipe(
    z
      .record(SafeZoneSaveKeySchema, PaidEnemiesFloorsSchema)
      .refine((zones) => Object.keys(zones).length <= MAX_ZONE_SAVE_ENTRIES, {
        error: `paidEnemies must have at most ${MAX_ZONE_SAVE_ENTRIES} zones`,
      }),
  );

/** Damaged records are dropped: without them the character is still whole. */
export const zoneSaveShape = {
  paidEnemies: PaidEnemiesSchema.optional().catch(undefined),
  zoneRuns: ZoneRunsSchema.optional().catch(undefined),
  resume: z
    .object({ zoneId: z.string().min(1).max(MAX_ZONE_SAVE_KEY_LENGTH), floor: z.number().int().min(1) })
    .optional()
    .catch(undefined),
  replayContracts: ReplayContractsSchema.optional().catch(undefined),
  relayPartners: RelayPartnersSchema.optional().catch(undefined),
  outpostRepairs: OutpostRepairsSchema.optional().catch(undefined),
  rogueInspectors: InspectorTallySchema.optional().catch(undefined),
};

export function zoneFieldsToSave(sim: Sim): ZoneSaveFields {
  const paidEnemies = paidEnemiesToSave(sim);
  const zoneRuns = zoneRunsToSave(sim);
  const resume = playedFloor(sim);
  const replayContracts = replayContractsToSave(sim);
  const relayPartners = relayPartnersToSave(sim);
  const outpostRepairs = repairsToSave(sim);
  const rogueInspectors = inspectorTallyToSave(sim);
  return {
    ...(paidEnemies ? { paidEnemies } : {}),
    ...(zoneRuns ? { zoneRuns } : {}),
    ...(resume ? { resume } : {}),
    ...(replayContracts ? { replayContracts } : {}),
    ...(relayPartners ? { relayPartners } : {}),
    ...(outpostRepairs ? { outpostRepairs } : {}),
    ...(rogueInspectors ? { rogueInspectors } : {}),
  };
}

/** Call after the Sector progress is loaded: the resume point becomes a floor checkpoint in it. */
export function applyZoneFields(sim: Sim, save: ZoneSaveFields | null | undefined): void {
  applyZoneRuns(sim, save?.zoneRuns);
  applyReplayContracts(sim, save?.replayContracts);
  applyRelayPartners(sim, save?.relayPartners);
  applyRepairs(sim, save?.outpostRepairs);
  applyInspectorTally(sim, save?.rogueInspectors);
  applyResumePoint(sim, save?.resume);
}
