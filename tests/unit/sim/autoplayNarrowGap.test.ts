import { expect, test } from 'vitest';
import { findHexPath, findNearestFrontier } from '../../../src/sim/autoplayBot/paths';
import type { NavGrid } from '../../../src/sim/world/sim';

// The step from the start cell (3, 4) to (2, 3) passes between the walls (2, 4) and (3, 3): 0.62 m for a
// player of 0.8 m. The way round over the right side is longer. Taken from floor 3 of Sodium Lightbox, where
// the scripted player of seed 11 pushed against such a gap until it ran out of time (Collex-n4oy.6).
const W = 9;
const at = (col: number, row: number) => row * W + col;
const START = at(3, 4);
const GAP = at(2, 3);

function grid(rows: string[]): NavGrid {
  const walk = Uint8Array.from(rows.join(''), (c) => (c === '.' ? 1 : 0));
  return { w: W, h: rows.length, walk, dist: new Uint16Array(walk.length), target: -1 };
}

const withWayRound = grid([
  '#########',
  '#.......#',
  '#.......#',
  '#..###..#',
  '###.....#',
  '###.....#',
  '#########',
]);

const onlyGap = grid([
  '#########',
  '#.......#',
  '#.......#',
  '#..######',
  '###.....#',
  '###.....#',
  '#########',
]);

/** The two cells of the way round. */
const AROUND = [at(6, 3), at(7, 3)];
const usesWayRound = (path: number[]) => AROUND.some((cell) => path.includes(cell));

const NONE: ReadonlySet<number> = new Set();

test('the way goes round a gap the player does not fit through', () => {
  const path = findHexPath(withWayRound, START, GAP, NONE, null);
  expect(path.at(-1)).toBe(GAP);
  expect(usesWayRound(path)).toBe(true);
});

test('a hazard on the way round does not lead back into the gap', () => {
  const path = findHexPath(withWayRound, START, GAP, NONE, new Set(AROUND));
  expect(usesWayRound(path)).toBe(true);
});

test('unvisited floor behind the gap counts as far away', () => {
  const near = new Set([START, at(4, 4), at(3, 5), at(4, 5)]);
  const found = findNearestFrontier(withWayRound, START, near, NONE, null);
  expect(found?.goalCell).not.toBe(GAP);
});

test('a goal only the gap leads to still gets a way', () => {
  expect(findHexPath(onlyGap, START, GAP, NONE, null)).toEqual([GAP]);
});
