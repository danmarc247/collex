/** The wear sheet that all objects share, and the prints that the models ask for (change asset-renewal). */
import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { expect, test } from 'vitest';
import { channelsOf, PRINT, WEAR_FILE } from '../../../src/game/view/level/harmony/objectWear';

const PUBLIC = resolve(import.meta.dirname, '../../../public');
const PROPS = join(PUBLIC, 'assets/props');

// Scenario: Print on a face
test('a street object carries one to three prints, each inside its face', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const files = readdirSync(PROPS).filter((f) => f.endsWith('.glb') && !f.startsWith('grit_station_'));
  const bare: string[] = [];
  for (const file of files) {
    const doc = await io.read(join(PROPS, file));
    const uvs = doc.getRoot().listMeshes()[0]?.listPrimitives()[0]?.getAttribute('TEXCOORD_0');
    const faces = new Map<string, { low: number[]; high: number[] }>();
    for (let i = 0; i < (uvs?.getCount() ?? 0); i++) {
      const [u = 0, v = 0] = uvs?.getElement(i, []) ?? [];
      if (u < PRINT.from) continue;
      const cell = [Math.floor((u - PRINT.from) / PRINT.square), Math.floor(v / PRINT.square)] as const;
      expect(cell[0], file).toBeLessThan(PRINT.count);
      const at = [u - PRINT.from - (cell[0] + 0.5) * PRINT.square, v - (cell[1] + 0.5) * PRINT.square];
      const face = faces.get(cell.join()) ?? { low: [9, 9], high: [-9, -9] };
      face.low = face.low.map((low, k) => Math.min(low, at[k] ?? 0));
      face.high = face.high.map((high, k) => Math.max(high, at[k] ?? 0));
      faces.set(cell.join(), face);
    }
    expect(faces.size, file).toBeLessThanOrEqual(3);
    if (faces.size === 0) bare.push(file);
    for (const [cell, { low, high }] of faces) {
      const edge = PRINT.smallest * PRINT.growth ** Number(cell.split(',')[1]);
      for (const k of [0, 1])
        expect(Math.min(high[k] ?? 0, -(low[k] ?? 0)), `${file} ${cell}`).toBeGreaterThan(edge / 2 - 0.001);
    }
  }
  // Round and lattice shapes have no face large enough.
  expect(bare.length, bare.join(' ')).toBeLessThan(files.length / 2);
});

test('one small sheet holds all of it', () => {
  expect(statSync(join(PUBLIC, WEAR_FILE)).size).toBeLessThan(120_000);
  // Two by two pictures of one pixel each become the four channels of that pixel.
  const sheet = Uint8ClampedArray.from([10, 20, 30, 40].flatMap((v) => [v, v, v, 255]));
  expect([...channelsOf(sheet, 1)]).toEqual([10, 20, 30, 40]);
});
