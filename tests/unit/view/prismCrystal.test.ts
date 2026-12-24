/** The crystal of Polarized Prism (change polarized-prism-crystal). */
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp, { type Sharp } from 'sharp';
import { texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import {
  evictInactiveSectorAssets,
  getAssetMemoryStats,
  loadSurface,
  type SurfaceMaps,
} from '../../../src/engine/assets/loader';
import { SURFACES } from '../../../src/engine/assets/manifest';
import type { Vec2Node } from '../../../src/engine/fx/tsl';
import { createFloorMaterial } from '../../../src/game/view/level/floor/floorMaterial';
import { floorMeanColor, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import type { PaintLayer } from '../../../src/game/view/level/paint/paintLayer';
import { placeFiles } from '../../../src/game/view/level/placeFiles';
import { TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';
import { FLOOR } from '../../../src/game/view/level/tuning';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { createWallMaterial } from '../../../src/game/view/level/walls/wallMaterial';
import { wallSurfaceFor } from '../../../src/game/view/level/walls/wallSurface';
import { Surface } from '../../../src/sim/level/schema';

const ID = 'forge_prism_crystal';
const onDisk = (path: string) => resolve(import.meta.dirname, '../../../public', path);
const files = () => {
  const { color, normal, orm, emissive } = SURFACES[ID];
  if (!emissive) throw new Error('the set has no chevron mask');
  return { color, normal, orm, emissive };
};
/**
 * The step across each outer edge against the lines 16 and 32 pixels beside it, the larger of both directions.
 * The neighbours show the same part of the pattern, so a set that repeats stays near 1 to 2 even where
 * the edge is busy; one that does not repeat measured above 5.
 */
async function seam(picture: Sharp): Promise<number> {
  const { data, info } = await picture.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width;
  const step = (line: number, along: number, across: number) => {
    let sum = 0;
    const before = (line + n - 1) % n;
    for (let k = 0; k < n; k++)
      for (let c = 0; c < 3; c++)
        sum += Math.abs(
          (data[(k * along + line * across) * 3 + c] ?? 0) -
            (data[(k * along + before * across) * 3 + c] ?? 0),
        );
    return sum;
  };
  return Math.max(
    ...[
      [n, 1],
      [1, n],
    ].map(([along = 1, across = 1]) => {
      const beside = [16, 32, n - 16, n - 32].map((line) => step(line, along, across));
      return step(0, along, across) / (beside.reduce((a, b) => a + b, 0) / beside.length);
    }),
  );
}
const pixel = () => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
const maps = (): SurfaceMaps & { emissive: THREE.Texture } => ({
  color: pixel(),
  normal: pixel(),
  orm: pixel(),
  emissive: pixel(),
  tile: SURFACES[ID].tile,
});
/** Every value (texture, uniform) that a node reads. */
function valuesIn(node: unknown): Set<unknown> {
  const found = new Set<unknown>();
  (node as THREE.Node).traverse((n) => {
    found.add((n as unknown as { value?: unknown }).value);
  });
  return found;
}

describe('crystal of Polarized Prism', () => {
  test('One set for floor and walls: only Polarized Prism uses it', async () => {
    const users = TILESET_IDS.filter(
      (id) => TILESET_FLOOR[id].set === ID || wallSurfaceFor(TILESETS[id]) === ID,
    );
    expect(users).toEqual(['polarized_prism']);
    expect(TILESET_FLOOR.polarized_prism.set).toBe(ID);
    expect(wallSurfaceFor(TILESETS.polarized_prism)).toBe(ID);
    expect(await placeFiles('polarized_prism', 'low')).toEqual(
      expect.arrayContaining(Object.values(files())),
    );
  });

  test('Seamless and small: four pictures of 1024 px, no seam, smaller than the scans before', async () => {
    let bytes = 0;
    for (const file of Object.values(files())) {
      const { width, height } = await sharp(onDisk(file)).metadata();
      expect([width, height], file).toEqual([1024, 1024]);
      bytes += statSync(onDisk(file)).size;
    }
    expect(bytes).toBe(SURFACES[ID].bytes);
    expect(bytes).toBeLessThan(706_214);
    const { color, normal, orm, emissive } = files();
    for (const file of [color, normal, orm]) {
      expect(await seam(sharp(onDisk(file))), file).toBeLessThan(3);
      const part = sharp(onDisk(file)).extract({ left: 0, top: 0, width: 960, height: 960 });
      expect(await seam(part), `${file}, cut so that it does not repeat`).toBeGreaterThan(5);
    }
    // The mask ends inside the picture, so a face shows one whole chevron.
    const { data, info } = await sharp(onDisk(emissive))
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    let rim = 0;
    for (let i = 0; i < info.width; i++)
      for (const at of [
        i,
        (info.height - 1) * info.width + i,
        i * info.width,
        i * info.width + info.width - 1,
      ])
        rim = Math.max(rim, data[at] ?? 0);
    expect(rim).toBeLessThanOrEqual(2);
  });

  test('The mask is loaded and released with the set', async () => {
    const loaded: THREE.Texture[] = [];
    vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => {
      const tex = new THREE.Texture({ width: 1024, height: 1024 } as unknown as HTMLImageElement);
      vi.spyOn(tex, 'dispose');
      loaded.push(tex);
      return tex as THREE.Texture<HTMLImageElement>;
    });
    const plain = await loadSurface('asphalt', 'sector-2');
    expect(plain.emissive).toBeUndefined();
    const three = getAssetMemoryStats().bytesByScope['sector-2'] ?? 0;
    const set = await loadSurface(ID, 'sector-3');
    expect(set.emissive).toBeDefined();
    expect(getAssetMemoryStats().bytesByScope['sector-3']).toBeCloseTo((three / 3) * 4, -2);
    evictInactiveSectorAssets('core');
    expect(loaded).toHaveLength(7);
    for (const tex of loaded) expect(tex.dispose).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });

  test('Chevrons only on walls, and they stand still', () => {
    const look = FLOOR[Surface.CONCRETE];
    if (!look) throw new Error('concrete look missing');
    const set = maps();
    const uniforms = createLevelUniforms();
    const floor = createFloorMaterial({
      maps: set,
      look,
      paint: { sample: (world: Vec2Node) => texture(pixel(), world) } as unknown as PaintLayer,
      uniforms,
      detail: true,
      flooded: false,
      tileset: TILESETS.polarized_prism,
      surface: { look: TILESET_FLOOR.polarized_prism, mean: floorMeanColor(ID) },
    });
    for (const node of [floor.colorNode, floor.emissiveNode, floor.normalNode, floor.roughnessNode])
      expect(valuesIn(node).has(set.emissive)).toBe(false);

    const wall = createWallMaterial(set, true, TILESETS.polarized_prism);
    expect(valuesIn(wall.emissiveNode).has(set.emissive)).toBe(true);
    let clocks = 0;
    (wall.emissiveNode as unknown as THREE.Node).traverse((n) => {
      if ((n as unknown as { isUniformNode?: boolean; updateType?: string }).updateType === 'render')
        clocks++;
    });
    expect(clocks).toBe(0);
    floor.dispose();
    wall.dispose();
  });
});
