/** The first zone boss is met with the starter combination on the keys. */
import { expect, test } from 'vitest';
import { fightSeconds } from '../zoneBossFight';

// Scenario: First zone boss and the starter combination
test.each(['halberd', 'rifle'] as const)(
  '%s with every skill needs 60 to 180 s, median of 3',
  (weapon) => {
    const [, median] = [1, 2, 3]
      .map((seed) => fightSeconds('corroded_noir', weapon, seed, true))
      .sort((a, b) => a - b);
    expect(median).toBeGreaterThanOrEqual(60);
    expect(median).toBeLessThanOrEqual(180);
  },
  60000,
);
