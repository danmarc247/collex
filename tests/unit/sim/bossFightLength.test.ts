/** How long a zone boss lasts against a scripted player with gear of the zone's level (Collex-zo1j). */
import { describe, expect, test } from 'vitest';
import { fightSeconds } from './zoneBossFight';

describe('zone boss fight length', () => {
  test.each(['corroded_noir', 'subdeck_media', 'cyanotype_vault'])(
    'the boss of %s lasts 60 to 180 s against the starter weapon class',
    (zoneId) => {
      const seconds = fightSeconds(zoneId, 'halberd', 7);
      expect(seconds).toBeGreaterThanOrEqual(60);
      expect(seconds).toBeLessThanOrEqual(180);
    },
    60_000,
  );
});
