/**
 * What a save keeps about campaign Zones being played, for `save.ts` and `create.ts`. The resume point
 * needs the live Sector states, which themselves import `save.ts`; so `resumePoint.ts` registers here.
 */
import { z } from 'zod';
import type { Sim } from '../sim';
import { type PaidEnemies, paidEnemiesToSave } from './campaignXp';
import { applyZoneRuns, type ZoneRuns, ZoneRunsSchema, zoneRunsToSave } from './zoneRuns';

export interface ResumePoint {
  zoneId: string;
  floor: number;
}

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

interface ResumeSource {
  playedFloor(sim: Sim): ResumePoint | undefined;
  applyResumePoint(sim: Sim, point: ResumePoint | undefined): void;
}

let source: ResumeSource | null = null;

export function registerResumeSource(next: ResumeSource): void {
  source = next;
}

export function zoneFieldsToSave(sim: Sim): ZoneSaveFields {
  const paidEnemies = paidEnemiesToSave(sim);
  const zoneRuns = zoneRunsToSave(sim);
  const resume = source?.playedFloor(sim);
  return {
    ...(paidEnemies ? { paidEnemies } : {}),
    ...(zoneRuns ? { zoneRuns } : {}),
    ...(resume ? { resume } : {}),
  };
}

/** Call after the Sector progress is loaded: the resume point becomes a floor checkpoint in it. */
export function applyZoneFields(sim: Sim, save: ZoneSaveFields | null | undefined): void {
  applyZoneRuns(sim, save?.zoneRuns);
  source?.applyResumePoint(sim, save?.resume);
}
