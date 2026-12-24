import { HEX_DIRS, HEX_W, hexToWorld, worldToHex } from '../../sim/hex';
import type { Sim } from '../../sim/sim';

/** Metres of walking between the hero and the point: beside an offer, but outside the guards of a store. */
const AWAY = { offer: 3, store: 14 } as const;

/** Where a review of the locked store or the rigged offer starts. */
export function spotNearPoint(sim: Sim): { x: number; z: number } {
  const { nav, level } = sim;
  const { point } = level;
  if (!point) throw Error('Missing review point');
  const from = worldToHex(point.x, point.z);
  const steps = new Map([[from.row * nav.w + from.col, 0]]);
  for (const [cell, step] of steps) {
    const row = Math.floor(cell / nav.w);
    if (step * HEX_W >= AWAY[point.kind]) return hexToWorld(cell % nav.w, row);
    for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
      const next = (row + dr) * nav.w + (cell % nav.w) + dc;
      if (nav.walk[next] && !steps.has(next)) steps.set(next, step + 1);
    }
  }
  throw Error('Missing review place');
}
