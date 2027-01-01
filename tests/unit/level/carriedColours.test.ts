import { Color } from 'three/webgpu';
import { expect, test } from 'vitest';
import { carriedInk, carriedMetal, setEnemySeam } from '../../../src/game/view/actors/arsenal/seam';
import { chromaOf, lightnessOf } from '../../../src/game/view/level/harmony/colour';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { TILESET_IDS } from '../../../src/game/view/level/tilesets';

// Scenario: Object beside an enemy
test.each(TILESET_IDS)('enemy hardware uses only the metal and ink of %s', (id) => {
  setEnemySeam(id);
  const { base, second, ink, metal } = ZONE_PALETTES[id];
  expect(carriedInk.value.getHex()).toBe(ink);
  expect(carriedMetal.value.getHex()).toBe(metal);
  const paints = [base, second, ink, metal].map((hex) => new Color(hex));
  const strength = Math.max(...paints.map(chromaOf)) + 0.01;
  const light = Math.max(...paints.map(lightnessOf)) + 0.01;
  // Sample the whole shader ramp, including values between texels and the untextured fallback.
  const c = new Color();
  for (let i = 0; i <= 255; i++) {
    c.lerpColors(carriedInk.value, carriedMetal.value, i / 255);
    expect(chromaOf(c)).toBeLessThan(strength);
    expect(lightnessOf(c)).toBeLessThan(light);
  }
});
