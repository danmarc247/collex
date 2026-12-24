/** The drafting vellum of Schematic Vellum and Outpost IV (change drafting-vellum-surface). */
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import { meanOf } from '../../../scripts/lib/surface-forge.mjs';
import { SURFACES } from '../../../src/engine/assets/manifest';
import { FLOOR_SETS, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import { placeFiles } from '../../../src/game/view/level/placeFiles';
import { TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';
import { wallSurfaceFor } from '../../../src/game/view/level/walls/wallSurface';

const ID = 'forge_drafting_vellum';
const PLACES = ['hub_bleach', 'schematic_vellum'] as const;
const { color, normal, orm } = SURFACES[ID];
const onDisk = (path: string) => resolve(import.meta.dirname, '../../../public', path);
const pixels = async (path: string) => sharp(onDisk(path)).removeAlpha().raw().toBuffer();

/**
 * How much larger the mean step across the outer edges is than the steps right beside them, in levels of 255.
 * The usual ratio of the two says little here: the sheet is so even that one level more already doubles it.
 */
async function edgeStep(path: string): Promise<number> {
  const px = await pixels(path);
  const at = (x: number, y: number, c: number) =>
    px[(((y + 1024) % 1024) * 1024 + ((x + 1024) % 1024)) * 3 + c] ?? 0;
  const step = (i: number, down: boolean) => {
    let sum = 0;
    for (let j = 0; j < 1024; j++)
      for (let c = 0; c < 3; c++)
        sum += Math.abs(down ? at(j, i, c) - at(j, i - 1, c) : at(i, j, c) - at(i - 1, j, c));
    return sum / 1024 / 3;
  };
  const beside = [-3, -2, -1, 1, 2, 3];
  const extra = (down: boolean) =>
    step(0, down) - beside.reduce((sum, i) => sum + step(i, down), 0) / beside.length;
  return Math.max(extra(false), extra(true));
}

describe('drafting vellum', () => {
  test('One set for floor and walls: only Schematic Vellum and Outpost IV use it', async () => {
    const floors = TILESET_IDS.filter((id) => TILESET_FLOOR[id].set === ID);
    const walls = TILESET_IDS.filter((id) => wallSurfaceFor(TILESETS[id]) === ID);
    expect([...floors].sort()).toEqual(PLACES);
    expect([...walls].sort()).toEqual(PLACES);
    for (const id of PLACES)
      expect(await placeFiles(id, 'low')).toEqual(expect.arrayContaining([color, normal, orm]));
  });

  test('Seamless and small: three pictures of 1024 px, no seam, smaller than the scan before', async () => {
    let bytes = 0;
    for (const file of [color, normal, orm]) {
      const { width, height } = await sharp(onDisk(file)).metadata();
      expect([width, height], file).toEqual([1024, 1024]);
      expect(await edgeStep(file), file).toBeLessThan(2);
      bytes += statSync(onDisk(file)).size;
    }
    expect(bytes).toBe(SURFACES[ID].bytes);
    expect(bytes).toBeLessThan(575_502);
  });

  test('Arcs are no warnings: coloured ink is rare and never as wide as 3 cm', async () => {
    const px = await pixels(color);
    const inked = new Uint8Array(1024 * 1024);
    for (let i = 0; i < inked.length; i++) {
      const c = [px[i * 3] ?? 0, px[i * 3 + 1] ?? 0, px[i * 3 + 2] ?? 0];
      inked[i] = Math.max(...c) - Math.min(...c) > 40 ? 1 : 0;
    }
    const share = inked.reduce((a, b) => a + b, 0) / inked.length;
    expect(share).toBeGreaterThan(0.0005);
    expect(share).toBeLessThan(0.01);
    const at = (x: number, y: number) => inked[((y + 1024) % 1024) * 1024 + ((x + 1024) % 1024)];
    let blocks = 0;
    for (let y = 0; y < 1024; y++)
      for (let x = 0; x < 1024; x++) {
        let all = 1;
        for (let k = 0; k < 25 && all; k++) all = at(x + (k % 5), y + Math.floor(k / 5)) ?? 0;
        blocks += all;
      }
    expect(blocks).toBe(0);
  });

  test('The sheet stays white: ink is thin, the rest lies close to the mean that is stored', async () => {
    const mean = await meanOf(onDisk(color));
    FLOOR_SETS[ID].mean.forEach((c, i) => {
      expect(c / (mean[i] ?? 0)).toBeCloseTo(1, 2);
    });
    const { data } = await sharp(onDisk(color)).greyscale().raw().toBuffer({ resolveWithObject: true });
    const linear = Array.from(data, (v) => (v / 255) ** 2.2).sort((a, b) => a - b);
    const mid = linear.reduce((a, b) => a + b, 0) / linear.length;
    const near = linear.filter((v) => Math.abs(v / mid - 1) < 0.1).length / linear.length;
    expect(near).toBeGreaterThan(0.9);
    expect((linear[Math.floor(linear.length / 100)] ?? 1) / mid).toBeLessThan(0.8);
  });
});
