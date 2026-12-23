/**
 * How hard an enemy far above the character is to beat. Up to 2 levels above nothing changes; from 3 on
 * the character deals much less damage and takes much more. Spec: level-gap.
 */
import type { Entity } from 'koota';
import { Enemy } from '../traits';
import { LEVEL_GAP } from '../tuning';
import { enemyFightLevel } from './combat/enemyState';
import { BOSS_LEVEL_DELTA } from './enemyLevelScaling';
import { run, type SimInternal } from './internal';

const { from, dealt, taken } = LEVEL_GAP;

const step = (table: readonly number[], gap: number): number =>
  gap < from ? 1 : (table[Math.min(gap - from, table.length - 1)] ?? 1);

/** Share of its damage a character deals to an enemy `gap` levels above it. */
export const gapDamageDealt = (gap: number): number => step(dealt, gap);

/** How much harder an enemy `gap` levels above the character hits. */
export const gapDamageTaken = (gap: number): number => step(taken, gap);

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
