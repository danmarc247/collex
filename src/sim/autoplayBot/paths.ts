/**
 * Breadth-first search on the hex grid: path to a goal and nearest unvisited cell. Every search first takes
 * only the steps a body fits through, and narrower ones when nothing else leads there.
 */

import { freeSteps, HEX_DIRS, roomySteps } from '../core';
import type { NavGrid } from '../world/sim';
import { nearestWalkableCell } from './cells';

// Reusable BFS scratch buffers (zero per-call allocation; O(1) visited reset via stamp).
let bfsCap = 0;
let bfsParent = new Int32Array(0);
let bfsSeen = new Uint32Array(0);
let bfsQueue = new Int32Array(0);
let bfsStamp = 1;

function ensureBfsBuffers(n: number): number {
  if (n > bfsCap) {
    bfsCap = n;
    bfsParent = new Int32Array(n);
    bfsSeen = new Uint32Array(n);
    bfsQueue = new Int32Array(n);
    bfsStamp = 1;
  } else {
    bfsStamp++;
    if (bfsStamp >= 0xffff_fffe) {
      bfsSeen.fill(0);
      bfsStamp = 1;
    }
  }
  return bfsStamp;
}

/** Bit d is set for the neighbours in direction d of `HEX_DIRS` that can be entered from this cell. */
function stepsFrom(nav: NavGrid, col: number, row: number, narrow: boolean): number {
  const free = freeSteps(nav, col, row);
  return narrow ? free : roomySteps(free);
}

function reconstructPath(parent: Int32Array, startCell: number, goalCell: number): number[] {
  const rev: number[] = [];
  let cur = goalCell;
  while (cur !== -1 && cur !== startCell) {
    rev.push(cur);
    cur = parent[cur] ?? -1;
  }
  rev.reverse();
  return rev;
}

function bfsPathInternal(
  nav: NavGrid,
  startCell: number,
  goalCell: number,
  avoidA: ReadonlySet<number> | null,
  avoidB: ReadonlySet<number> | null,
  narrow: boolean,
): number[] {
  const n = nav.w * nav.h;
  if (startCell < 0 || goalCell < 0 || startCell >= n || goalCell >= n) return [];
  if (startCell === goalCell) return [goalCell];
  const { w } = nav;
  const stamp = ensureBfsBuffers(n);
  let head = 0;
  let tail = 0;
  bfsSeen[startCell] = stamp;
  bfsParent[startCell] = -1;
  bfsQueue[tail++] = startCell;

  while (head < tail) {
    const cur = bfsQueue[head++] as number;
    if (cur === goalCell) return reconstructPath(bfsParent, startCell, goalCell);
    const cx = cur % w;
    const cz = (cur - cx) / w;
    const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
    const steps = stepsFrom(nav, cx, cz, narrow);
    for (let d = 0; d < 6; d++) {
      if (!(steps & (1 << d))) continue;
      const pair = dirs[d] as readonly [number, number];
      const ni = (cz + pair[1]) * w + cx + pair[0];
      if (bfsSeen[ni] === stamp) continue;
      if (avoidA && ni !== goalCell && avoidA.has(ni)) continue;
      if (avoidB && ni !== goalCell && avoidB.has(ni)) continue;
      bfsSeen[ni] = stamp;
      bfsParent[ni] = cur;
      bfsQueue[tail++] = ni;
    }
  }
  return [];
}

/** The way over the fewest hazard cells, for a goal that no safe way reaches. */
function leastHazardPath(
  nav: NavGrid,
  startCell: number,
  goalCell: number,
  blacklisted: ReadonlySet<number> | null,
  hazardCells: ReadonlySet<number>,
  narrow: boolean,
): number[] {
  const { w, h } = nav;
  const n = w * h;
  if (startCell < 0 || goalCell < 0 || startCell >= n || goalCell >= n) return [];
  const stamp = ensureBfsBuffers(n);
  bfsSeen[startCell] = stamp;
  bfsParent[startCell] = -1;
  // Every round reaches all cells that cost one hazard cell more than those of the round before.
  let round = [startCell];
  while (round.length > 0) {
    const beyond: number[] = [];
    for (let head = 0; head < round.length; head++) {
      const cur = round[head] as number;
      if (cur === goalCell) return reconstructPath(bfsParent, startCell, goalCell);
      const cx = cur % w;
      const cz = (cur - cx) / w;
      const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
      const steps = stepsFrom(nav, cx, cz, narrow);
      for (let d = 0; d < 6; d++) {
        if (!(steps & (1 << d))) continue;
        const pair = dirs[d] as readonly [number, number];
        const ni = (cz + pair[1]) * w + cx + pair[0];
        if (bfsSeen[ni] === stamp || (blacklisted?.has(ni) && ni !== goalCell)) continue;
        bfsSeen[ni] = stamp;
        bfsParent[ni] = cur;
        (hazardCells.has(ni) ? beyond : round).push(ni);
      }
    }
    round = beyond;
  }
  return [];
}

