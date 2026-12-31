import { describe, expect, test } from 'vitest';
import { createRarityCount, TOLERANCE } from '../fixtures/rarityRun';

/** Includes the per-elite floors in Sectors I and II. */
const TARGET: readonly [zone: string, percent: number][] = [
  ['corroded_noir', 83],
  ['subdeck_media', 82],
  ['cyanotype_vault', 83],
  ['sodium_lightbox', 88],
  ['ferrofluid_forge', 89],
  ['amber_dew', 88],
  ['bloom_gallery', 33],
  ['triptych_monolith', 42],
  ['polarized_prism', 49],
];
const zones = TARGET.map(([zone]) => zone);
const count = createRarityCount();

describe('rarity from zone to zone', () => {
  // Sample 20 full clears like the late zones. Smaller early packs yield fewer rolls per clear.
  test.each([1, 2, 3, 4, 5, 6, 7, 11, 23, 31, 42, 57, 61, 72, 83, 94, 105, 116, 127, 138])(
    'one character clears nine zones, seed %i',
    { timeout: 60_000 },
    (seed) => {
      count.run(zones, seed);
    },
  );

  test.each(TARGET)('%s: about %i percent above Common', (zone, percent) => {
    expect(count.items(zone)).toBeGreaterThan(100);
    expect(Math.abs(count.share(zone) - percent), String(count.share(zone))).toBeLessThanOrEqual(TOLERANCE);
  });

  test('natural rarity rises through Sector III', () => {
    const shares = zones.slice(6).map((zone) => count.share(zone));
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
  });
});
