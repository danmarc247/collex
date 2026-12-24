/** Ailments and stuns work on bosses too, but weaker. Spec: enemy-ailment-combos. */
import type { Entity } from 'koota';
import { ENEMY } from '../tuning';
import { Clock, Enemy, type EnemyAnim, Health } from '../world/traits';
import { must, type SimInternal } from './internal';

export const BOSS_AILMENT_LIMITS = {
  /** Largest extra damage a boss takes from ailments, as a share. */
  damageBonus: 0.15,
  /** Largest share of its speed a boss loses. */
  slow: 0.3,
  /** Longest standstill, and the time after it in which nothing can stop the boss again. */
  stopSteps: 60,
  stopImmunitySteps: 480,
  /** Share of a boss's current health in the damage of a combo that scales with health. */
  comboHealthShare: 0.04,
  /** Largest damage of such a combo to a boss, as a multiple of the hit that set it off. */
  comboPerHit: 0.5,
} as const;

const isBoss = (e: Entity) => e.get(Enemy)?.kind === 'understudy';

export function limitDamageBonus(e: Entity, bonus: number): number {
  return isBoss(e) ? Math.min(bonus, BOSS_AILMENT_LIMITS.damageBonus) : bonus;
}

export function limitSlow(e: Entity, speed: number): number {
  return isBoss(e) ? Math.max(speed, 1 - BOSS_AILMENT_LIMITS.slow) : speed;
}

/**
 * Damage of a combo that scales with health, for one target it reaches. `reach` is 1 for the enemy it
 * went off on and the splash share for the ones around it. Normal enemies and elites take `damage`.
 */
export function limitHealthCombo(
  e: Entity,
  damage: number,
  combo: { baseDamage: number; healthScalePct: number },
  reach: number,
  hitDamage = Number.POSITIVE_INFINITY,
): number {
  if (combo.healthScalePct <= 0 || !isBoss(e)) return damage;
  const { comboHealthShare, comboPerHit } = BOSS_AILMENT_LIMITS;
  const own = (combo.baseDamage + (e.get(Health)?.hp ?? 0) * comboHealthShare) * reach;
  return Math.min(damage, own, hitDamage * comboPerHit);
}

/**
 * Adds `push` to the stagger of `E`, the copy of the enemy's record that the caller writes back.
 * Returns true when it now staggers. A boss is immune for a while afterwards.
 */
export function addStagger(
  sim: SimInternal,
  e: Entity,
  E: { state: EnemyAnim; stateSteps: number; stagger: number },
  push: number,
): boolean {
  const extra = sim.enemyExtra.get(e);
  const tick = must(sim.world.get(Clock)).tick;
  if (tick < (extra?.steadyUntil ?? 0)) return false;
  E.stagger += push;
  if (E.stagger < 100) return false;
  E.stagger = 0;
  E.state = 'stagger';
  E.stateSteps = 0;
  if (extra && isBoss(e))
    extra.steadyUntil = tick + ENEMY.staggerSteps + BOSS_AILMENT_LIMITS.stopImmunitySteps;
  return true;
}
