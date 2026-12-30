/** What the simulation would say while the review plays one clip, so that the figure holds itself as in the game. */
import { ENEMY_STATS, staggerStepsOf } from '../../../sim/tuning';
import { ENEMY_ANIM } from '../actors/anim-table';
import type { StanceSigns } from '../actors/stance';
import { deathSigns } from '../actors/stance/signs';
import type { StanceRole } from '../actors/stance/table';

/** `steps` after `act` began, `speed` in m/s for a figure that moves. */
export function stanceSigns(role: StanceRole, act: string, steps: number, speed: number): StanceSigns {
  const set = ENEMY_ANIM[role];
  const staggerSteps = staggerStepsOf(role, false);
  const calm: StanceSigns = {
    state: 'chase',
    steps,
    awake: true,
    speed: act === 'move' ? speed : 0,
    attack: 0,
    windup: 0,
    staggerSteps,
  };
  if (act.startsWith('Death_')) return deathSigns(steps);
  if (act === set.stagger || act.startsWith('Hit_'))
    return steps < staggerSteps ? { ...calm, state: 'stagger' } : calm;
  const attack = set.attack.indexOf(act);
  if (attack >= 0) {
    const { windup, active, recover } = ENEMY_STATS[role];
    if (steps < windup) return { ...calm, state: 'windup', attack };
    if (steps < windup + active) return { ...calm, state: 'strike', attack, steps: steps - windup };
    if (steps < windup + active + recover)
      return { ...calm, state: 'recover', attack, steps: steps - windup - active };
    return calm;
  }
  if (set.asleep.includes(act) && act !== set.idle) return { ...calm, state: 'idle', awake: false };
  return calm;
}
