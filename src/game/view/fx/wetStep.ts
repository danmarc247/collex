/**
 * The splash of a foot in the wet (hero-motion): it rises where the drawn foot comes down and in that picture, not where
 * the rules count a step. Reads the floor, changes nothing.
 */
import { floorAt, type SimInternal } from '../../../sim/systems';
import type { Sim } from '../../../sim/world/sim';
import type { Particles } from './particles';

export function wetStep(
  particles: Pick<Particles, 'burst'>,
  sim: Sim,
  x: number,
  z: number,
  amount: number,
): boolean {
  if (!floorAt(sim as SimInternal, x, z).wet) return false;
  particles.burst('splash', x, 0.04, z, 0, -1, amount * 0.5);
  return true;
}
