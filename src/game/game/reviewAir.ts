/** Stands the hero in front of a broken pipe, for the reviews of steam, sparks and short circuits. */
import type { Sim } from '../../sim/world/sim';
import { serviceSites } from '../view/level/serviceDrops';

export function spotBeforeFault(sim: Sim, id: string): { x: number; z: number } | undefined {
  if (!id.startsWith('air-')) return undefined;
  const sites = serviceSites(sim.level);
  const start = sim.level.start;
  const site = sites.toSorted(
    (a, b) => Math.hypot(a.x - start.x, a.z - start.z) - Math.hypot(b.x - start.x, b.z - start.z),
  )[0];
  if (!site) throw Error('Missing review pipe');
  return { x: site.x + Math.sin(site.yaw) * 1.6, z: site.z + Math.cos(site.yaw) * 1.6 };
}
