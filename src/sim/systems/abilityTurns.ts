/**
 * Abilities that the sector modules run next to the normal attacks take their places from the same
 * `MarkedAttacks`. An ability asks when it is ready; the pass before the next enemy loop offers it
 * like a normal attack, and it starts when it asks again and is picked. So no range or cooldown rule
 * exists twice. Spec: combat-fairness.
 */
import type { Entity } from 'koota';
import { Clock, Enemy } from '../world/traits';
import { must, type SimInternal } from './internal';
import { markedAttacksFor } from './markedAttacks';

/**
 * Whether the marked ability of `e` may start now; if so, it counts for `steps`. Bosses and their
 * adds never wait. Ask only when nothing but the turn is missing. `range`: distance to the player that
 * the enemy keeps while it waits.
 */
export function startMarkedAbility(sim: SimInternal, e: Entity, steps: number, range?: number): boolean {
  const ex = must(sim.enemyExtra.get(e));
  const tick = must(sim.world.get(Clock)).tick;
  const marked = markedAttacksFor(sim.world);
  if (!marked.isOpen(tick)) return false;
  const exempt = e.get(Enemy)?.kind === 'understudy' || ex.bossAdd === true;
  if (marked.take(e as number, exempt)) {
    ex.abilityAsk = undefined;
    ex.markedUntil = [...(ex.markedUntil ?? []), tick + steps];
    return true;
  }
  const waited = ex.abilityAsk?.tick === tick - 1 ? ex.abilityAsk.held + 1 : 0;
  ex.abilityAsk = { tick, held: waited, range };
  return false;
}

/** Frees the places of abilities that were interrupted. */
export function stopMarkedAbilities(sim: SimInternal, e: Entity): void {
  const ex = sim.enemyExtra.get(e);
  if (ex?.markedUntil) ex.markedUntil = undefined;
}
