/** Starts and ends a chassis trial. Every way out goes through `endTrial`. */

import type { TrialState } from '../../../world/provingTrials';
import { Position, Run } from '../../../world/traits';
import { isCampaignCleared } from '../../campaignXp';
import { getActiveChassisProfile } from '../../chassisProfiles';
import { emit, must, type SimInternal } from '../../internal';
import { selectProvingMode } from '../bay';
import { giveBack } from './loan';

/** Once all maps scale, every outpost offers the same trials. */
export function offersTrials(sim: SimInternal): boolean {
  const r = must(sim.world.get(Run));
  return Boolean(sim.provingBay) && r.scene === 'hub' && (r.depth === 0 || isCampaignCleared(sim));
}

export function startTrial(sim: SimInternal): boolean {
  const bay = sim.provingBay;
  if (!bay || !offersTrials(sim) || must(sim.world.get(Run)).flow !== 'playing') return false;
  if (bay.trial) endTrial(sim);
  const trial: TrialState = {
    id: getActiveChassisProfile(sim),
    phase: 'waiting',
    room: 0,
    t: 0,
    round: 0,
    beat: 0,
    held: 0,
    since: 0,
    retries: 0,
    sinceInside: [],
    outside: 0,
    loan: null,
    modeBefore: bay.mode,
  };
  bay.trial = trial;
  return true;
}

/** Gives everything back and clears the floor. Safe to call when no trial runs. */
export function endTrial(sim: SimInternal, cue: 'done' | 'left' = 'left'): void {
  const bay = sim.provingBay;
  const trial = bay?.trial;
  if (!bay || !trial) return;
  const lent = trial.loan !== null;
  giveBack(sim, trial);
  bay.trial = null;
  // Another setup chosen during the trial stays.
  if (lent && bay.mode === TRIAL_MODE && trial.modeBefore !== TRIAL_MODE)
    selectProvingMode(bay, trial.modeBefore);
  const at = sim.player?.get(Position) ?? bay.center;
  emit(sim, { type: 'trial', cue, x: at.x, z: at.z });
}

/** Every room uses the single target. */
export const TRIAL_MODE = 'single_standin';
