import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { QUALITY } from '../../../src/engine/quality';
import { KeyLight } from '../../../src/game/view/level/lights/keyLight';
import { KEY_LIGHT } from '../../../src/game/view/level/tuning';

test.each(Object.entries(QUALITY).map(([tier, q]) => [tier, q.shadowMapSize] as const))(
  '%s: the soft edge of a shadow is narrower than the leg of a figure',
  (_tier, size) => {
    const light = new KeyLight(new THREE.Object3D(), size);
    const { shadow } = light.sun;
    const pixel = (shadow.camera.right - shadow.camera.left) / shadow.mapSize.x;
    // The filter spreads its samples over a disc of `radius` pixels of the shadow map.
    const edge = shadow.radius * pixel;
    expect(edge).toBeCloseTo(KEY_LIGHT.edge);
    expect(edge * 2).toBeLessThanOrEqual(0.12);
    light.dispose();
  },
);

import { applyAtmosphere } from '../../../src/game/view/level/atmosphere/sky';
import { TILESET_IDS, TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { BLOOM_GALLERY_COLOR_GRADING as grade } from '../../../src/sim/systems/zones/opticZones';

test('Bloom Gallery uses its key, rim, ambient and fog palette and restores fog on exit', () => {
  const scene = new THREE.Scene();
  const light = new KeyLight(scene, 1024, TILESETS.bloom_gallery);
  const restore = applyAtmosphere(scene, null, TILESETS.bloom_gallery);
  expect(light.sun.color.getHexString()).toBe(grade.keyLightHex.slice(1));
  expect(light.fill.color.getHexString()).toBe(grade.rimLightHex.slice(1));
  expect(light.fill.groundColor.getHexString()).toBe(grade.ambientHex.slice(1));
  expect(scene.fog).toEqual(
    expect.objectContaining({ density: grade.fogDensity, color: new THREE.Color(grade.fogHex) }),
  );
  restore();
  expect(scene.fog).toBeNull();
  light.dispose();
});

describe('key light per tileset', () => {
  const lamp = new THREE.Color(KEY_LIGHT.color);
  const sun = (id: TilesetId) => {
    const light = new KeyLight(new THREE.Object3D(), 1024, TILESETS[id]);
    light.dispose();
    return light.sun;
  };

  /** Sector II keeps the sodium lamp; these two have a coloured light of their own. */
  const SECTOR_TWO: readonly TilesetId[] = [
    'hub_foundry',
    'sodium_lightbox',
    'ferrofluid_forge',
    'amber_dew',
  ];
  const COLOURED: readonly TilesetId[] = ['polarized_prism', 'bloom_gallery'];
  const dark = TILESET_IDS.filter((id) => !TILESETS[id].whiteMode);

  test.each(dark.filter((id) => !SECTOR_TWO.includes(id) && !COLOURED.includes(id)))(
    '%s is lit almost neutrally, so grey material stays grey',
    (id) => {
      const { color } = sun(id);
      expect(Math.abs(color.r - color.b)).toBeLessThan((lamp.r - lamp.b) / 3);
    },
  );

  test('Polarized Prism is lit ruby red', () => {
    const { color } = sun('polarized_prism');
    expect(color.r).toBeGreaterThanOrEqual(2 * color.g);
    expect(color.r).toBeGreaterThanOrEqual(2 * color.b);
  });

  test.each(SECTOR_TWO)('%s keeps the sodium lamp with a slight pull towards its accent', (id) => {
    const { color, intensity } = sun(id);
    expect(color).toEqual(lamp.clone().lerp(new THREE.Color(TILESETS[id].primaryAccent), 0.18));
    expect(intensity).toBe(3.55);
  });
});
