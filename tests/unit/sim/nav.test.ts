import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { HEX_DIRS, HEX_R, hexToWorld } from '../../../src/sim/core';
import { buildLevel, Tile } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { damageProp } from '../../../src/sim/systems/props';
import {
  buildNav,
  cellAt,
  isLineClear,
  lineOfSight,
  UNREACHABLE,
  updateFlow,
} from '../../../src/sim/world/nav';
import { PropEntity } from '../../../src/sim/world/traits';
import { actions, must, playerPos, refSim } from './helpers';

const level = buildLevel('reference', 7, 0);

// Scenario: Broken prop is ignored
test('nav: walls and solid props block, floor is walkable', () => {
  const nav = buildNav(level);
  const wallPos = hexToWorld(0, 0);
  const floorPos = hexToWorld(12, 12);
  expect(nav.walk[cellAt(nav, wallPos.x, wallPos.z)]).toBe(0);
  expect(nav.walk[cellAt(nav, floorPos.x, floorPos.z)]).toBe(1);
  const crate = level.props.findIndex((p) => p.kind === 'crate');
  const crateProp = level.props[crate];
  expect(nav.walk[cellAt(nav, crateProp?.x ?? 0, crateProp?.z ?? 0)]).toBe(0); // crate
  const opened = buildNav(level, new Set([crate]));
  expect(opened.walk[cellAt(nav, crateProp?.x ?? 0, crateProp?.z ?? 0)]).toBe(1);
});

test('nav: flow field counts down toward the player and skips walls', () => {
  const nav = buildNav(level);
  const center = hexToWorld(12, 12);
  const east = hexToWorld(13, 12);
  const southEast = hexToWorld(12, 13);
  const twoAway = hexToWorld(14, 12);
  const wallPos = hexToWorld(0, 0);
  updateFlow(nav, center.x, center.z);
  expect(nav.dist[cellAt(nav, center.x, center.z)]).toBe(0);
  expect(nav.dist[cellAt(nav, east.x, east.z)]).toBe(2);
  expect(nav.dist[cellAt(nav, southEast.x, southEast.z)]).toBe(2);
  expect(nav.dist[cellAt(nav, twoAway.x, twoAway.z)]).toBe(4);
  expect(nav.dist[cellAt(nav, wallPos.x, wallPos.z)]).toBe(UNREACHABLE);
  const target = nav.target;
  updateFlow(nav, center.x + 0.1, center.z - 0.1);
  expect(nav.target).toBe(target);
});

// Scenario: Leaving the grid
test('nav: line of sight stops at walls only', () => {
  const nav = buildNav(level);
  const a = hexToWorld(2, 2);
  const b = hexToWorld(20, 20);
  assert(
    lineOfSight(nav, level, a.x, a.z, b.x, b.z),
    'the line between two open cells must be clear of walls',
  );
  assert(
    !lineOfSight(nav, level, a.x, 12, -3, 12),
    'should not hold: lineOfSight(nav, level, a.x, 12, -3, 12)',
  );
});

test('Solid prop blocks its cell: the crate cell is shut, its floor neighbours are open', () => {
  const nav = buildNav(level);
  const crate = level.props.find((p) => p.kind === 'crate');
  assert(crate, 'the level has a crate');
  const cell = cellAt(nav, crate.x, crate.z);
  expect(nav.walk[cell]).toBe(0);
  const row = Math.floor(cell / level.w);
  const floor = (HEX_DIRS[row % 2] as readonly (readonly [number, number])[])
    .map(([dx, dz]) => cell + dx + dz * level.w)
    .filter(
      (c) =>
        level.tiles[c] === Tile.FLOOR && !level.props.some((p) => p.solid && cellAt(nav, p.x, p.z) === c),
    );
  expect(floor.length).toBeGreaterThan(0);
  for (const c of floor) expect(nav.walk[c]).toBe(1);
});

test('Breaking a crate reopens a path: its cell opens and the field is rebuilt on the next step', () => {
  const sim = refSim();
  step(sim, actions());
  const crate = [...sim.world.query(PropEntity)].find((e) => must(e.get(PropEntity)).kind === 'crate');
  assert(crate, 'the reference room has a crate');
  const prop = sim.level.props[must(crate.get(PropEntity)).index];
  assert(prop?.solid, 'the crate is solid');
  const cell = cellAt(sim.nav, prop.x, prop.z);
  expect(sim.nav.dist[cell]).toBe(UNREACHABLE);
  damageProp(sim, crate, 1e6);
  expect(sim.nav.walk[cell]).toBe(1);
  step(sim, actions());
  const here = playerPos(sim);
  expect(sim.nav.target).toBe(cellAt(sim.nav, here.x, here.z));
  expect(sim.nav.dist[cell]).not.toBe(UNREACHABLE);
});

test('Wall between: a wall hex on the segment hides the far point, and so does leaving the grid', () => {
  const nav = buildNav(level);
  const a = hexToWorld(4, 8);
  const b = hexToWorld(12, 8);
  assert(lineOfSight(nav, level, a.x, a.z, b.x, b.z), 'open floor between the two points');
  const tiles = level.tiles.slice();
  tiles[8 * level.w + 8] = Tile.WALL;
  expect(lineOfSight(nav, { ...level, tiles }, a.x, a.z, b.x, b.z)).toBe(false);
});

test('levels build a walk grid without a navmesh zone or pathfinding dependency', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  expect({ ...pkg.dependencies, ...pkg.devDependencies }).not.toHaveProperty('three-pathfinding');
  expect(existsSync('src/engine/navigation/pathfinder.ts')).toBe(false);
  for (const scene of ['hub', 'tenement', 'foundry', 'stacks'] as const) {
    const area = buildLevel(scene, 7, 1);
    const grid = buildNav(area);
    expect(grid.walk[cellAt(grid, area.start.x, area.start.z)]).toBe(1);
    for (const data of [area, grid]) {
      expect(Object.keys(data).filter((key) => /navmesh|pathfindingZone/i.test(key))).toEqual([]);
    }
  }
});

test('nav: a clear line stops at cover too', () => {
  const nav = buildNav(level);
  const crate = level.props.find((p) => p.kind === 'crate');
  const { x, z } = crate ?? { x: 0, z: 0 };
  expect(lineOfSight(nav, level, x - 2, z, x + 2, z)).toBe(true);
  expect(isLineClear(nav, x - 2, z, x + 2, z)).toBe(false);
  const a = hexToWorld(12, 12);
  const b = hexToWorld(14, 12);
  expect(isLineClear(nav, a.x, a.z, b.x, b.z)).toBe(true);
});

test('nav: the bot detects tiny corner crossings in either direction and permits near misses', () => {
  const nav = buildNav(level);
  nav.walk.fill(1);
  const { x, z } = hexToWorld(12, 12);
  nav.walk[cellAt(nav, x, z)] = 0;
  for (const sign of [-1, 1]) {
    const from = x - sign * 2;
    const to = x + sign * 2.4;
    for (const offset of [-1, 1]) {
      const inside = z + offset * (HEX_R - 0.0001);
      const outside = z + offset * (HEX_R + 0.0001);
      expect(isLineClear(nav, from, inside, to, inside)).toBe(false);
      expect(isLineClear(nav, from, outside, to, outside)).toBe(true);
    }
  }
  expect(isLineClear(nav, x, z, x, z)).toBe(false);
  expect(isLineClear(nav, x + 2, z, x + 2, z)).toBe(true);
  expect(isLineClear(nav, x + 2, z, -1, z)).toBe(false);
});
