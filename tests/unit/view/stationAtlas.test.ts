/** The stations of an outpost share one material, so the files must hold the same pictures. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { HUB_STATION_ASSETS } from '../../../src/game/view/level/stations/stationModels';

interface Gltf {
  images: { bufferView: number }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
  materials: unknown[];
}

function pictures(path: string): string[] {
  const file = readFileSync(path);
  const size = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + size).toString()) as Gltf;
  expect(gltf.materials, path).toHaveLength(1);
  return gltf.images.map(({ bufferView }) => {
    const view = gltf.bufferViews[bufferView];
    const start = 28 + size + (view?.byteOffset ?? 0);
    return createHash('md5')
      .update(file.subarray(start, start + (view?.byteLength ?? 0)))
      .digest('hex');
  });
}

test('One drawing for all stations: their files hold one material with the same pictures', () => {
  const files = new Set(
    Object.values(HUB_STATION_ASSETS).map((s) => `public/assets/props/${s.stationGlb}.glb`),
  );
  expect(files.size).toBe(4);
  const found = new Set([...files].map((f) => pictures(f).join()));
  expect(found.size).toBe(1);
});
