/** The resin of Amber Dew (change amber-dew-resin). */
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { meanOf, seamOf } from '../../../scripts/lib/surface-forge.mjs';
import { SURFACES } from '../../../src/engine/assets/manifest';
import type { Vec2Node } from '../../../src/engine/fx/tsl';
import { createFloorMaterial } from '../../../src/game/view/level/floor/floorMaterial';
import { FLOOR_SETS, floorMeanColor, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import { neededSets } from '../../../src/game/view/level/index';
import type { PaintLayer } from '../../../src/game/view/level/paint/paintLayer';
import { TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';
import { FLOOR } from '../../../src/game/view/level/tuning';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { wallSurfaceFor } from '../../../src/game/view/level/walls/wallSurface';
import { Surface } from '../../../src/sim/level/schema';

const ID = 'forge_amber_resin';
const { color, normal, orm } = SURFACES[ID];
const onDisk = (path: string) => resolve(import.meta.dirname, '../../../public', path);
const pixels = (path: string) => sharp(onDisk(path)).removeAlpha().raw().toBuffer();
/** Gold is the only bright red in the map. */
const isGold = (px: Buffer, i: number) => (px[i * 3] ?? 0) > 110;

const pixel = () => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

describe('resin of Amber Dew', () => {
  test('One set for floor and walls: only Amber Dew uses it, and it loads no other scan for them', () => {
    const users = TILESET_IDS.filter(
      (id) => TILESET_FLOOR[id].set === ID || wallSurfaceFor(TILESETS[id]) === ID,
    );
    expect(users).toEqual(['amber_dew']);
    expect(TILESET_FLOOR.amber_dew.set).toBe(ID);
    expect(wallSurfaceFor(TILESETS.amber_dew)).toBe(ID);
    const sets = neededSets(TILESETS.amber_dew);
    expect(sets).toContain(ID);
    expect(sets).not.toContain('ph_metal_plate');
    expect(sets).toHaveLength(neededSets(TILESETS.ferrofluid_forge).length - 1);
  });

  test('Seamless and small: three pictures of 1024 px, no seam, smaller than the scan before', async () => {
    let bytes = 0;
    for (const file of [color, normal, orm]) {
      const { width, height } = await sharp(onDisk(file)).metadata();
      expect([width, height], file).toEqual([1024, 1024]);
      expect(await seamOf(onDisk(file)), file).toBeLessThan(2);
      bytes += statSync(onDisk(file)).size;
    }
    expect(bytes).toBe(SURFACES[ID].bytes);
    expect(bytes).toBeLessThan(400_594);
    // The measure can fail: a part of the picture does not repeat.
    const part = await sharp(onDisk(color))
      .extract({ left: 64, top: 64, width: 704, height: 704 })
      .toBuffer();
    expect(await seamOf(part)).toBeGreaterThan(2);
  });

  test('Gold is an accent: 3 to 15 % of the map, on ground far darker than the mean', async () => {
    const px = await pixels(color);
    const n = px.length / 3;
    const linear = (v: number) => (v / 255) ** 2.2;
    const red = new Float32Array(n);
    let gold = 0;
    for (let i = 0; i < n; i++) {
      red[i] = linear(px[i * 3] ?? 0);
      if (isGold(px, i)) gold++;
    }
    expect(gold / n).toBeGreaterThan(0.03);
    expect(gold / n).toBeLessThan(0.15);
    const mean = red.reduce((a, b) => a + b, 0) / n;
    expect((red.sort()[n >> 1] ?? 1) / mean).toBeLessThan(1 / 3);
    const measured = await meanOf(onDisk(color));
    FLOOR_SETS[ID].mean.forEach((c, i) => {
      expect(c / (measured[i] ?? 0)).toBeCloseTo(1, 1);
    });
  });

  test('Drops shine, resin does not: gold is smoother by at least 0.2', async () => {
    const [c, o] = await Promise.all([pixels(color), pixels(orm)]);
    const sum = { gold: 0, resin: 0 };
    const count = { gold: 0, resin: 0 };
    for (let i = 0; i < c.length / 3; i++) {
      const kind = isGold(c, i) ? 'gold' : 'resin';
      sum[kind] += (o[i * 3 + 1] ?? 0) / 255;
      count[kind]++;
    }
    expect(sum.resin / count.resin - sum.gold / count.gold).toBeGreaterThan(0.2);
  });

  test('The floor stands still: no part of the dry material reads the time', () => {
    const look = FLOOR[Surface.CONCRETE];
    if (!look) throw new Error('concrete look missing');
    const reads = (id: 'amber_dew' | 'sodium_lightbox') => {
      const uniforms = createLevelUniforms();
      const mat = createFloorMaterial({
        maps: { color: pixel(), normal: pixel(), orm: pixel(), tile: 4 },
        look,
        paint: { sample: (world: Vec2Node) => texture(pixel(), world) } as unknown as PaintLayer,
        uniforms,
        detail: true,
        flooded: false,
        surfaceKind: Surface.CONCRETE,
        tileset: TILESETS[id],
        surface: { look: TILESET_FLOOR[id], mean: floorMeanColor(TILESET_FLOOR[id].set) },
      });
      let found = false;
      for (const node of [mat.colorNode, mat.roughnessNode, mat.normalNode, mat.emissiveNode])
        (node as unknown as THREE.Node).traverse((n) => {
          if ((n as unknown) === uniforms.time) found = true;
        });
      mat.dispose();
      return found;
    };
    expect(reads('amber_dew')).toBe(false);
    // The check can fail: the seams of Sodium Lightbox do pulse.
    expect(reads('sodium_lightbox')).toBe(true);
  });
});
