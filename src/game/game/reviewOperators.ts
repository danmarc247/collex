import { walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';

/** In front of the shop, far enough that its operator goes on working, in metres. */
const WATCH = { ahead: 6.5, side: 1.5 } as const;

export function spotBeforeOperator(sim: Sim): { x: number; z: number } {
  const shop = sim.level.stations.find((s) => s.kind === 'merchant');
  if (!shop) throw Error('Missing review station');
  const a = (shop.rot * Math.PI) / 2;
  const at = {
    x: shop.x + Math.sin(a) * WATCH.ahead + Math.cos(a) * WATCH.side,
    z: shop.z + Math.cos(a) * WATCH.ahead - Math.sin(a) * WATCH.side,
  };
  if (!walkable(sim.nav, at.x, at.z)) throw Error('Missing review place');
  return at;
}