export function findHexPath(
  nav: NavGrid,
  startCell: number,
  rawGoalCell: number,
  blacklisted: ReadonlySet<number>,
  hazardCells: ReadonlySet<number> | null,
): number[] {
  const goalCell = nearestWalkableCell(nav, rawGoalCell);
  if (goalCell < 0) return [];
  const wide = findWay(nav, startCell, goalCell, blacklisted, hazardCells, false);
  return wide.length > 0 ? wide : findWay(nav, startCell, goalCell, blacklisted, hazardCells, true);
}

function findWay(
  nav: NavGrid,
  startCell: number,
  goalCell: number,
  blacklisted: ReadonlySet<number>,
  hazardCells: ReadonlySet<number> | null,
  narrow: boolean,
): number[] {
  const bl = blacklisted.size > 0 ? blacklisted : null;
  if (hazardCells && hazardCells.size > 0) {
    const safePath = bfsPathInternal(nav, startCell, goalCell, bl, hazardCells, narrow);
    if (safePath.length > 0) return safePath;
    // A previous stall is a hint. Retry that crossing before walking into a live hazard.
    if (bl) {
      const retry = bfsPathInternal(nav, startCell, goalCell, null, hazardCells, narrow);
      if (retry.length > 0) return retry;
    }
    const crossing = leastHazardPath(nav, startCell, goalCell, bl, hazardCells, narrow);
    if (crossing.length > 0) return crossing;
  }
  const path = bfsPathInternal(nav, startCell, goalCell, bl, null, narrow);
  if (path.length > 0 || !bl) return path;
  return bfsPathInternal(nav, startCell, goalCell, null, null, narrow);
}

const NO_CELLS: ReadonlySet<number> = new Set();

/** The way through the hazard to the nearest cell outside it. Empty when there is none. */
export function pathOutOfHazard(nav: NavGrid, startCell: number, hazardCells: ReadonlySet<number>): number[] {
  // The search for unvisited floor, with the hazard as the visited part.
  return findNearestFrontier(nav, startCell, hazardCells, NO_CELLS, null)?.path ?? [];
}

function findNearestFrontierInternal(
  nav: NavGrid,
  startCell: number,
  visitedSet: ReadonlySet<number>,
  blacklisted: ReadonlySet<number>,
  hazardCells: ReadonlySet<number> | null,
  narrow: boolean,
): { goalCell: number; path: number[] } | null {
  const n = nav.w * nav.h;
  if (startCell < 0 || startCell >= n) return null;
  const { w } = nav;
  const stamp = ensureBfsBuffers(n);
  let head = 0;
  let tail = 0;
  bfsSeen[startCell] = stamp;
  bfsParent[startCell] = -1;
  bfsQueue[tail++] = startCell;

  while (head < tail) {
    const cur = bfsQueue[head++] as number;
    if (cur !== startCell && !visitedSet.has(cur) && !blacklisted.has(cur) && !hazardCells?.has(cur)) {
      return { goalCell: cur, path: reconstructPath(bfsParent, startCell, cur) };
    }
    const cx = cur % w;
    const cz = (cur - cx) / w;
    const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
    const steps = stepsFrom(nav, cx, cz, narrow);
    for (let d = 0; d < 6; d++) {
      if (!(steps & (1 << d))) continue;
      const pair = dirs[d] as readonly [number, number];
      const ni = (cz + pair[1]) * w + cx + pair[0];
      if (bfsSeen[ni] === stamp || blacklisted.has(ni)) continue;
      if (hazardCells?.has(ni)) continue;
      bfsSeen[ni] = stamp;
      bfsParent[ni] = cur;
      bfsQueue[tail++] = ni;
    }
  }
  return null;
}

export function findNearestFrontier(
  nav: NavGrid,
  startCell: number,
  visitedSet: ReadonlySet<number>,
  blacklisted: ReadonlySet<number>,
  hazardCells: ReadonlySet<number> | null,
): { goalCell: number; path: number[] } | null {
  const hazards = hazardCells?.size ? hazardCells : null;
  const search = (avoid: ReadonlySet<number> | null, narrow: boolean) =>
    findNearestFrontierInternal(nav, startCell, visitedSet, blacklisted, avoid, narrow);
  const wide = (hazards && search(hazards, false)) ?? search(null, false);
  return wide ?? (hazards && search(hazards, true)) ?? search(null, true);
}
