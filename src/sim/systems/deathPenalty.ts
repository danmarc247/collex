/**
 * What a death costs: Scrip and the floor checkpoint of the Zone. Booked once, when the player dies,
 * so that a save made on the death screen already holds it. The way back to the outpost only moves the player.
 */

import { activeSector } from '../content/registry';
import { Run } from '../world/traits';
import { inventory, run, type SimInternal } from './internal';
import { registerDeathBooking } from './playerDeath';

/** A death costs no Scrip below this Unit Level. */
const PENALTY_FROM_LEVEL = 20;

/** Scrip a death costs: nothing for new players, then one tenth, rounded down. XP is never lost. */
export function computeDeathPenalty(unitLevel: number, currentScrip: number): { scripLost: number } {
  const level = Number.isFinite(unitLevel) ? Math.floor(unitLevel) : 1;
  const scrip = Number.isFinite(currentScrip) ? Math.max(0, Math.floor(currentScrip)) : 0;
  return { scripLost: level < PENALTY_FROM_LEVEL ? 0 : Math.floor(scrip / 10) };
}

/** Worlds whose current death is booked. */
const booked = new WeakMap<object, number>();
export function deathCost(world: object): number {
  return booked.get(world) ?? 0;
}

export function observedDeathCost(sim: Pick<SimInternal, 'world'>): number {
  return deathCost(sim.world);
}

function bookDeath(sim: SimInternal): void {
  if (booked.has(sim.world)) return;
  activeSector(sim)?.travel?.onDeath(sim);
  const r = run(sim.world);
  const inv = inventory(sim.world);
  const penalty = computeDeathPenalty(r.level, inv.currencies.scrip);
  booked.set(sim.world, penalty.scripLost);
  inv.currencies.scrip = Math.max(0, inv.currencies.scrip - penalty.scripLost);
  r.deaths++;
  sim.world.set(Run, r);
}

/** Before the player leaves the death screen: books a death that came without `playerDies`, then forgets it. */
export function settleDeath(sim: SimInternal): void {
  bookDeath(sim);
  booked.delete(sim.world);
}

registerDeathBooking(bookDeath);
