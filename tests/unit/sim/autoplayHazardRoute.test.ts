import { expect, test } from 'vitest';
import { findHexPath } from '../../../src/sim/ai/autoplayBot/paths';
import type { NavGrid } from '../../../src/sim/nav';

// Two crossings, one on each row. Cells 2 and 7 form a cut across the corridor.
const nav: NavGrid = {
  w: 5,
  h: 2,
  walk: new Uint8Array(10).fill(1),
  dist: new Uint16Array(10),
  target: -1,
};

test('a previous navigation stall cannot force a route through a live vent', () => {
  const path = findHexPath(nav, 0, 4, new Set([7]), new Set([2]));
  expect(path).toContain(7);
  expect(path).not.toContain(2);
  expect(path.at(-1)).toBe(4);
});

test('when both crossings are dangerous the bot still avoids a known obstruction', () => {
  expect(findHexPath(nav, 0, 4, new Set([7]), new Set([2, 7]))).toEqual([1, 2, 3, 4]);
});

test('a safe route around both obstacles takes precedence over a stale shortcut', () => {
  const path = findHexPath(nav, 0, 4, new Set([2]), new Set([5]));
  expect(path).toContain(7);
  expect(path).not.toContain(2);
  expect(path).not.toContain(5);
});
