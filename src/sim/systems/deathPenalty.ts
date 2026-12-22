/**
 * What a death costs: Scrip and the floor checkpoint of the Zone. Booked once, when the player dies,
 * so that a save made on the death screen already holds it. The way back to the outpost only moves the player.
 */
import { Run } from '../traits';
import {
  liveSector1States,
  liveSector2States,
  liveSector3States,
  requireSector2Ops,
  requireSector3Ops,
  setSector1Progress,
  setSector2Progress,
  setSector3Progress,
} from './flowState';
import { inventory, run, type SimInternal } from './internal';
import { registerDeathBooking } from './playerDeath';
import { resetFloorCheckpointOnDeath } from './sectorProgress';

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

function bookDeath(sim: SimInternal): void {
  if (booked.has(sim.world)) return;
  const s1 = liveSector1States.get(sim.world);
  if (s1?.activeZoneId) {
    setSector1Progress(sim, s1, resetFloorCheckpointOnDeath(s1.progress, s1.activeZoneId));
    s1.dirty = true;
  }
  const s2 = liveSector2States.get(sim.world);
  if (s2?.activeZoneId) {
    const ops = requireSector2Ops();
    setSector2Progress(sim, s2, ops.resetFloorCheckpointOnDeath(s2.progress, s2.activeZoneId));
    s2.dirty = true;
  }
  const s3 = liveSector3States.get(sim.world);
  if (s3?.activeZoneId) {
    const ops = requireSector3Ops();
    setSector3Progress(sim, s3, ops.resetFloorCheckpointOnDeath(s3.progress, s3.activeZoneId));
    s3.dirty = true;
  }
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
