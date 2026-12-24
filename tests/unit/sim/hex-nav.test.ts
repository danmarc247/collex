import { describe, expect, test } from 'vitest';
import {
  HEX_APOTHEM,
  HEX_DIRS,
  HEX_R,
  HEX_W,
  hexDistance,
  hexToWorld,
  hexWorldBounds,
  pushCircleOutOfHex,
  worldToHex,
} from '../../../src/sim/core';
import type { Level } from '../../../src/sim/level/schema';
import { Tile } from '../../../src/sim/level/schema';
import { NAV } from '../../../src/sim/tuning';
import {
  buildNav,
  cellAt,
  descend,
  invalidateFlow,
  UNREACHABLE,
  updateFlow,
} from '../../../src/sim/world/nav';

/** A flat open grid of floor, with no props, for exact flow costs. */
function openLevel(w: number, h: number, walls: [number, number][] = []): Level {
  const tiles = new Uint8Array(w * h).fill(Tile.FLOOR);
  for (const [c, r] of walls) tiles[r * w + c] = Tile.WALL;
  return { w, h, tiles, props: [] } as unknown as Level;
}

describe('hex geometry', () => {
  test('cell centres: (0,0) at (0.5369, 0.465) and (0,1) at (1.0739, 1.395)', () => {
    const a = hexToWorld(0, 0);
    const b = hexToWorld(0, 1);
    expect(a.x).toBeCloseTo(0.5369, 4);
    expect(a.z).toBeCloseTo(0.465, 4);
    expect(b.x).toBeCloseTo(1.0739, 4);
    expect(b.z).toBeCloseTo(1.395, 4);
  });

  // Scenario: Neighbours are one spacing apart
  test('the south-east neighbour of (0,0) is one in-row spacing (1.0739 m) away', () => {
    const a = hexToWorld(0, 0);
    const b = hexToWorld(0, 1);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(1.0739, 4);
  });

  // Scenario: Even row offsets
  // Scenario: Odd row offsets
  test('neighbour offsets are exact for even and odd rows', () => {
    expect(HEX_DIRS[0]).toEqual([
      [1, 0],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
    ]);
    expect(HEX_DIRS[1]).toEqual([
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, -1],
    ]);
  });

  // Scenario: Point inside the first cell
  test('a point at (0.6, 0.5) is in cell (0,0)', () => {
    expect(worldToHex(0.6, 0.5)).toEqual({ col: 0, row: 0 });
  });

  // Scenario: Step distance
  test('hex distance: (0,0) to (3,2) is 4 steps, and a cell to itself is 0', () => {
    expect(hexDistance(0, 0, 3, 2)).toBe(4);
    expect(hexDistance(3, 2, 3, 2)).toBe(0);
  });

  // Scenario: Hub size
  test('world bounds: a 136 by 136 sector is 146.58 m by 126.79 m, the 40 by 30 hub 43.49 m by 28.21 m', () => {
    const sector = hexWorldBounds(136, 136);
    expect(sector.worldW).toBeCloseTo(146.58, 2);
    expect(sector.worldH).toBeCloseTo(126.79, 2);
    const hub = hexWorldBounds(40, 30);
    expect(hub.worldW).toBeCloseTo(43.49, 2);
    expect(hub.worldH).toBeCloseTo(28.21, 2);
  });

  test('a circle of radius 0.4 with its centre inside the hex is pushed out to x 0.937', () => {
    const pos = { x: 0.5, z: 0 };
    expect(pushCircleOutOfHex(pos, 0, 0, 0.4)).toBe(true);
    expect(pos.x).toBeCloseTo(HEX_APOTHEM + 0.4, 2);
  });

  test('a circle of radius 0.4 touching only a face (0.463 m away) is not moved', () => {
    const pos = { x: 1.0, z: 0 };
    expect(pushCircleOutOfHex(pos, 0, 0, 0.4)).toBe(false);
    expect(pos.x).toBe(1.0);
    expect(1.0 - HEX_APOTHEM).toBeCloseTo(0.463, 3);
  });

  test('a circle farther than circumradius plus radius (1.02 m) is rejected at once', () => {
    expect(HEX_R + 0.4).toBeCloseTo(1.02, 2);
    expect(pushCircleOutOfHex({ x: 1.03, z: 0 }, 0, 0, 0.4)).toBe(false);
  });
});

