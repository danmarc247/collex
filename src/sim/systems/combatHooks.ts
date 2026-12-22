/**
 * Lets a sector module take part in the shared damage and projectile code without that code
 * knowing the sector. Hooks run in registration order and must return early outside their zones.
 */
import type { Entity } from 'koota';
import type { EnemyAilmentId } from './ailmentCombos';
import type { SimInternal } from './internal';

/** The loop's own copies. A hook that turns the projectile writes into `vel`. */
export interface ProjectileContact {
  readonly projectile: Entity;
  readonly damage: number;
  readonly x: number;
  readonly z: number;
  readonly vel: { x: number; z: number };
}

export interface CombatHooks {
  /** Additional attacks that bosses run outside the ordinary windup loop. */
  bossMarks?(sim: SimInternal): number;
  /** True when the hit does nothing at all. */
  enemyImmune?(
    sim: SimInternal,
    e: Entity,
    ailments: Partial<Record<EnemyAilmentId, number>> | undefined,
  ): boolean;
  /** Factor on damage that is about to reach the player (after dodge frames). */
  playerDamageMult?(sim: SimInternal, source: Entity | null): number;
  /** A player projectile touches an enemy. True: it was deflected and flies on along `vel`. */
  projectileContact?(sim: SimInternal, target: Entity, contact: ProjectileContact): boolean;
}

const hooks: CombatHooks[] = [];

export function registerCombatHooks(h: CombatHooks): void {
  if (!hooks.includes(h)) hooks.push(h);
}

export function isEnemyImmune(
  sim: SimInternal,
  e: Entity,
  ailments?: Partial<Record<EnemyAilmentId, number>>,
): boolean {
  for (const h of hooks) if (h.enemyImmune?.(sim, e, ailments)) return true;
  return false;
}

export function playerDamageMult(sim: SimInternal, source: Entity | null): number {
  let m = 1;
  for (const h of hooks) m *= h.playerDamageMult?.(sim, source) ?? 1;
  return m;
}

export function deflectsProjectile(sim: SimInternal, target: Entity, contact: ProjectileContact): boolean {
  for (const h of hooks) if (h.projectileContact?.(sim, target, contact)) return true;
  return false;
}

export function sectorBossMarks(sim: SimInternal): number {
  let total = 0;
  for (const hook of hooks) total += hook.bossMarks?.(sim) ?? 0;
  return total;
}
