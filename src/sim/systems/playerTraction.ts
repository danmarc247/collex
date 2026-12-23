import { Paint } from '../events';
import { PAINT_RULES, PLAYER } from '../tuning';
import { LOCOMOTION_TUNING, SURFACE_TRACTION, type SurfaceTraction } from './heroLocomotion';
import type { SimInternal } from './internal';
import { paintAt } from './paint';

const DECEL_SCALE = LOCOMOTION_TUNING.decelSteps / PLAYER.decelSteps;

/** Resolves floor paint into a player traction profile matching tuning and dry-stop rules. */
export function playerTraction(sim: SimInternal, x: number, z: number): SurfaceTraction {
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
