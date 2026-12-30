/** The marks of a trial: which are on the floor now and what they cover. */

import type { ProvingVec2 } from '../../../world/provingModes.data';
import type { TrialMark, TrialState } from '../../../world/provingTrials';
import { TRIAL_RULES, type TrialStrike } from '../../../world/provingTrials.data';
import { angleDiff } from '../../internal';
import { roomOf } from './rooms';

const WHOLE = Math.PI * 2 - 1e-6;

export function markOf(strike: TrialStrike, centre: ProvingVec2, t: number): TrialMark {
  const { warn, arc, angle, range } = strike;
  const age = t - strike.at;
  return {
    shape: arc >= WHOLE ? 'circle' : 'cone',
    x: centre.x + strike.x,
    z: centre.z + strike.z,
    angle,
    arc,
    range,
    fill: Math.min(1, Math.max(0, age / warn)),
    left: warn - age,
  };
}

/** Does the mark cover this point? The feet count, not the outline of the body. */
export function insideMark(mark: Omit<TrialMark, 'fill' | 'left'>, spot: ProvingVec2): boolean {
  const dx = spot.x - mark.x;
  const dz = spot.z - mark.z;
  const d = Math.hypot(dx, dz);
  if (d > mark.range) return false;
  return (
    mark.shape === 'circle' || d < 1e-6 || Math.abs(angleDiff(Math.atan2(dx, dz), mark.angle)) <= mark.arc / 2
  );
}

/** The marks on the floor, with the ones that struck a moment ago. */
export function getActiveMarks(trial: TrialState, centre: ProvingVec2): TrialMark[] {
  if (trial.phase !== 'demo' && trial.phase !== 'live') return [];
  const out: TrialMark[] = [];
  for (const strike of roomOf(trial)?.strikes ?? []) {
    const age = trial.t - strike.at;
    if (age >= 0 && age <= strike.warn + TRIAL_RULES.flashSteps) out.push(markOf(strike, centre, trial.t));
  }
  return out;
}
