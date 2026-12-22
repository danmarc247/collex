import { expect, test } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { createSim } from '../../../src/sim/create';
import { worldToHex } from '../../../src/sim/hex';
import { levelRoute } from '../../../src/sim/level/route';
import { Tile } from '../../../src/sim/level/schema';
import type { Sim } from '../../../src/sim/sim';
import { step } from '../../../src/sim/step';
import { getWorldFloorHazardsState } from '../../../src/sim/systems/trapsAndDestructibles';

const onFloor = (sim: Sim, x: number, z: number) => {
  const { col, row } = worldToHex(x, z);
  return sim.level.tiles[row * sim.level.w + col] === Tile.FLOOR;
};

/** Points along a line, 0.25 m apart, both ends included. */
function along(ax: number, az: number, bx: number, bz: number): { x: number; z: number }[] {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: ax + ((bx - ax) * i) / n,
    z: az + ((bz - az) * i) / n,
  }));
}

const LEVELS = [
  ['foundry', 1],
  ['foundry', 7],
  ['foundry', 42],
  ['stacks', 7],
  ['stacks', 42],
] as const;

test.each(LEVELS)(
  '%s, seed %i: steam jets and tripwires lie on open floor in the whole level',
  (scene, seed) => {
    const sim = createSim({ seed, scene });
    step(sim, noActions());
    const state = getWorldFloorHazardsState(sim);
    expect(state).not.toBeNull();
    if (!state) return;
    expect(state.pressureVents.length).toBeGreaterThan(0);
    expect(state.arcPylons.length).toBeGreaterThan(0);
    const lines = [
      ...state.pressureVents.map((v) => along(v.x, v.z, v.x + v.dirX * v.range, v.z + v.dirZ * v.range)),
      ...state.arcPylons.map((p) => along(p.ax, p.az, p.bx, p.bz)),
    ];
    for (const line of lines)
      for (const p of line) expect(onFloor(sim, p.x, p.z), `${p.x}, ${p.z}`).toBe(true);
  },
);

test.each(LEVELS)(
  '%s, seed %i: hazards are spread along the way from the start to the exit',
  (scene, seed) => {
    const sim = createSim({ seed, scene });
    step(sim, noActions());
    const state = getWorldFloorHazardsState(sim);
    if (!state) throw new Error('no hazards');
    const route = levelRoute(sim.level);
    expect(route.length).toBeGreaterThan(20);
    for (let i = 1; i < route.length; i++) {
      const [a, b] = [route[i - 1], route[i]] as [{ x: number; z: number }, { x: number; z: number }];
      expect(onFloor(sim, b.x, b.z)).toBe(true);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(1.1);
    }

    const spots = [
      ...state.pressureVents.map((v) => ({
        x: v.x + (v.dirX * v.range) / 2,
        z: v.z + (v.dirZ * v.range) / 2,
      })),
      ...state.arcPylons.map((p) => ({ x: (p.ax + p.bx) / 2, z: (p.az + p.bz) / 2 })),
    ].map((h) => {
      let near = Number.POSITIVE_INFINITY;
      let share = 0;
      route.forEach((r, i) => {
        const d = Math.hypot(r.x - h.x, r.z - h.z);
        if (d < near) {
          near = d;
          share = i / route.length;
        }
      });
      return { near, share };
    });
    expect(spots.length).toBe(14);
    const distances = spots.map((s) => s.near).sort((a, b) => a - b);
    expect(distances[7], 'median distance from the route in metres').toBeLessThan(8);
    for (let q = 0; q < 4; q++)
      expect(
        spots.some((s) => s.share >= q / 4 && s.share <= (q + 1) / 4),
        `quarter ${q + 1}`,
      ).toBe(true);
  },
);

test.each([...LEVELS, ['foundry', 4] as const])(
  '%s, seed %i: no hazard reaches the start, and no two hazards cross',
  (scene, seed) => {
    const sim = createSim({ seed, scene });
    step(sim, noActions());
    const state = getWorldFloorHazardsState(sim);
    if (!state) throw new Error('no hazards');
    const lines = [
      ...state.pressureVents.map((v) => along(v.x, v.z, v.x + v.dirX * v.range, v.z + v.dirZ * v.range)),
      ...state.arcPylons.map((p) => along(p.ax, p.az, p.bx, p.bz)),
    ];
    const gap = (a: { x: number; z: number }[], b: { x: number; z: number }[]) =>
      Math.min(...a.flatMap((p) => b.map((q) => Math.hypot(p.x - q.x, p.z - q.z))));
    lines.forEach((line, i) => {
      expect(gap(line, [sim.level.start]), `hazard ${i} to the start`).toBeGreaterThanOrEqual(6);
      for (let k = 0; k < i; k++)
        expect(gap(line, lines[k] ?? []), `hazards ${i} and ${k}`).toBeGreaterThanOrEqual(2.5);
    });
  },
);
