import { globSync } from 'node:fs';
import type { NodeIO } from '@gltf-transform/core';
import { beforeAll, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { CHARACTERS } from '../../../src/engine/assets/manifest';

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
});

test('all figures share one skeleton file that holds no body', async () => {
  expect(new Set(Object.values(CHARACTERS).map((c) => c.file))).toEqual(
    new Set(['assets/characters/rig_medium.glb']),
  );
  const root = (await io.read('public/assets/characters/rig_medium.glb')).getRoot();
  expect(root.listTextures()).toHaveLength(0);
  expect(root.listMaterials()).toHaveLength(0);
  expect(root.listSkins()[0]?.listJoints()).toHaveLength(41);
  const shapes = root.listMeshes().flatMap((m) => m.listPrimitives());
  expect(shapes).toHaveLength(1);
  // One triangle without area carries the skin.
  expect([...(shapes[0]?.getAttribute('POSITION')?.getArray() ?? [1])].every((v) => v === 0)).toBe(true);
});

test('no shipped model holds a part of the stock character packs', async () => {
  const parts = /^(Rogue|Knight|Mage|Barbarian|Skeleton)(_|$)/;
  const found: string[] = [];
  for (const file of globSync('public/assets/**/*.glb')) {
    const root = (await io.read(file)).getRoot();
    for (const mesh of root.listMeshes())
      if (parts.test(mesh.getName())) found.push(`${file}: ${mesh.getName()}`);
    for (const node of root.listNodes())
      if (node.getMesh() && parts.test(node.getName())) found.push(`${file}: ${node.getName()}`);
  }
  expect(found).toEqual([]);
});
