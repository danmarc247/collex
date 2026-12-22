import { expect, test } from 'vitest';
import { fightSeconds } from './zoneBossFight';

test.each(['corroded_noir', 'subdeck_media', 'cyanotype_vault'])(
  '%s rifle boss pacing',
  (id) => {
    for (const skills of [true, false]) {
      const times = [1, 2, 3].map((seed) => fightSeconds(id, 'rifle', seed, skills)).sort((a, b) => a - b);
      expect.soft(times[1]).toBeGreaterThanOrEqual(60);
      expect.soft(times[1]).toBeLessThanOrEqual(180);
    }
  },
  60000,
);
