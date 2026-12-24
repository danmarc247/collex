import { PAINT_RULES, PLAYER } from '../tuning';
import { Paint } from '../world/events';
import { coolantPoolsOf, slowedByCoolant } from './hazardStrikes';
import { LOCOMOTION_TUNING, SURFACE_TRACTION, type SurfaceTraction } from './heroLocomotion';
import type { SimInternal } from './internal';
import { paintAt } from './paint';

const DECEL_SCALE = LOCOMOTION_TUNING.decelSteps / PLAYER.decelSteps;

/** Traction of the player at (x, z): the paint on the floor, slower in a pool of coolant. */
export const playerTraction = (sim: SimInternal, x: number, z: number): SurfaceTraction =>
  slowedByCoolant(coolantPoolsOf(sim), x, z, paintTraction(sim, x, z));

/** Resolves floor paint into a player traction profile matching tuning and dry-stop rules. */
function paintTraction(sim: SimInternal, x: number, z: number): SurfaceTraction {
  const paint = paintAt(sim, x, z);
  if (paint === Paint.CYAN) {
    return {
      speedMult: PAINT_RULES.cyanPlayerBoost,
      accelMult: SURFACE_TRACTION.cyan_paint.accelMult,
      decelMult: SURFACE_TRACTION.cyan_paint.decelMult * DECEL_SCALE,
    };
  }
  if (paint === Paint.OCHRE) {
    return {
      speedMult: PAINT_RULES.ochreSlow,
      accelMult: SURFACE_TRACTION.ferrofluid.accelMult,
      decelMult: SURFACE_TRACTION.ferrofluid.decelMult * DECEL_SCALE,
    };
  }
  return {
    speedMult: SURFACE_TRACTION.concrete.speedMult,
    accelMult: SURFACE_TRACTION.concrete.accelMult,
    decelMult: SURFACE_TRACTION.concrete.decelMult * DECEL_SCALE,
  };
}
