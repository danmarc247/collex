/** Explosions of enemies that burst on death: marked on the ground first, then one hit. Spec: combat-fairness. */

import { ACT2_AFFIX_DEFS } from '../enemies/act2FoundryRoster';
import type { Level } from '../level';
import type { EnemyKind } from '../level/schema';
import { Clock } from '../traits';
import type { DamageSource } from './damageCause';
import { emit, must, type SimInternal } from './internal';

/** Steps between the death and the explosion. */
export const DEATH_BLAST_WARN_STEPS = 48;
/** `entity` of a marker that no living attacker owns, so nothing can cancel it. */
export const UNOWNED_MARK = -1;

/** Bursts on death: one rule for the trait's name in Sector II and in all other sectors. */
export function isVolatile(e: {
  readonly affixes: readonly string[];
  readonly act2Affixes?: readonly string[];
}): boolean {
  return e.affixes.includes('volatile_core') || (e.act2Affixes?.includes('volatile') ?? false);
}

export interface DeathBlast {
  readonly kind: EnemyKind;
  readonly archetype?: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly damage: number;
  readonly level: number;
  /** The dead enemy, for the death recap. */
  readonly source: DamageSource;
}

const pendingByWorld = new WeakMap<object, { level: Level; blasts: { blast: DeathBlast; at: number }[] }>();

/** Marks the full radius now; the explosion follows after the warning. */
export function queueDeathBlast(sim: SimInternal, blast: DeathBlast): void {
  let pending = pendingByWorld.get(sim.world);
  if (pending?.level !== sim.level) {
    pending = { level: sim.level, blasts: [] };
    pendingByWorld.set(sim.world, pending);
  }
  pending.blasts.push({ blast, at: must(sim.world.get(Clock)).tick + DEATH_BLAST_WARN_STEPS });
  emit(sim, {
    type: 'telegraph',
    entity: UNOWNED_MARK,
    kind: blast.kind,
    x: blast.x,
    z: blast.z,
    angle: 0,
    arc: Math.PI * 2,
    range: blast.radius,
    steps: DEATH_BLAST_WARN_STEPS,
    ...(blast.archetype ? { archetype: blast.archetype } : {}),
  });
}

/** Queues the explosion of a volatile enemy; `attack` is the damage of its normal attack. */
export function burstOnDeath(
  sim: SimInternal,
  kind: EnemyKind,
  archetype: string | undefined,
  pos: { readonly x: number; readonly z: number },
  attack: number,
  level: number,
  source: DamageSource,
): void {
  const { deathExplosionRadius, deathExplosionDamageMult } = ACT2_AFFIX_DEFS.volatile;
  queueDeathBlast(sim, {
    kind,
    ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
    x: pos.x,
    z: pos.z,
    radius: deathExplosionRadius,
    damage: Math.round(attack * deathExplosionDamageMult),
    level,
    source,
  });
}

/** Removes and returns the explosions that are due in this step. */
export function takeDueDeathBlasts(sim: SimInternal): readonly DeathBlast[] {
  const pending = pendingByWorld.get(sim.world);
  if (!pending || pending.blasts.length === 0) return [];
  if (pending.level !== sim.level) {
    pendingByWorld.delete(sim.world);
    return [];
  }
  const tick = must(sim.world.get(Clock)).tick;
  const due = pending.blasts.filter((b) => b.at <= tick).map((b) => b.blast);
  if (due.length > 0) pending.blasts = pending.blasts.filter((b) => b.at > tick);
  return due;
}
