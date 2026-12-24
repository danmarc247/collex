import { expect, test, vi } from 'vitest';
import { hexDistance, worldToHex } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { rectCenter } from '../../../src/sim/level/builder';
import { buildLevel, validateLevel } from '../../../src/sim/level/index';
import * as labyrinth from '../../../src/sim/level/labyrinth';

test('Room with space for cover keeps the centre free and the exit connected', () => {
  const sim = createSim({ scene: 'tenement', seed: 3, skipPrologue: true });
  try {
    const room = sim.level.rooms.find((r) => r.id === 33);
    if (!room) throw Error('Missing chamber');
    const c = rectCenter(room);
    const cover = sim.level.props
      .filter((p) => p.solid)
      .map((p) => {
        const h = worldToHex(p.x, p.z);
        return { kind: p.kind, d: hexDistance(h.col, h.row, c.x, c.y) };
      })
      .filter((p) => p.d <= 5);
    expect(cover.length, JSON.stringify({ room, cover })).toBeGreaterThanOrEqual(2);
    expect(cover.every((p) => p.d > 1)).toBe(true);
    expect(validateLevel(sim.level).errors).toEqual([]);
  } finally {
    destroySim(sim);
  }
});

test('cover preserves the original light, prop and enemy rolls and leaves drop scatter clear', () => {
  const level = buildLevel('stacks', 7, 1);
  const skip = vi.spyOn(labyrinth, 'addCaveCover').mockImplementation(() => {});
  try {
    const base = buildLevel('stacks', 7, 1);
    expect(level.spawns).toEqual(base.spawns);
    expect(level.lights).toEqual(base.lights);
    expect(level.props.slice(0, base.props.length)).toEqual(base.props);
    const cover = level.props.slice(base.props.length);
    expect(cover.length).toBeGreaterThan(0);
    const spawns = level.spawns.map((p) => worldToHex(p.x, p.z));
    for (const prop of cover) {
      const { col, row } = worldToHex(prop.x, prop.z);
      expect(spawns.some((s) => hexDistance(s.col, s.row, col, row) <= 2)).toBe(false);
    }
  } finally {
    skip.mockRestore();
  }
});
