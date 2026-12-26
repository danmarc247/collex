import { HEX_DIRS, HEX_W, hexToWorld, worldToHex } from '../../sim/core';
import { observeWorld } from '../../sim/observations';
import { lineOfSight } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { createShownFrom } from '../view/level/shownFrom';

type Spot = { x: number; z: number };
/** Metres of walking between the hero and the point: beside an offer, or in the surroundings of a store. */
const AWAY = { offer: 3, store: 26 } as const;
/** A review of a store starts at least this far from its guards, in metres. */
const CLEAR = 4;

const nearest = (from: Spot, all: readonly Spot[]) =>
  Math.min(...all.map((p) => Math.hypot(p.x - from.x, p.z - from.z)));

/** Where a review starts: beside the rigged offer, or where most guards of the locked store are in view. */
export function spotNearPoint(sim: Sim): Spot {
  const { nav, level } = sim;
  const { point } = level;
  if (!point) throw Error('Missing review point');
  const sees = (a: Spot, b: Spot) => lineOfSight(nav, level, a.x, a.z, b.x, b.z);
  const world = observeWorld(sim);
  const guards = world.point?.guards ?? [];
  const ids = new Set(guards.map((g) => g.id));
  const others = world.enemies.filter((e) => !ids.has(e.id)).map((e) => e.position);
  const shownFrom = createShownFrom();
  let best: Spot | null = null;
  let most = 0;
  const from = worldToHex(point.x, point.z);
  const steps = new Map([[from.row * nav.w + from.col, 0]]);
  for (const [cell, step] of steps) {
    const row = Math.floor(cell / nav.w);
    const spot = hexToWorld(cell % nav.w, row);
    const far = step * HEX_W;
    if (point.kind === 'offer') {
      if (far >= AWAY.offer && sees(spot, point)) return { x: spot.x, z: spot.z };
    } else if (far > AWAY.store) break;
    else if (
      nav.walk[cell] &&
      Math.hypot(spot.x - point.x, spot.z - point.z) >= AWAY.offer &&
      nearest(spot, guards) >= CLEAR &&
      nearest(spot, others) > nearest(spot, guards)
    ) {
      const count = shownFrom(spot, guards).filter((g) => sees(spot, g)).length;
      if (count > most) {
        most = count;
        best = { x: spot.x, z: spot.z };
      }
    }
    for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
      const next = (row + dr) * nav.w + (cell % nav.w) + dc;
      if (nav.walk[next] && !steps.has(next)) steps.set(next, step + 1);
    }
  }
  if (!best) throw Error('Missing review place');
  return best;
}
