/** Which beats the hero finished in this step. */

import { DODGE } from '../../../tuning';
import type { ProvingVec2 } from '../../../world/provingModes.data';
import type { TrialState } from '../../../world/provingTrials';
import { TRIAL_RULES } from '../../../world/provingTrials.data';
import type { SimInternal } from '../../internal';
import type { SkillEvent } from '../../skills';
import { ringOf } from './rooms';

/** Skill events travel in the event list of the step without being part of its type. */
type StepEvent = SimInternal['events'][number] | SkillEvent;

export interface StepDeeds {
  readonly cast: boolean;
  /** The weapon hit the target, or something the weapon set off did. A hit of a skill does not count. */
  readonly weaponHit: boolean;
}

/** Reads what the hero did from the events of this step. */
export function readDeeds(sim: SimInternal): StepDeeds {
  let cast = false;
  let hits = 0;
  for (const ev of sim.events as readonly StepEvent[]) {
    if (ev.type === 'skillCast') cast = true;
    else if (ev.type === 'hit' && !ev.player && isTarget(sim, ev)) hits++;
    // Each hit of a skill is also reported as a plain hit.
    else if (ev.type === 'skillHit' && isTarget(sim, ev)) hits--;
  }
  return { cast, weaponHit: hits > 0 };
}

const isTarget = (sim: SimInternal, ev: { target: number; x: number; z: number }): boolean =>
  sim.provingBay?.targets.some((t) => t.entityId === ev.target && t.x === ev.x && t.z === ev.z) ?? false;

/** Untouchable now, and in the mark at this moment or during the same dodge. */
export const dodgedThrough = (iframes: number, sinceInside: number): boolean =>
  iframes > 0 && sinceInside <= DODGE.iframes;

export interface HeroNow extends ProvingVec2 {
  readonly still: boolean;
}

/** Is the open beat done? Counts the held steps on the way. */
export function beatDone(
  trial: TrialState,
  centre: ProvingVec2,
  hero: HeroNow,
  deeds: StepDeeds,
  dodged: boolean,
): boolean {
  const now = ringOf(trial);
  if (!now) return false;
  const { beat, ring } = now;
  const inRing =
    ring !== null &&
    Math.hypot(hero.x - centre.x - ring.x, hero.z - centre.z - ring.z) <= TRIAL_RULES.ringRadius;
  switch (beat.do) {
    case 'dodge':
      return dodged;
    case 'skill':
      return deeds.cast;
    case 'weapon':
      return deeds.weaponHit && (!beat.inRing || inRing);
    case 'hold':
      if (inRing && hero.still) trial.held++;
      return trial.held >= beat.steps;
  }
}
