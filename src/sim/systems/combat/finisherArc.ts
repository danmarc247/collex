/**
 * A melee finisher on a shocked enemy arcs once to its nearest neighbour. The arc is a secondary hit: it
 * starts no arc, combo or relic. Spec: tactical-combat.
 */
import type { Entity } from 'koota';
import type { WeaponStats } from '../../tuning';
import { lineOfSight } from '../../world/nav';
import { getWorldState } from '../ailmentCombos/state';
import type { HitOpts } from '../hitOpts';
import { emit, type SimInternal } from '../internal';
import { weaponAilments } from '../playerAilments';
import { type RadiusHit, withEnemiesInRadius } from './radiusQuery';

export const FINISHER_ARC = { reach: 5, share: 0.5, knockback: 0.15 } as const;

/** Attacks that have sent out their arc. */
const spent = new WeakSet<object>();

/** What every hit of one weapon strike shares. The last strike of the chain is a finisher. */
export function swingBlow(weapon: WeaponStats, chainIndex: number) {
  return {
    crit: true,
    knockback: weapon.knockback,
    stagger: weapon.stagger,
    leech: true,
    ailments: weaponAilments(weapon),
    finisher: chainIndex === 2 ? {} : undefined,
  } satisfies Partial<HitOpts>;
}

const isShocked = (sim: SimInternal, e: Entity): boolean =>
  getWorldState(sim).enemies.get(e)?.slots.shock.active === true;

const nearer = (a: RadiusHit, b: RadiusHit): boolean =>
  a.d2 < b.d2 || (a.d2 === b.d2 && (a.entity as number) < (b.entity as number));

/**
 * Call for a hit on `e` at `at` before its own ailments apply and before a kill removes it. `strike` is
 * `damageEnemy`, handed over because it calls this function.
 */
export function finisherArc(
  sim: SimInternal,
  e: Entity,
  at: { readonly x: number; readonly z: number },
  dealt: number,
  o: HitOpts,
  strike: (sim: SimInternal, e: Entity, raw: number, o: HitOpts) => number,
): void {
  if (!o.finisher || o.secondary || o.delayed || dealt <= 0) return;
  if (spent.has(o.finisher) || !isShocked(sim, e)) return;
  let to: RadiusHit | null = null;
  withEnemiesInRadius(sim, e, at.x, at.z, FINISHER_ARC.reach, 0, (hits, count) => {
    for (let i = 0; i < count; i++) {
      const hit = hits[i] as RadiusHit;
      if (to && !nearer(hit, to)) continue;
      if (lineOfSight(sim.nav, sim.level, at.x, at.z, at.x + hit.dx, at.z + hit.dz)) to = { ...hit };
    }
  });
  const target = to as RadiusHit | null;
  if (!target) return;
  spent.add(o.finisher);
  const d = Math.sqrt(target.d2) || 1;
  emit(sim, {
    type: 'heroEffect',
    effect: 'arc',
    x: at.x,
    z: at.z,
    radius: d,
    line: { x: at.x + target.dx, z: at.z + target.dz },
  });
  strike(sim, target.entity, dealt * FINISHER_ARC.share, {
    secondary: true,
    dirX: target.dx / d,
    dirZ: target.dz / d,
    knockback: FINISHER_ARC.knockback,
    stagger: 0,
    // The finisher has paid for armour already.
    armorShare: 0,
  });
}
