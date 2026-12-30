/**
 * How long blows can hold an enemy. A lesser enemy flinches briefly and then stands firm for a second, so
 * a pack is never locked in place. A boss stands firm much longer. Specs: tactical-combat, damage-model.
 */
import type { Entity } from 'koota';
import { ENEMY, staggerStepsOf } from '../tuning';
import { Clock, Enemy, type EnemyAnim } from '../world/traits';
import { BOSS_AILMENT_LIMITS } from './bossAilmentLimits';
import { must, type SimInternal } from './internal';

/** Steps without another stagger after one has ended. */
function firmStepsOf(E: { readonly kind: string; readonly elite: boolean }): number {
  if (E.kind === 'understudy') return BOSS_AILMENT_LIMITS.stopImmunitySteps;
  return E.elite ? 0 : ENEMY.firmSteps;
}

/** Starts a stagger unless the enemy still stands firm. True: write `E`, its changed record, back. */
export function startStagger(
  sim: SimInternal,
  e: Entity,
  E: { state: EnemyAnim; stateSteps: number; stagger: number },
): boolean {
  if (standsFirm(sim, e)) return false;
  E.stagger = 0;
  E.state = 'stagger';
  E.stateSteps = 0;
  const extra = sim.enemyExtra.get(e);
  const body = must(e.get(Enemy));
  const firm = firmStepsOf(body);
  if (extra && firm > 0)
    extra.steadyUntil = must(sim.world.get(Clock)).tick + staggerStepsOf(body.kind, body.elite) + firm;
  return true;
}

function standsFirm(sim: SimInternal, e: Entity): boolean {
  return must(sim.world.get(Clock)).tick < (sim.enemyExtra.get(e)?.steadyUntil ?? 0);
}

/**
 * Adds `push` to the stagger of `E`, the copy of the enemy's record that the caller writes back.
 * Returns true when it now staggers. An enemy that stands firm collects nothing.
 */
export function addStagger(
  sim: SimInternal,
  e: Entity,
  E: { state: EnemyAnim; stateSteps: number; stagger: number },
  push: number,
): boolean {
  if (standsFirm(sim, e)) return false;
  E.stagger += push;
  return E.stagger >= 100 && startStagger(sim, e, E);
}
