import { expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { hexDistance, worldToHex } from '../../../src/sim/hex';
import { rectCenter } from '../../../src/sim/level/builder';
import { validateLevel } from '../../../src/sim/level/index';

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
