import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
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
import { TILESETS } from '../../../src/game/view/level/tilesets';
import { BLOOM_GALLERY_COLOR_GRADING as grade } from '../../../src/sim/zones/opticZones';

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
