/**
 * Floor with room for a boss: cells whose six neighbours are all open, 1.24 m from the centre to the next
 * wall. Corridors cut it into areas a boss cannot leave.
 */
import { freeSteps } from './bodyRoom';
import { HEX_DIRS } from './hex';

const ALL_FREE = 0b111111;

export interface OpenFloor {
  /** Area of each cell, counted from 1. 0: a wall, or too narrow for a boss. */
  readonly area: Int32Array;
  /** Cells per area. Index 0 is unused. */
  readonly sizes: readonly number[];
}

export function openFloor(grid: { w: number; h: number; walk: Uint8Array }): OpenFloor {
  const { w, walk } = grid;
  const area = new Int32Array(walk.length);
  const isOpen = (cell: number) =>
    walk[cell] === 1 && freeSteps(grid, cell % w, Math.floor(cell / w)) === ALL_FREE;
  const sizes = [0];
  for (let start = 0; start < walk.length; start++) {
    if (area[start] !== 0 || !isOpen(start)) continue;
    const id = sizes.length;
    area[start] = id;
    const cells = [start];
    for (const cell of cells) {
      // An open cell never lies on the rim, so its neighbours need no bounds check.
      for (const [dc, dr] of HEX_DIRS[Math.floor(cell / w) & 1] ?? []) {
        const next = cell + dr * w + dc;
        if (area[next] !== 0 || !isOpen(next)) continue;
        area[next] = id;
        cells.push(next);
      }
    }
    sizes.push(cells.length);
  }
  return { area, sizes };
}
