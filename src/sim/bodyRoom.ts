/**
 * Room for bodies on the hex grid: which steps between neighbouring cells a body fits through, and how
 * wide a body counts against walls and cover.
 *
 * Two neighbouring cells share an edge of 0.62 m. With both cells beside that edge blocked nothing gets
 * through, not even the player (0.8 m wide). With one of them open the way is at least one cell wide, 1.07 m.
 */
import { HEX_DIRS } from './hex';

/** The widest body (radius in m) that gets through every step `roomySteps` leaves. */
export const MAX_TERRAIN_RADIUS = 0.5;

/** Floor guards and bosses (radius in m from here on) keep their width: they stay in their arenas. */
const BOSS_RADIUS = 1;

/** Radius against walls and cover. Hits, attacks and pushing between bodies keep the real one. */
export function terrainRadius(bodyRadius: number): number {
  return bodyRadius >= BOSS_RADIUS ? bodyRadius : Math.min(bodyRadius, MAX_TERRAIN_RADIUS);
}

interface Grid {
  readonly w: number;
  readonly h: number;
  readonly walk: Uint8Array;
}

/** Bit d is set when the neighbour in direction d of `HEX_DIRS` can be walked on. */
export function freeSteps({ w, h, walk }: Grid, col: number, row: number): number {
  // Interior cells need no bounds checks. On odd rows both diagonal pairs shift right.
  if (col > 0 && col + 1 < w && row > 0 && row + 1 < h) {
    const cell = row * w + col;
    const diagonal = cell + (row & 1);
    return (
      Number(walk[cell + 1] === 1) |
      (Number(walk[diagonal + w] === 1) << 1) |
      (Number(walk[diagonal + w - 1] === 1) << 2) |
      (Number(walk[cell - 1] === 1) << 3) |
      (Number(walk[diagonal - w - 1] === 1) << 4) |
      (Number(walk[diagonal - w] === 1) << 5)
    );
  }
  const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
  let free = 0;
  for (let d = 0; d < 6; d++) {
    const pair = dirs[d] as readonly [number, number];
    const c = col + pair[0];
    const r = row + pair[1];
    if (c >= 0 && r >= 0 && c < w && r < h && walk[r * w + c] === 1) free |= 1 << d;
  }
  return free;
}

/**
 * The steps out of `freeSteps` that a body fits through. The cells beside the edge of direction d are
 * the neighbours in the directions d - 1 and d + 1; one of them has to be open.
 */
export function roomySteps(free: number): number {
  return free & ((free << 1) | (free >> 5) | (free >> 1) | (free << 5));
}
