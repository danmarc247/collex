import { expect, test } from 'vitest';
import { buildLevel } from '../../../src/sim/level';

test.each(['tenement', 'foundry'] as const)(
  'Density in range: %s across 50 seeds',
  (theme) => {
    for (let seed = 1; seed <= 50; seed++) {
      const level = buildLevel(theme, seed, 1);
      expect(level.w).toBe(theme === 'tenement' ? 170 : 180);
      expect(level.h).toBe(level.w);
      expect(level.spawns.length, `seed ${seed}`).toBeGreaterThanOrEqual(150);
      expect(level.spawns.length, `seed ${seed}`).toBeLessThanOrEqual(200);
    }
  },
  60_000,
);
