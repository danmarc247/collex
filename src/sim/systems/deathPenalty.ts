/**
 * What a death costs: Scrip, XP and the floor checkpoint of the Zone. Booked once, when the player dies,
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

/**
 * Level-gated death penalty curve:
 * - Unit Levels 1–19: 0% Scrip loss, 0% XP loss.
 * - Unit Levels 20–29: 10% Scrip loss (rounded down), 0% XP loss.
 * - Unit Level 30+: 10% Scrip loss + 5% current-level XP loss (clamped >= 0, never de-levels).
 */
export function computeDeathPenalty(
  unitLevel: number,
  currentScrip: number,
  currentXp: number,
): { scripLost: number; xpLost: number } {
  const safeLevel = Number.isFinite(unitLevel) ? Math.floor(unitLevel) : 1;
  const safeScrip = Number.isFinite(currentScrip) ? Math.max(0, Math.floor(currentScrip)) : 0;
  const safeXp = Number.isFinite(currentXp) ? Math.max(0, Math.floor(currentXp)) : 0;

  if (safeLevel < 20) {
    return { scripLost: 0, xpLost: 0 };
  }
  const scripLost = Math.min(safeScrip, Math.floor(safeScrip / 10));
  if (safeLevel < 30) {
    return { scripLost, xpLost: 0 };
  }
  const xpLost = Math.min(safeXp, Math.floor(safeXp / 20));
  return { scripLost, xpLost };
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
  const penalty = computeDeathPenalty(r.level, inv.currencies.scrip, r.xp);
  booked.set(sim.world, penalty.scripLost);
  inv.currencies.scrip = Math.max(0, inv.currencies.scrip - penalty.scripLost);
  r.xp = Math.max(0, r.xp - penalty.xpLost);
  r.deaths++;
  sim.world.set(Run, r);
}

/** Before the player leaves the death screen: books a death that came without `playerDies`, then forgets it. */
export function settleDeath(sim: SimInternal): void {
  bookDeath(sim);
  booked.delete(sim.world);
}

registerDeathBooking(bookDeath);
