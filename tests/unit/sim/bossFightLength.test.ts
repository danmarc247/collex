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

  // the longest and the shortest of the three classes the target is for; rifles are Collex-5jiv
  test.each(
    [
      'white_void',
      'schematic_vellum',
      'frost_monolith',
      'splintered_web',
      'astrolabe_abyss',
      'synaptic_cortex',
    ].flatMap((zoneId) => [[zoneId, 'halberd'] as const, [zoneId, 'shotgun'] as const]),
  )(
    'the boss of %s lasts 60 to 180 s against a %s',
    (zoneId, weaponClass) => {
      const seconds = fightSeconds(zoneId, weaponClass, 7);
      expect(seconds).toBeGreaterThanOrEqual(60);
      expect(seconds).toBeLessThanOrEqual(180);
    },
    60_000,
  );
});
