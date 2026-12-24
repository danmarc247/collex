/** Armor that an enemy has lowered for a while. The time does not add up: the longer rest counts. */
import type { World } from 'koota';
import type { SimInternal } from '../internal';

/** What is left of the armor while it is lowered. */
export const ARMOR_SHRED_FACTOR = 0.65;

const stepsByWorld = new WeakMap<World, number>();

export function applyPlayerArmorShred(sim: SimInternal, steps: number): void {
  stepsByWorld.set(sim.world, Math.max(getPlayerArmorShredSteps(sim.world), Math.floor(steps)));
}

export function getPlayerArmorShredSteps(world: World): number {
  return stepsByWorld.get(world) ?? 0;
}

export function stepPlayerArmorShred(sim: SimInternal): void {
  const left = getPlayerArmorShredSteps(sim.world);
  if (left > 0) stepsByWorld.set(sim.world, left - 1);
}

/** The loss ends with the hero's death and in another place. */
export function clearPlayerArmorShred(sim: SimInternal): void {
  stepsByWorld.delete(sim.world);
}
