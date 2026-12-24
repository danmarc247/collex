/** Walkable neighbours of a cell on the hex grid. */

import { HEX_DIRS } from '../core';
import type { NavGrid } from '../world/sim';

export function markVisitedNeighborhood(nav: NavGrid, centerCell: number, visited: Set<number>): void {
  if (centerCell < 0) return;
  const { w, h, walk } = nav;
  visited.add(centerCell);
  const cx = centerCell % w;
  const cz = (centerCell - cx) / w;
  const dirs1 = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
  for (let d = 0; d < 6; d++) {
    const pair = dirs1[d] as readonly [number, number];
    const nx = cx + pair[0];
    const nz = cz + pair[1];
    if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
    const ni = nz * w + nx;
    if (walk[ni] !== 1) continue;
    visited.add(ni);
    const dirs2 = HEX_DIRS[nz & 1] as readonly (readonly [number, number])[];
    for (let d2 = 0; d2 < 6; d2++) {
      const pair2 = dirs2[d2] as readonly [number, number];
      const nx2 = nx + pair2[0];
      const nz2 = nz + pair2[1];
      if (nx2 < 0 || nz2 < 0 || nx2 >= w || nz2 >= h) continue;
      const ni2 = nz2 * w + nx2;
      if (walk[ni2] === 1) visited.add(ni2);
    }
  }
}

export function nearestWalkableCell(nav: NavGrid, cell: number): number {
  if (cell < 0 || cell >= nav.walk.length) return -1;
  if (nav.walk[cell] === 1) return cell;
  const { w, h, walk } = nav;
  const cx = cell % w;
  const cz = (cell - cx) / w;
  const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
  for (let d = 0; d < 6; d++) {
    const pair = dirs[d] as readonly [number, number];
    const nx = cx + pair[0];
    const nz = cz + pair[1];
    if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
    const ni = nz * w + nx;
    if (walk[ni] === 1) return ni;
  }
  return -1;
}

function countWalkableNeighbors(nav: NavGrid, cell: number): number {
  const { w, h, walk } = nav;
  const cx = cell % w;
  const cz = (cell - cx) / w;
  const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
  let count = 0;
  for (let d = 0; d < 6; d++) {
    const pair = dirs[d] as readonly [number, number];
    const nx = cx + pair[0];
    const nz = cz + pair[1];
    if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
    if (walk[nz * w + nx] === 1) count++;
  }
  return count;
}

export function pickOpenNeighborCell(
  nav: NavGrid,
  cell: number,
  blacklisted: ReadonlySet<number>,
  hazardCells: ReadonlySet<number> | null,
): number {
  if (cell < 0) return -1;
  const { w, h, walk } = nav;
  const cx = cell % w;
  const cz = (cell - cx) / w;
  const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
  let bestCell = -1;
  let bestScore = -1000;
  for (let d = 0; d < 6; d++) {
    const pair = dirs[d] as readonly [number, number];
    const nx = cx + pair[0];
    const nz = cz + pair[1];
    if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
    const ni = nz * w + nx;
    if (walk[ni] !== 1 || blacklisted.has(ni)) continue;
    const hazardPenalty = hazardCells?.has(ni) ? -100 : 0;
    const score = countWalkableNeighbors(nav, ni) + hazardPenalty;
    if (score > bestScore) {
      bestScore = score;
      bestCell = ni;
    }
  }
  return bestCell;
}
