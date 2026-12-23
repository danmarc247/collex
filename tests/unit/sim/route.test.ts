import { expect, test } from 'vitest';
import { HEX_W, hexToWorld } from '../../../src/sim/hex';
import { buildLevel, Tile } from '../../../src/sim/level';
import { buildNav, cellAt, fillField, UNREACHABLE } from '../../../src/sim/nav';
import { createRng } from '../../../src/sim/rng';
import { routeBetween, routeLength, walkableLine } from '../../../src/sim/route';
import type { NavGrid } from '../../../src/sim/sim';

const start = hexToWorld(2, 8);
const goal = hexToWorld(8, 8);
function grid(): NavGrid {
  return { w: 16, h: 16, walk: new Uint8Array(256).fill(1), dist: new Uint16Array(256), target: -1 };
}
function query(nav: NavGrid, end = goal, smooth = true) {
  fillField(nav, cellAt(nav, end.x, end.z), nav.dist, UNREACHABLE);
  return routeBetween(nav, nav.dist, start.x, start.z, smooth);
}

test('Open floor, straight line', () => {
  const route = query(grid());
  expect(route).toEqual([start, goal]);
  expect(routeLength(route)).toBeCloseTo(6.44, 1);
});
test('Wall detour', () => {
  const nav = grid();
  for (let row = 6; row <= 10; row++) nav.walk[row * 16 + 7] = 0;
  const end = hexToWorld(13, 8);
  const raw = query(nav, end, false);
  expect(raw).toHaveLength(15);
  expect(raw[0]).toEqual(start);
  expect(raw.at(-1)).toEqual(end);
  for (const p of raw) expect(nav.walk[cellAt(nav, p.x, p.z)]).toBe(1);
  expect(routeLength(raw)).toBeCloseTo(14 * HEX_W, 8);
});
test('Unreachable', () => {
  const nav = grid();
  for (let row = 0; row < 16; row++) nav.walk[row * 16 + 5] = 0;
  expect(query(nav)).toEqual([]);
  expect(routeBetween(nav, nav.dist, goal.x, goal.z)).toEqual([]);
  expect(routeBetween(nav, nav.dist, -1, -1)).toEqual([]);
});
test('Pure', () => {
  const nav = grid();
  nav.walk[8 * 16 + 5] = 0;
  const expected = query(nav);
  const before = structuredClone(nav);
  for (let i = 0; i < 1000; i++) expect(routeBetween(nav, nav.dist, start.x, start.z)).toEqual(expected);
  expect(nav).toEqual(before);
});
test('Corner kept', () => {
  const nav = grid();
  nav.walk.fill(0);
  for (let x = 2; x <= 8; x++) nav.walk[8 * 16 + x] = 1;
  for (let i = 1; i <= 5; i++) nav.walk[(8 + i) * 16 + 8 + Math.floor(i / 2)] = 1;
  const end = hexToWorld(10, 13);
  expect(query(nav, end)).toEqual([start, goal, end]);
});
test('Prop in the way and broken prop opens the line', () => {
  const level = buildLevel('reference', 7, 0);
  const crate = level.props.find((p) => p.kind === 'crate' && p.solid);
  if (!crate) throw new Error('Expected a solid crate');
  const floor = {
    ...level,
    tiles: level.tiles.slice().fill(Tile.FLOOR),
    obstacles: [],
    props: [{ ...crate, ...hexToWorld(5, 8) }],
  };
  const nav = buildNav(floor);
  const detour = query(nav);
  expect(walkableLine(nav, start, goal)).toBe(false);
  expect(detour.length).toBeGreaterThan(2);
  for (const [i, p] of detour.entries()) {
    const next = detour[i + 1];
    if (next) expect(walkableLine(nav, p, next)).toBe(true);
  }
  const opened = buildNav(floor, new Set([0]));
  expect(walkableLine(opened, start, goal)).toBe(true);
  expect(query(opened)).toEqual([start, goal]);
});

test.each([7, 42])('deterministic routes to 1000 sampled goals for seed %i', (seed) => {
  const rng = createRng(seed);
  const nav = grid();
  for (let i = 0; i < nav.walk.length; i++) if (rng.chance(0.2)) nav.walk[i] = 0;
  nav.walk[cellAt(nav, start.x, start.z)] = 1;
  for (let i = 0; i < 1000; i++) {
    const end = hexToWorld(rng.int(0, 15), rng.int(0, 15));
    const first = query(nav, end);
    expect(query(nav, end)).toEqual(first);
    const cost = nav.dist[cellAt(nav, start.x, start.z)];
    if (cost === 0 || cost === UNREACHABLE || !nav.walk[cellAt(nav, end.x, end.z)]) expect(first).toEqual([]);
    else {
      // Compare centre shortcuts with the general point-to-point sampler.
      const raw = query(nav, end, false);
      const expected = [start];
      let anchor = start;
      for (let j = 2; j < raw.length; j++) {
        if (!walkableLine(nav, anchor, raw[j] as typeof start)) {
          anchor = raw[j - 1] as typeof start;
          expected.push(anchor);
        }
      }
      expected.push(end);
      expect(first).toEqual(expected);
      expect(first[0]).toEqual(start);
      expect(first.at(-1)).toEqual(end);
    }
  }
});
