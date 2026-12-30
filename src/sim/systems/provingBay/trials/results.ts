/** The finished trials of a character: remembered and shown, worth nothing else. */

import { z } from 'zod';
import { TRIAL_IDS, type TrialId } from '../../../world/provingTrials.data';
import type { Sim } from '../../../world/sim';

declare module '../../../world/sim' {
  interface Sim {
    /** Chassis whose trial is finished. Missing until the first one is. */
    provingTrials?: TrialId[];
  }
}

const known = (value: readonly unknown[]): TrialId[] => TRIAL_IDS.filter((id) => value.includes(id));

/** Unknown entries are dropped and a damaged list reads as empty, so it never costs the character. */
export const ProvingTrialsSchema = z.array(z.unknown()).catch([]).transform(known);

export function rememberTrial(sim: Sim, id: TrialId): void {
  sim.provingTrials = known([...(sim.provingTrials ?? []), id]);
}

export function initProvingTrials(sim: Sim, saved: readonly TrialId[] | undefined): void {
  sim.provingTrials = saved?.length ? [...saved] : undefined;
}
