import { existsSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, test } from 'vitest';
import {
  DEVICES,
  type DeviceSheet,
  deviceFile,
  tintOf,
} from '../../../../src/game/view/level/devices/deviceModels';
import { must } from '../../../../src/sim/systems/internal';
import { readBakedFinish } from '../../fixtures/propFiles';

/**
 * Shelter post, map projector, arches, Zone portals, plinths and console (change asset-renewal). They take the space
 * of the parts they replaced: half width, height and half depth in metres. Collision and light are placed by these.
 */
const SPACE: Record<string, readonly [number, number, number]> = {
  post: [0.277, 2.092, 0.277],
  projector: [1.056, 0.64, 1.056],
  archPillar: [0.335, 4.4, 0.325],
  archBeam: [3.4, 0.512, 0.375],
  portalPillar: [0.232, 3.4, 0.275],
  portalHead: [1.601, 0.405, 0.319],
  plinth: [1.351, 0.55, 1.351],
  pedestal: [0.776, 0.45, 0.776],
  // Its screen, which the game draws, reaches higher than the old base.
  console: [0.596, 1.45, 0.45],
};
const SHEETS = Object.keys(DEVICES) as DeviceSheet[];
const pathOf = (sheet: DeviceSheet) => `public/assets/devices/${sheet}.glb`;

describe.each(SHEETS)('devices of the %s', (sheet) => {
  const boxes = new Map<string, { low: number[]; high: number[]; triangles: number }>();
  let materials = 0;
  let largest = 0;
  beforeAll(async () => {
    await MeshoptDecoder.ready;
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
    const root = (await io.read(pathOf(sheet))).getRoot();
    materials = root.listMaterials().length;
    largest = Math.max(...root.listTextures().map((t) => Math.max(...must(t.getSize()))));
    for (const node of root.listNodes()) {
      const mesh = node.getMesh();
      if (!mesh) continue;
      const m: number[] = node.getWorldMatrix();
      const low = [Infinity, Infinity, Infinity];
      const high = [-Infinity, -Infinity, -Infinity];
      let triangles = 0;
      for (const p of mesh.listPrimitives()) {
        triangles += must(p.getIndices()).getCount() / 3;
        const at = must(p.getAttribute('POSITION'));
        for (let i = 0; i < at.getCount(); i++) {
          const v: number[] = at.getElement(i, []);
          for (const k of [0, 1, 2]) {
            const w = [0, 1, 2].reduce((sum, a) => sum + must(m[k + 4 * a]) * must(v[a]), must(m[k + 12]));
            low[k] = Math.min(must(low[k]), w);
            high[k] = Math.max(must(high[k]), w);
          }
        }
      }
      boxes.set(node.getName(), { low, high, triangles });
    }
  });

  test('has every device, one material and the intended shared atlas resolution', () => {
    expect([...boxes.keys()].sort()).toEqual([...DEVICES[sheet]].sort());
    expect(materials).toBe(1);
    expect(largest).toBe(sheet === 'gallery' ? 2048 : 1536);
  });

  test.each(DEVICES[sheet])(
    '%s stands on the ground in the old space, with 3,000 triangles at most',
    (name) => {
      const { low, high, triangles } = must(boxes.get(name));
      const [x, y, z] = must(SPACE[name]);
      expect(triangles).toBeLessThanOrEqual(3000);
      expect(must(low[1])).toBeCloseTo(0, 1);
      expect(Math.abs(must(high[1]) - y)).toBeLessThan(0.08);
      expect(Math.max(-must(low[0]), must(high[0]))).toBeLessThan(x + 0.05);
      expect(Math.max(-must(low[2]), must(high[2]))).toBeLessThan(z + 0.09);
    },
  );

  test('shows polished and matt surfaces', async () => {
    const baked = must(await readBakedFinish(`devices/${sheet}.glb`));
    const rough = Array.from(baked.getAttribute('finish').array).filter((v) => v >= 0);
    const share = (ok: (v: number) => boolean) => rough.filter(ok).length / rough.length;
    expect(share((v) => v <= 0.3)).toBeGreaterThan(0.02);
    expect(share((v) => v >= 0.6)).toBeGreaterThan(0.02);
  });
});

test('every place that shows devices asks for their file, and the outposts keep the colours of the file', () => {
  for (const place of ['hub_foundry', 'sodium_lightbox', 'hub_gallery', 'polarized_prism'] as const) {
    const file = must(deviceFile(place));
    expect(existsSync(`public/${file}`)).toBe(true);
    expect(statSync(`public/${file}`).size).toBeLessThan(file.includes('gallery') ? 1.4e6 : 1e6);
  }
  expect(deviceFile('projection_sanctuary')).toBeNull();
  expect(tintOf('foundry', 'hub_foundry').toArray()).toEqual([1, 1, 1]);
});
