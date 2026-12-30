/**
 * How hard an enemy far above the character is to beat. Up to 2 levels above nothing changes; from 3 on
 * the character deals much less damage, takes much more and earns less XP. Spec: level-gap.
 */
import type { Entity } from 'koota';
import { BOSS_LEVEL_DELTA } from '../enemies';
import { LEVEL_GAP } from '../tuning';
import { Enemy } from '../world/traits';
import { enemyFightLevel } from './combat/enemyState';
import { HIT_LIMITS, minWarnSteps } from './hitLimits';
import { run, type SimInternal } from './internal';

const { from, dealt, taken, xp } = LEVEL_GAP;

const step = (table: readonly number[], gap: number): number =>
  gap < from ? 1 : (table[Math.min(gap - from, table.length - 1)] ?? 1);

/** Share of its damage a character deals to an enemy `gap` levels above it. */
export const gapDamageDealt = (gap: number): number => step(dealt, gap);

/** How much harder an enemy `gap` levels above the character hits. */
export const gapDamageTaken = (gap: number): number => step(taken, gap);

/** Share of the XP a kill pays when the enemy stood `gap` levels above the character. */
export const gapXpShare = (gap: number): number => step(xp, gap);

/**
 * Level of an enemy for the gap. Bosses and floor guards stand above their Zone by design, so they count
 * with the level of the Zone; otherwise every boss would be out of reach.
 */
export function gapLevelOf(sim: SimInternal, e: Entity): number | undefined {
  const level = enemyFightLevel(sim, e);
  if (level === undefined) return undefined;
  return e.get(Enemy)?.kind === 'understudy' ? level - BOSS_LEVEL_DELTA : level;
}

/** Levels between an enemy and the character; 0 for damage that belongs to no enemy. */
export const gapTo = (sim: SimInternal, enemyLevel: number | undefined): number =>
  enemyLevel === undefined ? 0 : enemyLevel - run(sim.world).level;

/** Share of its damage the character deals to this enemy. */
export const damageShareAgainst = (sim: SimInternal, e: Entity): number =>
  gapDamageDealt(gapTo(sim, gapLevelOf(sim, e)));

/**
 * Shortest warning of an attack of this enemy. A hit the gap makes heavy for the character warns like a
 * heavy one, even when it is light for a character at the enemy's level. Elites always warn for longer.
 */
export function warnStepsAgainst(sim: SimInternal, e: Entity, raw: number, enemyLevel: number): number {
  const E = e.get(Enemy);
  const elite = E?.elite && E.kind !== 'understudy' ? HIT_LIMITS.eliteWarnSteps : 0;
  const own = Math.max(elite, minWarnSteps(raw, enemyLevel));
  const harder = gapDamageTaken(gapTo(sim, gapLevelOf(sim, e)));
  return harder > 1 ? Math.max(own, minWarnSteps(raw * harder, run(sim.world).level)) : own;
}
