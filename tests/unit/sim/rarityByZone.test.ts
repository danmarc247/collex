import { describe, expect, test } from 'vitest';
import { createRarityCount, TOLERANCE } from '../fixtures/rarityRun';

/**
 * Items above Common, in percent of all items of one full clear without the boss. The limits are
 * decided: a slow start, and never a lower share than in the zone before. Change
 * `dynamicRarityScaling.ts` only so that they still hold. Sectors 4 and 5: `rarityByLateZone.test.ts`.
 */
const TARGET: readonly [zone: string, percent: number][] = [
  ['corroded_noir', 0],
  ['subdeck_media', 4],
  ['cyanotype_vault', 9],
  ['sodium_lightbox', 15],
  ['ferrofluid_forge', 21],
  ['amber_dew', 28],
  ['bloom_gallery', 36],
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
    // The character reaches level 3 on the last kills of the first zone, so a stray Uncommon may drop there.
    expect(Math.abs(count.share(zone) - percent), String(count.share(zone))).toBeLessThanOrEqual(
      percent === 0 ? 1 : TOLERANCE,
    );
  });

  test('the share never falls from one zone to the next', () => {
    const shares = zones.map((zone) => count.share(zone));
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
  });
});
