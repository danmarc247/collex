/** Persistent fields for campaign zone runs. The registered sector owns its resume policy. */

import { z } from 'zod';
import type { ResumePoint } from '../content/sectorTravel';
import type { Sim } from '../world/sim';
import { type PaidEnemies, paidEnemiesToSave } from './campaignXp';
import { applyResumePoint, playedFloor } from './resumePoint';
import { applyZoneRuns, type ZoneRuns, ZoneRunsSchema, zoneRunsToSave } from './zoneRuns';

export type { ResumePoint };

export interface ZoneSaveFields {
  /** Enemies of open Zone runs that already gave their reward. */
  paidEnemies?: PaidEnemies;
  /** Seeds and opened containers of Zone runs. */
  zoneRuns?: ZoneRuns;
  /** The floor the game was closed on. */
  resume?: ResumePoint;
}

/** Damaged records are dropped: without them the character is still whole. */
export const zoneSaveShape = {
  paidEnemies: z
    .record(z.string(), z.record(z.string(), z.array(z.number().int()).max(2000)))
    .optional()
    .catch(undefined),
  zoneRuns: ZoneRunsSchema.optional().catch(undefined),
  resume: z
    .object({ zoneId: z.string().min(1), floor: z.number().int().min(1) })
    .optional()
    .catch(undefined),
};

export function zoneFieldsToSave(sim: Sim): ZoneSaveFields {
  const paidEnemies = paidEnemiesToSave(sim);
  const zoneRuns = zoneRunsToSave(sim);
  const resume = playedFloor(sim);
  return {
    ...(paidEnemies ? { paidEnemies } : {}),
    ...(zoneRuns ? { zoneRuns } : {}),
    ...(resume ? { resume } : {}),
  };
}

/** Call after the Sector progress is loaded: the resume point becomes a floor checkpoint in it. */
export function applyZoneFields(sim: Sim, save: ZoneSaveFields | null | undefined): void {
  applyZoneRuns(sim, save?.zoneRuns);
  applyResumePoint(sim, save?.resume);
}