describe('flow field costs and limits', () => {
  // Scenario: Cost grows by two per step
  test('on open floor the cost grows by 2 per step: 0, 2 for neighbours, 6 three steps away', () => {
    const level = openLevel(20, 20);
    const nav = buildNav(level);
    const goal = 10 * 20 + 10;
    updateFlow(nav, hexToWorld(10, 10).x, hexToWorld(10, 10).z);
    expect(nav.dist[goal]).toBe(0);
    const around = HEX_DIRS[10 % 2] as readonly (readonly [number, number])[];
    expect(around.map(([dx, dz]) => nav.dist[(10 + dz) * 20 + 10 + dx])).toEqual([2, 2, 2, 2, 2, 2]);
    expect(nav.dist[13 * 20 + 10]).toBe(6);
  });

  // Scenario: Range limit
  test('the field stops at cost 120: 60 steps reachable, 61 unreachable', () => {
    const level = openLevel(140, 140);
    const nav = buildNav(level);
    updateFlow(nav, hexToWorld(70, 70).x, hexToWorld(70, 70).z);
    expect(NAV.maxCost).toBe(120);
    expect(nav.dist[70 * 140 + 130]).toBe(120);
    expect(nav.dist[70 * 140 + 131]).toBe(UNREACHABLE);
  });

  // Scenario: Walls are not entered
  test('a wall in the way is not entered: the detour costs more than the straight line', () => {
    const walls: [number, number][] = [];
    for (let r = 0; r < 11; r++) walls.push([6, r]);
    const level = openLevel(12, 12, walls);
    const nav = buildNav(level);
    updateFlow(nav, hexToWorld(2, 5).x, hexToWorld(2, 5).z);
    const cost = nav.dist[5 * 12 + 9] ?? 0;
    const straight = 2 * hexDistance(2, 5, 9, 5);
    expect(cost).toBeGreaterThan(straight);
    // The shortest walkable path, found by hand over the six neighbours.
    const steps = new Map([[5 * 12 + 2, 0]]);
    for (const [c, n] of steps)
      for (const [dx, dz] of HEX_DIRS[Math.floor(c / 12) % 2] as readonly (readonly [number, number])[]) {
        const col = (c % 12) + dx;
        const row = Math.floor(c / 12) + dz;
        const to = row * 12 + col;
        if (col < 0 || row < 0 || col >= 12 || row >= 12 || !nav.walk[to] || steps.has(to)) continue;
        steps.set(to, n + 1);
      }
    expect(cost).toBe(2 * (steps.get(5 * 12 + 9) ?? Number.NaN));
    expect(nav.dist[5 * 12 + 6]).toBe(UNREACHABLE);
  });

  // Scenario: Standing still costs nothing
  test('standing still in one cell fills the field once', () => {
    const nav = buildNav(openLevel(20, 20));
    const p = hexToWorld(8, 8);
    updateFlow(nav, p.x, p.z);
    nav.dist[0] = 7;
    for (let i = 0; i < 29; i++) updateFlow(nav, p.x + 0.1, p.z - 0.1);
    expect(nav.dist[0]).toBe(7);
  });

  test('breaking the only blocking prop reopens the gap after an invalidate', () => {
    const level = openLevel(12, 3);
    const crate = {
      kind: 'crate',
      x: hexToWorld(6, 1).x,
      z: hexToWorld(6, 1).z,
      rot: 0,
      solid: true,
      breakable: true,
    };
    const blocked = { ...level, props: [crate] } as unknown as Level;
    const nav = buildNav(blocked);
    const gap = 1 * 12 + 6;
    updateFlow(nav, hexToWorld(9, 1).x, hexToWorld(9, 1).z);
    expect(nav.dist[gap]).toBe(UNREACHABLE);
    nav.walk[gap] = 1;
    invalidateFlow(nav);
    updateFlow(nav, hexToWorld(9, 1).x, hexToWorld(9, 1).z);
    expect(nav.dist[gap]).not.toBe(UNREACHABLE);
  });

  // Scenario: Step toward the goal
  test('descending: five steps out, the neighbour picked costs 8 and the direction has length 1', () => {
    const nav = buildNav(openLevel(20, 20));
    const goal = hexToWorld(10, 10);
    updateFlow(nav, goal.x, goal.z);
    const from = hexToWorld(15, 10);
    expect(nav.dist[10 * 20 + 15]).toBe(10);
    const out = { x: 0, z: 0 };
    expect(descend(nav, nav.dist, from.x, from.z, out)).toBe(true);
    expect(Math.hypot(out.x, out.z)).toBeCloseTo(1, 9);
    // One in-row spacing along the direction lands on the chosen neighbour's centre.
    const next = worldToHex(from.x + out.x * HEX_W, from.z + out.z * HEX_W);
    expect(nav.dist[next.row * 20 + next.col]).toBe(8);
    const centre = hexToWorld(next.col, next.row);
    const length = Math.hypot(centre.x - from.x, centre.z - from.z);
    expect(out.x).toBeCloseTo((centre.x - from.x) / length, 9);
    expect(out.z).toBeCloseTo((centre.z - from.z) / length, 9);
  });

  // Scenario: At the goal
  test('descending from the goal cell, or outside the grid, reports failure', () => {
    const nav = buildNav(openLevel(20, 20));
    const goal = hexToWorld(10, 10);
    updateFlow(nav, goal.x, goal.z);
    const out = { x: 0, z: 0 };
    expect(descend(nav, nav.dist, goal.x, goal.z, out)).toBe(false);
    expect(descend(nav, nav.dist, -1, 5, out)).toBe(false);
    expect(cellAt(nav, -1, 5)).toBe(-1);
  });
});
