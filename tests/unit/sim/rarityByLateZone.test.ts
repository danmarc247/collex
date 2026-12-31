import { describe, expect, test } from 'vitest';
import { createRarityCount, TOLERANCE } from '../fixtures/rarityRun';

/** `rarityByZone.test.ts` for Sectors 4 and 5, from the level a player has there; its own file to run in parallel. */
const TARGET: readonly [zone: string, percent: number][] = [
  ['white_void', 53],
  ['schematic_vellum', 58],
  ['frost_monolith', 59],
  ['splintered_web', 66],
  ['astrolabe_abyss', 65],
  ['synaptic_cortex', 68],
];
const zones = TARGET.map(([zone]) => zone);
const count = createRarityCount();

describe('rarity from zone to zone in Sectors 4 and 5', () => {
  test.each([7, 11, 23, 31, 42, 57, 61, 72, 83, 94, 105, 116, 127, 138, 149, 160, 171, 182, 193, 204])(
    'one character of level 19 clears six zones, seed %i',
    { timeout: 60_000 },
    (seed) => {
      count.run(zones, seed, 19);
    },
  );

  test.each(TARGET)('%s: about %i percent above Common', (zone, percent) => {
    expect(count.items(zone)).toBeGreaterThan(100);
    expect(Math.abs(count.share(zone) - percent), String(count.share(zone))).toBeLessThanOrEqual(TOLERANCE);
  });

  // Two or three points lie between these zones, less than chance moves one of them.
  test('Sector 5 has a higher share than Sector 4', () => {
    expect(count.share(...zones.slice(3))).toBeGreaterThan(count.share(...zones.slice(0, 3)));
  });
});
