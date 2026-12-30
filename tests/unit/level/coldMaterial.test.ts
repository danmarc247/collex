/** Material is black, grey or cold slate outside Sector II (surface-harmony: Objects keep to the colours of their Zone). */
import { describe, expect, test } from 'vitest';
import { recolour } from '../../../src/game/view/level/harmony/finishes';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { wearTones } from '../../../src/game/view/level/harmony/zoneWear';
import { DETAIL } from '../../../src/game/view/level/kit/partKit';
import { castKit } from '../../../src/game/view/level/props/propBuilders';

const SECTOR_TWO = ['hub_foundry', 'sodium_lightbox', 'ferrofluid_forge', 'amber_dew'] as const;
const woodIn = (id: keyof typeof ZONE_PALETTES): number => {
  const drum = castKit('cable_spool0', 0, true);
  recolour(drum, ZONE_PALETTES[id]);
  return [...drum.getAttribute('aMat').array].filter((m) => m === DETAIL.PLYWOOD).length;
};

describe('cold material', () => {
  // Scenario: Wear has the colour of the Zone
  test('rubbed edges and old print take the metal of the Zone', () => {
    for (const palette of Object.values(ZONE_PALETTES)) {
      const { metal, rubbed, print } = wearTones(palette);
      for (const tone of [rubbed, print]) {
        expect(tone.r / tone.b).toBeCloseTo(metal.r / metal.b, 5);
        expect(tone.g / tone.b).toBeCloseTo(metal.g / metal.b, 5);
      }
    }
  });

  // Scenario: Wood stays in Sector II
  test('a cable drum shows wood grain in Sector II only', () => {
    for (const id of Object.keys(ZONE_PALETTES) as (keyof typeof ZONE_PALETTES)[]) {
      if ((SECTOR_TWO as readonly string[]).includes(id)) expect(woodIn(id), id).toBeGreaterThan(0);
      else expect(woodIn(id), id).toBe(0);
    }
  });
});
