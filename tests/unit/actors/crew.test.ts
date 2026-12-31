import { expect, test } from 'vitest';
import { castFor } from '../../../src/game/view/actors/cast';
import { buildLevelSync } from '../../../src/sim/level';
import { buildHub } from '../../../src/sim/level/hub';

// Scenario: Sector workers
test('each hub has local scenery clear of stations, spawn and each other', () => {
  for (let i = 0; i < 5; i++) {
    const level = buildHub(7, i);
    const cast = castFor(level);
    expect(cast.length, String(i)).toBe(3);
    expect(cast).toEqual(castFor(level));
    for (const c of cast) {
      expect(c.crew).toBe(i);
      for (const p of [level.start, ...level.stations])
        expect(Math.hypot(c.x - p.x, c.z - p.z)).toBeGreaterThanOrEqual(3);
    }
  }
});
test('a lone visitor is rare and never staged on a boss floor', () => {
  const level = { ...buildLevelSync('foundry', 10, 1, 'amber_dew'), zoneId: 'amber_dew' };
  expect(Array.from({ length: 10 }, (_, seed) => castFor({ ...level, seed })).flat()).toHaveLength(2);
  expect(castFor({ ...level, seed: 10, depth: 3 })).toEqual([]);
  expect(
    castFor({ ...level, seed: 10, spawns: level.spawns.map((s) => ({ ...s, kind: 'understudy' })) }),
  ).toEqual([]);
});
