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
  const count = walk.length;
  const area = new Int32Array(count);
  // -1 marks open cells without an area yet. A boss may need this again in mid-fight, when cover breaks.
  for (let cell = 0; cell < count; cell++) {
    if (walk[cell] === 1 && freeSteps(grid, cell % w, (cell / w) | 0) === ALL_FREE) area[cell] = -1;
  }
  const queue = new Int32Array(count);
  const sizes = [0];
  for (let start = 0; start < count; start++) {
    if (area[start] !== -1) continue;
    const id = sizes.length;
    area[start] = id;
    queue[0] = start;
    let tail = 1;
    for (let head = 0; head < tail; head++) {
      const cell = queue[head] as number;
      const dirs = HEX_DIRS[((cell / w) | 0) & 1] as readonly (readonly [number, number])[];
      // An open cell never lies on the rim, so its neighbours need no bounds check.
      for (let d = 0; d < 6; d++) {
        const dir = dirs[d] as readonly [number, number];
        const next = cell + dir[1] * w + dir[0];
        if (area[next] !== -1) continue;
        area[next] = id;
        queue[tail++] = next;
      }
    }
    sizes.push(tail);
  }
  return { area, sizes };
}
