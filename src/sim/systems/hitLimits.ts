/**
 * Fairness limits for damage to the player: how much one hit may take, the grace period after a
 * heavy hit, and how long an attack has to warn. Spec: combat-fairness.
 */
import type { Level } from '../level';
import { PLAYER } from '../tuning';
import { Clock } from '../world/traits';
import { must, type SimInternal } from './internal';

export const HIT_LIMITS = {
  /** Largest share of maximum health one hit may take before armour. */
  maxShare: 0.6,
  /** The same for attacks whose marker ran for at least `longWarnSteps`. */
  maxShareLongWarn: 0.9,
  longWarnSteps: 60,
  /** A hit that takes this share of maximum health starts the grace period. */
  graceShare: 0.15,
  graceSteps: 18,
  /** Attacks above this share of the health of a character at the enemy's level warn longer. */
  heavyShare: 0.08,
  heavyWarnSteps: 30,
  lightWarnSteps: 18,
  /** Shortest warning of any strike of an elite. */
  eliteWarnSteps: 39,
} as const;

/** Raw damage of one hit after the limit. An unknown or higher attacker level means no limit. */
export function limitHit(
  raw: number,
  maxHp: number,
  playerLevel: number,
  attackerLevel: number | undefined,
  warnSteps = 0,
): number {
  if (attackerLevel === undefined || playerLevel < attackerLevel) return raw;
  const share = warnSteps >= HIT_LIMITS.longWarnSteps ? HIT_LIMITS.maxShareLongWarn : HIT_LIMITS.maxShare;
  return Math.min(raw, maxHp * share);
}

/** Shortest warning of an attack that deals `raw` damage and comes from an enemy of `level`. */
export function minWarnSteps(raw: number, level: number): number {
  const health = PLAYER.baseHp + PLAYER.levelHp * Math.max(0, level - 1);
  return raw > health * HIT_LIMITS.heavyShare + 1e-6 ? HIT_LIMITS.heavyWarnSteps : HIT_LIMITS.lightWarnSteps;
}

/** The grace period belongs to a level: travel and respawn build a new one. */
const graceByWorld = new WeakMap<object, { level: Level; until: number }>();

export function inGrace(sim: SimInternal): boolean {
  const grace = graceByWorld.get(sim.world);
  return grace?.level === sim.level && must(sim.world.get(Clock)).tick <= grace.until;
}

/** Starts the grace period when a direct hit took enough health. */
export function noteHit(sim: SimInternal, lost: number, maxHp: number): void {
  if (lost < maxHp * HIT_LIMITS.graceShare) return;
  graceByWorld.set(sim.world, {
    level: sim.level,
    until: must(sim.world.get(Clock)).tick + HIT_LIMITS.graceSteps,
  });
}
