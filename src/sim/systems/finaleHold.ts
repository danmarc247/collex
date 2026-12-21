import type { Entity, World } from 'koota';
import type { Level } from '../level/schema';

/**
 * Bosses whose last blow opens a core instead of killing them. A leaf module: combat asks it when health
 * runs out, and the finale decides what happens then.
 */
const held = new WeakMap<World, Map<Entity, { open: boolean }>>();

export function holdBossAtCore(world: World, boss: Entity): void {
  held.set(world, new Map([[boss, { open: false }]]));
}

export function releaseBossFromCore(world: World, boss: Entity): void {
  held.get(world)?.delete(boss);
}

/** Called when a blow would kill. True means: it does not, the core opens. */
export function opensCore(world: World, target: Entity): boolean {
  const entry = held.get(world)?.get(target);
  if (!entry) return false;
  entry.open = true;
  return true;
}

export function isBossAtCore(world: World, boss: Entity): boolean {
  return held.get(world)?.get(boss)?.open ?? false;
}

const splatScales = new WeakMap<Level, number>();

/** Radius factor for the paint of slain enemies in this level. */
export function setSplatScale(level: Level, scale: number): void {
  splatScales.set(level, scale);
}

export function splatScale(level: Level): number {
  return splatScales.get(level) ?? 1;
}
