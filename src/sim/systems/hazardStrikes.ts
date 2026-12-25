/**
 * What the player does to canisters and coolant pipes, and how coolant slows. What a broken one does
 * to the world follows in the same fixed step, in worldFloorHazards.ts.
 */

import { Tile } from '../level';
import { PROPS } from '../tuning';
import { cellAt, lineOfSight } from '../world/nav';
import type { Sim } from '../world/sim';
import { getWorldFloorHazardsState } from './floorHazardState';
import type { SurfaceTraction } from './heroLocomotion';
import type { SimInternal } from './internal';
import { damageCoolantConduit, damageSlagCanister, type TrapSimState } from './trapsAndDestructibles';

/** True if a thing at (dx, dz) from the striker is within `range` and the arc (full width) around `angle`. */
export function inStrikeArc(dx: number, dz: number, angle: number, arc: number, range: number): boolean {
  const d = Math.hypot(dx, dz);
  if (d > range + PROPS.hitRadius) return false;
  if (arc >= Math.PI * 2 || d <= 1e-6) return true;
  let da = Math.atan2(dx, dz) - angle;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  return Math.abs(da) <= arc / 2 + Math.asin(Math.min(1, PROPS.hitRadius / d));
}

/** Damages every whole canister and pipe that `hit` accepts; returns whether there was one. */
function strike(sim: Sim, damage: number, hit: (x: number, z: number) => boolean): boolean {
  const state = getWorldFloorHazardsState(sim);
  if (!state) return false;
  let struck = false;
  for (const c of state.slagCanisters) {
    if (c.detonated || !hit(c.x, c.z)) continue;
    damageSlagCanister(state, c.id, damage);
    struck = true;
  }
  for (const c of state.coolantConduits) {
    if (c.ruptured || !hit(c.x, c.z)) continue;
    damageCoolantConduit(state, c.id, damage);
    struck = true;
  }
  return struck;
}

/** A swing, a skill or a blast from (x, z). */
export function strikeHazardsInArc(
  sim: Sim,
  x: number,
  z: number,
  angle: number,
  arc: number,
  range: number,
  damage: number,
): void {
  const s = sim as SimInternal;
  strike(
    sim,
    damage,
    (hx, hz) =>
      inStrikeArc(hx - x, hz - z, angle, arc, range) &&
      (s.level.tiles[cellAt(s.nav, x, z)] === Tile.WALL ||
        s.level.tiles[cellAt(s.nav, hx, hz)] === Tile.WALL ||
        lineOfSight(s.nav, s.level, x, z, hx, hz)),
  );
}

/** A shot at (x, z); true when it hit something and ends there. */
export function strikeHazardAt(sim: Sim, x: number, z: number, radius: number, damage: number): boolean {
  const s = sim as SimInternal;
  return strike(
    sim,
    damage,
    (hx, hz) =>
      Math.hypot(hx - x, hz - z) <= PROPS.hitRadius + radius && lineOfSight(s.nav, s.level, x, z, hx, hz),
  );
}

type CoolantPools = TrapSimState['coolantPools'];
const NO_POOLS: CoolantPools = [];

/** The live list of coolant pools on the running floor. */
export const coolantPoolsOf = (sim: Sim): CoolantPools =>
  getWorldFloorHazardsState(sim)?.coolantPools ?? NO_POOLS;

/** Share of the normal speed at (x, z): below 1 in a pool of coolant. */
export function coolantSlow(pools: CoolantPools, x: number, z: number): number {
  let mult = 1;
  for (const pool of pools) {
    if (pool.expired || Math.hypot(x - pool.x, z - pool.z) > pool.radius) continue;
    mult = Math.min(mult, pool.speedMult);
  }
  return mult;
}

/** `traction` of the floor at (x, z), slower in a pool of coolant. */
export function slowedByCoolant<T extends { readonly speedMult: number }>(
  pools: CoolantPools,
  x: number,
  z: number,
  traction: T,
): T {
  const slow = coolantSlow(pools, x, z);
  return slow === 1 ? traction : { ...traction, speedMult: traction.speedMult * slow };
}

/**
 * Zero-allocation variant of `slowedByCoolant`: returns `traction` unchanged when not in a
 * coolant pool, or writes the slowed traction into `out` and returns `out`.
 */
export function slowedByCoolantInto(
  pools: CoolantPools,
  x: number,
  z: number,
  traction: SurfaceTraction,
  out: { speedMult: number; accelMult: number; decelMult: number },
): SurfaceTraction {
  const slow = coolantSlow(pools, x, z);
  if (slow === 1) return traction;
  out.speedMult = traction.speedMult * slow;
  out.accelMult = traction.accelMult;
  out.decelMult = traction.decelMult;
  return out;
}
