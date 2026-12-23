/** How long the last fight lasts against the scripted fighter (Collex-vbd2). */
import { describe, expect, test } from 'vitest';
import type { WeaponClass } from '../../../src/sim/items/types';
import { type FinaleTimes, finaleTimes } from './finaleFight';

/** The length of one fight varies by a factor of two, so the middle of five fights was mostly chance. */
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
const median = (values: number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1] as number;

/**
 * Level 29, tier 3 gear with the skills it grants.
 */
describe('the last fight', () => {
  test.each<WeaponClass>(['halberd', 'baton', 'shotgun', 'rifle'])(
    '%s: the twelve last 30 to 60 s, the Pale Sovereign 120 to 180 s, each phase 30 s or more',
    (weapon) => {
      const runs: FinaleTimes[] = SEEDS.map((seed) =>
        finaleTimes(seed, { weapon, tier: 3, skills: true, level: 29 }),
      );
      const operatives = median(runs.map((r) => r.operatives));
      expect(operatives).toBeGreaterThanOrEqual(30);
      expect(operatives).toBeLessThanOrEqual(60);
      const boss = median(runs.map((r) => r.phases[0] + r.phases[1] + r.phases[2]));
      expect(boss).toBeGreaterThanOrEqual(120);
      expect(boss).toBeLessThanOrEqual(180);
      for (const phase of [0, 1, 2] as const) {
        expect(median(runs.map((r) => r.phases[phase])), `phase ${phase + 1}`).toBeGreaterThanOrEqual(30);
      }
    },
    240_000,
  );
});
