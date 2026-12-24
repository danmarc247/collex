import { roomAt } from '../../sim/level';
import { observeWorld } from '../../sim/observations';
import { lineOfSight, walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';

type Spot = { x: number; z: number };
/** Far enough that the pack goes on strolling, and near enough to watch it, in metres. */
const WATCH = 12.5;

/** A spot from which most of a sleeping pack can be watched without waking anybody. */
export function spotBeforeIdlePack(sim: Sim): Spot {
  const all = observeWorld(sim).enemies.map((e) => ({ at: e.position, pack: e.enemy.pack }));
  let best: Spot | null = null;
  let most = 1;
  for (const { at, pack } of all) {
    if (roomAt(sim.level.rooms, at.x, at.z)?.kind !== 'combat') continue;
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const spot = { x: at.x + WATCH * Math.cos(a), z: at.z + WATCH * Math.sin(a) };
      if (!walkable(sim.nav, spot.x, spot.z)) continue;
      if (all.some((o) => Math.hypot(o.at.x - spot.x, o.at.z - spot.z) < WATCH - 0.01)) continue;
      const seen = all.filter(
        (o) =>
          o.pack === pack &&
          Math.hypot(o.at.x - spot.x, o.at.z - spot.z) < WATCH + 4 &&
          lineOfSight(sim.nav, sim.level, o.at.x, o.at.z, spot.x, spot.z),
      ).length;
      if (seen > most) {
        most = seen;
        best = spot;
      }
    }
  }
  if (!best) throw Error('Missing review pack');
  return best;
}
