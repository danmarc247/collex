import { expect, test } from 'vitest';
import { hexToWorld } from '../../../src/sim/core';
import { Tile } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { loadLevel } from '../../../src/sim/systems/flowState';
import {
  createPaintGrid,
  expirePaint,
  paintCell,
  paintGrid,
  splatBlob,
} from '../../../src/sim/systems/paint';
import { Paint } from '../../../src/sim/world/events';
import { Clock, PaintGrid, Velocity } from '../../../src/sim/world/traits';
import { actions, makeSim, must, placePlayer, player, refSim } from './helpers';

// Scenario: Long stay
test('permanent paint retains every cell for ten minutes without a decay event or timestamp grid', () => {
  const sim = refSim();
  const grid = paintGrid(sim);
  expect(grid).not.toHaveProperty('born');
  expect(splatBlob(sim, 12, 12, 2, Paint.CRIMSON)).toBeGreaterThan(0);
  const before = grid.cells.slice(),
    a = actions();
  for (let tick = 1; tick <= 36000; tick++) {
    step(sim, a);
    if (sim.events.some((e) => e.type === 'paintExpire')) throw Error(`unexpected expiry on step ${tick}`);
  }
  expect(paintGrid(sim).cells).toEqual(before);
  expect(paintGrid(sim)).not.toHaveProperty('born');
}, 30000);

