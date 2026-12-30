/** How cold slows an enemy: its steps, its attack phases and the pauses between attacks. */
import type { Entity } from 'koota';
import type { EnemyKind } from '../level';
import type { EnemyAnim } from '../world/traits';
import { enemyActionSpeedMult, enemyMoveSpeedMult } from './ailmentCombos';
import { getWorldState } from './ailmentCombos/state';
import type { SimInternal } from './internal';

/** Whether a timer slowed to `mult` of its speed advances in this step. */
function advancesAt(mult: number, tick: number): boolean {
  return mult >= 1 || Math.floor(tick * mult) !== Math.floor((tick - 1) * mult);
}

/** The slowed wind-up is fixed when it begins, so the marker and the strike always agree. */
export function slowedWindup(sim: SimInternal, e: Entity, steps: number): number {
  return Math.round(steps / enemyActionSpeedMult(sim, e));
}

/**
 * Advances the timers of `E`, the copy of the enemy's record that the caller writes back.
 * Returns the share of its walking speed the enemy has now.
 */
export function advanceSlowed(
  sim: SimInternal,
  e: Entity,
  E: { kind: EnemyKind; elite: boolean; state: EnemyAnim; stateSteps: number; attackCooldown: number },
  tick: number,
): number {
  if (!getWorldState(sim).enemies.has(e)) {
    E.stateSteps++;
    if (E.attackCooldown > 0) E.attackCooldown--;
    return 1;
  }
  const advances = advancesAt(enemyActionSpeedMult(sim, e), tick);
  // Cold must not stretch the flinch of a lesser enemy, or it would hold a pack in place.
  const flinch = E.state === 'stagger' && !E.elite && E.kind !== 'understudy';
  if (E.state === 'windup' || E.state === 'strike' || flinch || advances) E.stateSteps++;
  if (E.attackCooldown > 0 && advances) E.attackCooldown--;
  return enemyMoveSpeedMult(sim, e);
}
