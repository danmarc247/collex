/** Material is black, grey or cold slate outside Sector II (surface-harmony: Objects keep to the colours of their Zone). */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { KIT_DETAILS } from '../../../src/engine/assets/kitDetails';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { wearTones } from '../../../src/game/view/level/harmony/zoneWear';
import { DETAIL } from '../../../src/game/view/level/kit/partKit';
import { castKit } from '../../../src/game/view/level/props/propBuilders';

const kit = JSON.parse(readFileSync('src/game/view/actors/foundry.kit', 'utf8')) as {
  models: Record<string, unknown[]>;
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
  test('street gear is steel, concrete and rubber: no detail of wood is left in any Zone', () => {
    const paints = new Set(
      ['cable_spool0', 'cable_spool1', 'plywood_flat0', 'plywood_flat1', 'scaffold0', 'scaffold1'].flatMap(
        (name) => (kit.models[name] as [number, string][]).map(([, finish]) => finish),
      ),
    );
    expect(paints.has('Formwork')).toBe(false);
    for (const name of ['cable_spool0', 'plywood_flat0']) {
      const kinds = new Set(castKit(name, 0).getAttribute('aMat').array);
      expect([...kinds].filter((k) => !(Object.values(DETAIL) as number[]).includes(k))).toEqual([]);
    }
    expect(Object.keys(KIT_DETAILS)).not.toContain('plywood');
  });
});
