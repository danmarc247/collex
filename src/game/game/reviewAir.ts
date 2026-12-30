/** Stands the hero in front of a broken pipe or lamp, for the reviews of steam, sparks and short circuits. */
import { walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import { serviceSites } from '../view/level/serviceDrops';
import { faultPlaces } from '../view/level/weather/faultPlaces';

/** Metres before the fault, the best distance first. */
const BEFORE = [2.4, 3, 1.8, 3.6] as const;
/** Metres around the hero that the picture shows well. */
const VIEW = 11;

/** No wall between the hero and the resting camera hides the floor. */
const openTowardsCamera = (sim: Sim, at: { x: number; z: number }): boolean =>
  [1, 2, 3, 4, 5].every((d) =>
    walkable(sim.nav, at.x + Math.sin(CAMERA.azimuth) * d, at.z + Math.cos(CAMERA.azimuth) * d),
  );

export function spotBeforeFault(sim: Sim, id: string): { x: number; z: number } | undefined {
  if (!id.startsWith('air-')) return undefined;
  const faults = faultPlaces(sim.level.lights, serviceSites(sim.level));
  let best: { x: number; z: number } | undefined;
  let most = 0;
  for (const f of faults) {
    const at = BEFORE.map((d) => ({ x: f.x + Math.sin(f.yaw) * d, z: f.z + Math.cos(f.yaw) * d })).find((p) =>
      walkable(sim.nav, p.x, p.z),
    );
    if (!at || !openTowardsCamera(sim, at)) continue;
    const seen = faults.filter((o) => Math.hypot(o.x - at.x, o.z - at.z) < VIEW).length;
    if (seen > most) [best, most] = [at, seen];
  }
  if (!best) throw Error('Missing review fault');
  return best;
}