function sector() {
  const sim = makeSim({ scene: 'reference', paintDecaySteps: 3600 });
  sim.level = { ...sim.level, w: 148, h: 148, tiles: Array(148 * 148).fill(Tile.FLOOR) };
  sim.world.set(PaintGrid, createPaintGrid(148, 148, 3600));
  return sim;
}
test('fast records the last write and respects the 40th slice at tick 4240', () => {
  const sim = sector(),
    grid = paintGrid(sim);
  expect(grid.born).toBeInstanceOf(Uint32Array);
  expect(grid.born?.length).toBe(148 * 148);
  const at = (index: number, tick: number) => {
    sim.world.set(Clock, { tick });
    const p = hexToWorld(index % 148, Math.floor(index / 148));
    expect(paintCell(sim, p.x, p.z, Paint.FOAM)).toBe(true);
  };
  at(1000, 600);
  at(1060, 600);
  at(1060, 3000);
  expect(grid.born?.[1000]).toBe(600);
  expect(grid.born?.[1060]).toBe(3000);
  sim.events.length = 0;
  for (let t = 600; t < 4240; t++) expirePaint(sim, t);
  expect(grid.cells[1000]).toBe(Paint.FOAM);
  expect(sim.events).toEqual([]);
  expirePaint(sim, 4240);
  expect(grid.cells[1000]).toBe(0);
  expect(sim.events).toEqual([{ type: 'paintExpire', col: 112, row: 6, paint: Paint.FOAM }]);
  for (let t = 4241; t < 6600; t++) expirePaint(sim, t);
  expect(grid.cells[1060]).toBe(Paint.FOAM);
  expirePaint(sim, 6640);
  expect(grid.cells[1060]).toBe(0);
});
test('a nine-cell splat dissolves over one second and reduces the snapshot count', () => {
  const sim = makeSim({ scene: 'reference', paintDecaySteps: 3600 });
  sim.world.set(Clock, { tick: 600 });
  expect(splatBlob(sim, 12, 12, 1.6149, Paint.CRIMSON)).toBe(9);
  const before = summarize(sim).paintCells;
  for (let t = 601; t < 4200; t++) expirePaint(sim, t);
  expect(summarize(sim).paintCells).toBe(before);
  for (let t = 4200; t <= 4259; t++) expirePaint(sim, t);
  expect(summarize(sim).paintCells).toBe(before - 9);
  expect(sim.events.filter((e) => e.type === 'paintExpire')).toHaveLength(9);
});
test('void survives 100000 fast steps', () => {
  const sim = makeSim({ scene: 'reference', paintDecaySteps: 3600 });
  expect(paintCell(sim, 12, 12, Paint.VOID)).toBe(true);
  for (let i = 1; i <= 100000; i++) expirePaint(sim, i);
  expect(paintGrid(sim).cells).toContain(Paint.VOID);
  expect(sim.events.some((e) => e.type === 'paintExpire')).toBe(false);
});
test('each slice clears up to 128 in ascending index order, then retries one second later', () => {
  const sim = sector();
  for (let i = 0; i < 300; i++) paintGrid(sim).cells[i * 60] = Paint.CYAN;
  const indices: number[] = [];
  for (const [tick, count] of [
    [3600, 128],
    [3601, 0],
    [3660, 128],
    [3720, 44],
    [3780, 0],
  ] as const) {
    sim.events.length = 0;
    expirePaint(sim, tick);
    expect(sim.events).toHaveLength(count);
    for (const e of sim.events) if (e.type === 'paintExpire') indices.push(e.row * 148 + e.col);
  }
  expect(indices).toEqual(Array.from({ length: 300 }, (_, i) => i * 60));
});
test('a settings change applies only on level entry and allocates no timestamps again when disabled', () => {
  const sim = refSim();
  expect(sim.paintDecaySteps).toBe(0);
  sim.nextPaintDecaySteps = 3600;
  expect(sim.paintDecaySteps).toBe(0);
  paintCell(sim, 12, 12, Paint.CRIMSON);
  sim.world.set(Clock, { tick: 100000 });
  for (let i = 0; i < 60; i++) step(sim, actions());
  expect(summarize(sim).paintCells).toBe(1);
  loadLevel(sim, 'reference', 0);
  expect(sim.paintDecaySteps).toBe(3600);
  expect(paintGrid(sim).born).toBeInstanceOf(Uint32Array);
  sim.nextPaintDecaySteps = 0;
  loadLevel(sim, 'reference', 0);
  expect(paintGrid(sim)).not.toHaveProperty('born');
});
test('the first step after expiry uses dry movement instead of ochre slowdown', () => {
  const a = makeSim({ scene: 'reference', paintDecaySteps: 3600 }),
    b = refSim(),
    slow = refSim();
  const p = hexToWorld(12, 12);
  for (const s of [a, b, slow]) {
    placePlayer(s, p.x, p.z);
    if (s !== b) paintCell(s, p.x, p.z, Paint.OCHRE);
    s.world.set(Clock, { tick: 3599 + ((12 * s.level.w + 12) % 60) });
    for (let i = 0; i < 15; i++) {
      placePlayer(s, p.x, p.z);
      step(s, actions({ moveX: 1 }));
    }
  }
  const speed = (s: typeof a) => must(player(s).get(Velocity)).x;
  expect(summarize(a).paintCells).toBe(0);
  expect(speed(a)).toBeCloseTo(speed(b));
  expect(speed(slow) / speed(b)).toBeCloseTo(0.6, 1);
});
test('slow expiry yields the same events and cells on every step through a full lifetime', () => {
  const sims = [0, 1].map(() => makeSim({ scene: 'reference', paintDecaySteps: 18000 }));
  const [a, b] = sims as [ReturnType<typeof refSim>, ReturnType<typeof refSim>];
  const ca = paintGrid(a).cells,
    cb = paintGrid(b).cells;
  const input = actions();
  let expired = 0;
  for (let i = 1; i <= 18065; i++) {
    for (const s of sims) {
      if (i === 1 || i === 4) splatBlob(s, 12 + i, 12, 2, Paint.CRIMSON);
      step(s, input);
    }
    if (JSON.stringify(a.events) !== JSON.stringify(b.events) || !ca.every((v, i) => v === cb[i]))
      throw Error(`mismatch on step ${i}`);
    expired += a.events.filter((e) => e.type === 'paintExpire').length;
    if (i < 18000 && expired) throw Error('expired early');
  }
  expect(expired).toBeGreaterThan(0);
  expect(summarize(a).paintCells).toBe(0);
}, 30000);
test('148-square decay checks no more than 366 cells a tick within the step budget', () => {
  const sim = sector();
  const costs = [];
  paintGrid(sim).cells.fill(Paint.CRIMSON);
  for (let i = 0; i < 3600; i++) {
    const before = performance.now();
    const checked = expirePaint(sim, i);
    costs.push(performance.now() - before);
    expect(checked).toBe(i % 60 < 4 ? 366 : 365);
  }
  costs.sort((a, b) => a - b);
  expect(costs[3420]).toBeLessThan(0.04);
});
