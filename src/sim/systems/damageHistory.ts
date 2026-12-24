/**
 * What the player lost health to in the last seconds, and the blow that killed them. Only written by
 * the simulation, never read by it, so it can not change an outcome. Spec: death-recap.
 */
import type { Entity } from 'koota';
import type { Sim } from '../world/sim';
import { Clock, Enemy } from '../world/traits';
import type { DamageCause, DamageSource } from './damageCause';
import { must, run, type SimInternal } from './internal';

export interface DamageEntry extends DamageCause {
  /** Sum of the merged losses, after armour and shields. */
  readonly amount: number;
  /** Steps of the first and the last loss. */
  readonly from: number;
  readonly to: number;
}

export interface KillingBlow extends DamageCause {
  readonly amount: number;
}

export const DAMAGE_HISTORY = {
  /** Losses older than this many steps are forgotten. */
  steps: 600,
  /** Losses of one source and kind that follow within this many steps are one entry. */
  mergeSteps: 30,
  maxEntries: 32,
} as const;

interface Loss extends DamageCause {
  readonly amount: number;
  readonly tick: number;
}

const byWorld = new WeakMap<object, { losses: Loss[]; killedBy: KillingBlow | null }>();
const tickOf = (sim: Sim) => must(sim.world.get(Clock)).tick;

interface DamageSample {
  cause: DamageCause;
  amount: number;
  absorbed: number;
}

const captures = new WeakMap<object, { tick: number; hits: DamageSample[] }>();

/** Opt-in measurements need individual hits before the recap merges them.
 * Keep at most one step, even if a measurement stops consuming samples. */
export function captureDamage(sim: Sim): DamageSample[] {
  const hits: DamageSample[] = [];
  captures.set(sim.world, { tick: tickOf(sim), hits });
  return hits;
}

export function recordDamage(
  sim: SimInternal,
  cause: DamageCause,
  amount: number,
  killed: boolean,
  absorbed = 0,
  hpLost = amount,
): void {
  const capture = captures.get(sim.world);
  if (capture && (amount > 0 || absorbed > 0)) {
    const now = tickOf(sim);
    if (capture.tick !== now) capture.hits.length = 0;
    capture.tick = now;
    // The recap keeps the full blow, even on overkill. Measurements track actual loss.
    capture.hits.push({ cause, amount: hpLost, absorbed });
  }
  if (amount <= 0) return;
  const tick = tickOf(sim);
  const s = byWorld.get(sim.world) ?? { losses: [], killedBy: null };
  byWorld.set(sim.world, s);
  if (s.losses[0] && tick - s.losses[0].tick > DAMAGE_HISTORY.steps)
    s.losses = s.losses.filter((l) => tick - l.tick <= DAMAGE_HISTORY.steps);
  s.losses.push({ ...cause, amount, tick });
  if (killed) s.killedBy = { ...cause, amount };
}

/** A new life starts without a history. */
export function clearDamageHistory(sim: Sim): void {
  byWorld.delete(sim.world);
}

/** Losses of the last 600 steps, oldest first, merged by source and kind. */
export function readDamageHistory(sim: Sim): readonly DamageEntry[] {
  const now = tickOf(sim);
  const entries: { -readonly [K in keyof DamageEntry]: DamageEntry[K] }[] = [];
  for (const { tick, amount, ...cause } of byWorld.get(sim.world)?.losses ?? []) {
    if (now - tick > DAMAGE_HISTORY.steps) continue;
    const same = entries.findLast(
      (e) => e.kind === cause.kind && e.source.id === cause.source.id && e.source.rank === cause.source.rank,
    );
    if (same && tick - same.to <= DAMAGE_HISTORY.mergeSteps) {
      same.amount += amount;
      same.to = tick;
    } else entries.push({ ...cause, amount, from: tick, to: tick });
  }
  return entries.slice(-DAMAGE_HISTORY.maxEntries);
}

/** The damage that took health to 0, while the player is dead. */
export function readKillingBlow(sim: Sim): KillingBlow | null {
  if (run(sim.world).flow !== 'dead') return null;
  return byWorld.get(sim.world)?.killedBy ?? null;
}

type Describe = (sim: SimInternal, e: Entity) => DamageSource;
let describe: Describe | null = null;

/** `combat.ts` knows the enemies; ailments and projectiles ask through here without importing it. */
export function registerEnemyDescription(fn: Describe): void {
  describe = fn;
}

export function describeEnemy(sim: SimInternal, e: Entity): DamageSource {
  if (!describe || !sim.world.has(e) || !e.has(Enemy)) return { id: 'unknown' };
  return describe(sim, e);
}
