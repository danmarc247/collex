/** Which scan each place uses, and the rules every floor keeps (change tileset-dark-floors). */
import { texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { SURFACES } from '../../../src/engine/assets/manifest';
import type { Vec2Node } from '../../../src/engine/fx/tsl';
import { SECTOR_MANIFESTS } from '../../../src/engine/sectors/manifests';
import { applyAtmosphere } from '../../../src/game/view/level/atmosphere/sky';
import { createFloorMaterial } from '../../../src/game/view/level/floor/floorMaterial';
import { FLOOR_SETS, floorMeanColor, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import { KeyLight } from '../../../src/game/view/level/lights/keyLight';
import type { PaintLayer } from '../../../src/game/view/level/paint/paintLayer';
import { TILESET_IDS, TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { FLOOR } from '../../../src/game/view/level/tuning';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { Surface } from '../../../src/sim/level/schema';

const pixel = () => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

describe('floor scans per place', () => {
  test('Complete mapping: all 21 places have a registered scan and the three Zones of a Sector differ', () => {
    expect(TILESET_IDS).toHaveLength(21);
    for (const id of TILESET_IDS) {
      const { set } = TILESET_FLOOR[id];
      expect(SURFACES[set], id).toBeDefined();
      expect(FLOOR_SETS[set].tile, id).toBeGreaterThan(0);
      for (const c of FLOOR_SETS[set].mean) expect(c, id).toBeGreaterThan(0);
    }
    for (const sector of Object.values(SECTOR_MANIFESTS)) {
      const sets = sector.zoneTilesets.map((id) => TILESET_FLOOR[id as TilesetId].set);
      expect(new Set(sets).size, sets.join()).toBe(3);
    }
  });

  test.each(TILESET_IDS)('Solid opaque floor: %s', (id) => {
    const look = FLOOR[Surface.CONCRETE];
    if (!look) throw new Error('concrete look missing');
    const paint = { sample: (world: Vec2Node) => texture(pixel(), world) } as unknown as PaintLayer;
    const surface = TILESET_FLOOR[id];
    const normal = pixel();
    const mat = createFloorMaterial({
      maps: { color: pixel(), normal, orm: pixel(), tile: 3 },
      look,
      paint,
      uniforms: createLevelUniforms(),
      detail: true,
      flooded: false,
      surfaceKind: Surface.CONCRETE,
      tileset: TILESETS[id],
      surface: { look: surface, mean: floorMeanColor(surface.set) },
    });
    expect(mat.transparent).toBe(false);
    expect(mat.opacity).toBe(1);
    // No vertex movement, and the relief comes from the scanned normal map.
    expect(mat.positionNode).toBeNull();
    let scanned = false;
    (mat.normalNode as unknown as THREE.Node).traverse((n) => {
      if ((n as unknown as { value?: unknown }).value === normal) scanned = true;
    });
    expect(scanned).toBe(true);
    mat.dispose();
  });

  test('Dark against high-key: Corroded Noir has a black void without fog and less fill than White Void', () => {
    const read = (id: TilesetId) => {
      const scene = new THREE.Scene();
      applyAtmosphere(scene, null, TILESETS[id]);
      const light = new KeyLight(new THREE.Object3D(), 512, TILESETS[id]);
      const fill = light.fill.intensity;
      light.dispose();
      return {
        background: (scene.background as THREE.Color).getHex(),
        fog: scene.fog,
        environment: scene.environmentIntensity,
        fill,
      };
    };
    const dark = read('corroded_noir');
    const white = read('white_void');
    expect(dark.background).toBe(0x000000);
    expect(dark.fog).toBeNull();
    expect(white.background).toBe(TILESETS.white_void.bgColor);
    expect(dark.environment).toBeLessThan(white.environment / 2);
    expect(dark.fill).toBeLessThan(white.fill);
  });
});
