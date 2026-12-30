/** The main palette is the palettes of all Zones together, and the models of all Zones wear it. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { MAIN_PALETTE, ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { keyTint } from '../../../src/game/view/level/lights/keyTints';
import { SECTORS, TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';
import { KEY_LIGHT, PAINT } from '../../../src/game/view/level/tuning';
import { Paint } from '../../../src/shared/worldVocab';

describe('main palette', () => {
  test('holds the colours of every Zone and no other', () => {
    const all = Object.values(ZONE_PALETTES).flatMap(({ pale: _, ...colours }) => Object.values(colours));
    expect(new Set(MAIN_PALETTE)).toEqual(new Set(all));
  });

  test('spilled oil and sodium come from it', () => {
    for (const id of [Paint.OCHRE, Paint.AMBER]) expect(MAIN_PALETTE).toContain(PAINT.colors[id]);
  });
});

// Scenario: No brown floor
test.each(
  TILESET_IDS.filter(
    (id) =>
      !TILESETS[id].whiteMode &&
      // Bloom Gallery has a colour table of its own, the ruby light of the prism is meant to stain.
      !['bloom_gallery', 'polarized_prism', 'hub_foundry'].includes(id) &&
      !SECTORS.some((s) => s.sector === 2 && s.zones.includes(id)),
  ),
)('No brown floor: the light of %s leaves grey grey', (id) => {
  const { color, mix } = keyTint(TILESETS[id]);
  const { r, g, b } = new THREE.Color(KEY_LIGHT.color).lerp(new THREE.Color(color), mix);
  // Yellow and brown need red and green above blue.
  expect(Math.min(r, g) / b).toBeLessThan(1.35);
});
