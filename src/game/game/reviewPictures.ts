/** Review jump for the neon pictures: before the first screen that the resting camera shows from its spot. */
import { walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { keepClear } from '../view/level/litter/keepClear';
import { gateSign, placeScreens } from '../view/level/pictures/places';
import { serviceSites } from '../view/level/serviceDrops';

/** Metres before the glass, the best distance first. */
const BEFORE = [2.6, 3.2, 2.1, 1.7] as const;

/** Where the hero of the jump stands; undefined for other reviews. */
export function spotBeforePicture(sim: Sim, id: Review['id']) {
  if (id !== 'neon-pictures') return;
  const { level, nav } = sim;
  const screens = placeScreens(level, keepClear(sim), serviceSites(level));
  const sign = gateSign(level);
  for (const s of sign ? [...screens, sign] : screens)
    for (const d of BEFORE) {
      const at = { x: s.x + Math.sin(s.yaw) * d, z: s.z + Math.cos(s.yaw) * d };
      if (walkable(nav, at.x, at.z)) return at;
    }
  throw Error('Missing review picture');
}
