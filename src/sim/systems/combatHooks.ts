/**
 * Lets a sector module take part in the shared damage and projectile code without that code
 * knowing the sector. Hooks run in registration order and must return early outside their zones.
 */
import type { Entity } from 'koota';
import type { EnemyAilmentId } from './ailmentCombos/types';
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
  /** True when the hit does nothing at all. */
  enemyImmune?(
    sim: SimInternal,
    e: Entity,
    ailments: Partial<Record<EnemyAilmentId, number>> | undefined,
  ): boolean;
  /** Part of `amount` that a shield of the enemy takes; the rest goes to its health. */
  absorbEnemyDamage?(sim: SimInternal, e: Entity, amount: number, dir: { x: number; z: number }): number;
  /** Factor on the player's walking speed. */
  playerMoveMult?(sim: SimInternal): number;
  /** Factor on damage that is about to reach the player (after dodge frames). */
  playerDamageMult?(sim: SimInternal, source: Entity | null): number;
  /** A player projectile touches an enemy. True: it was deflected and flies on along `vel`. */
  projectileContact?(sim: SimInternal, target: Entity, contact: ProjectileContact): boolean;
  /** What the sector knows about an enemy, for the death recap. */
  identity?(sim: SimInternal, e: Entity): SectorIdentity | undefined;
}

export interface SectorIdentity {
  readonly archetype: string | null;
  readonly affix: { readonly id: string } | null;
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

export function absorbEnemyDamage(
  sim: SimInternal,
  e: Entity,
  amount: number,
  dir: { x: number; z: number },
): number {
  let absorbed = 0;
  for (const h of hooks) absorbed += h.absorbEnemyDamage?.(sim, e, amount - absorbed, dir) ?? 0;
  return Math.min(amount, absorbed);
}

export function playerMoveMult(sim: SimInternal): number {
  let m = 1;
  for (const h of hooks) m *= h.playerMoveMult?.(sim) ?? 1;
  return m;
}

export function playerDamageMult(sim: SimInternal, source: Entity | null): number {
  let m = 1;
  for (const h of hooks) m *= h.playerDamageMult?.(sim, source) ?? 1;
  return m;
}

export function sectorIdentity(sim: SimInternal, e: Entity): SectorIdentity | undefined {
  for (const h of hooks) {
    const found = h.identity?.(sim, e);
    if (found) return found;
  }
  return undefined;
}

export function deflectsProjectile(sim: SimInternal, target: Entity, contact: ProjectileContact): boolean {
  for (const h of hooks) if (h.projectileContact?.(sim, target, contact)) return true;
  return false;
}
