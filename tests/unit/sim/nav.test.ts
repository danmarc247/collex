import { expect, test } from 'vitest';
import { buildLevel } from '../../../src/sim/level';
import { buildNav, cellAt, lineOfSight, UNREACHABLE, updateFlow } from '../../../src/sim/nav';

const level = buildLevel('reference', 7, 0);

test('nav: walls and solid props block, floor is walkable', () => {
  const nav = buildNav(level);
  expect(nav.walk[cellAt(nav, 0.5, 0.5)]).toBe(0);
  expect(nav.walk[cellAt(nav, 12.5, 12.5)]).toBe(1);
  expect(nav.walk[cellAt(nav, 6.5, 7.5)]).toBe(0); // crate
  const crate = level.props.findIndex((p) => p.kind === 'crate');
  const opened = buildNav(level, new Set([crate]));
  expect(opened.walk[cellAt(nav, level.props[crate]?.x ?? 0, level.props[crate]?.z ?? 0)]).toBe(1);
});

test('nav: flow field counts down toward the player and skips walls', () => {
  const nav = buildNav(level);
  updateFlow(nav, 12.5, 12.5);
  expect(nav.dist[cellAt(nav, 12.5, 12.5)]).toBe(0);
  expect(nav.dist[cellAt(nav, 13.5, 12.5)]).toBe(2);
  expect(nav.dist[cellAt(nav, 13.5, 13.5)]).toBe(3);
  expect(nav.dist[cellAt(nav, 0.5, 0.5)]).toBe(UNREACHABLE);
  const target = nav.target;
  updateFlow(nav, 12.7, 12.2);
  expect(nav.target).toBe(target);
});

test('nav: line of sight stops at walls only', () => {
  const nav = buildNav(level);
  expect(lineOfSight(nav, level, 2, 2, 20, 20)).toBe(true);
  expect(lineOfSight(nav, level, 2, 12, -3, 12)).toBe(false);
});
