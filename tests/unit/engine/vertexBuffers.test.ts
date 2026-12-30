/** WebGPU binds at most eight vertex buffers to a drawing. The drawings: tests/browser/vertexBuffers.browser.test.ts. */
import { globSync } from 'node:fs';
import type { NodeIO } from '@gltf-transform/core';
import { beforeAll, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';

const FILES = globSync('public/assets/{characters,enemies,bosses}/**/*.glb').sort();

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
});

test('there are people, enemies, bosses and the hero to check', () => {
  for (const part of [
    'characters/crew_',
    'characters/op_',
    'characters/far/',
    'characters/hero/',
    'enemies/',
    'bosses/',
  ])
    expect(FILES.filter((f) => f.includes(part)).length, part).toBeGreaterThan(0);
});

test('no figure file has more than eight attributes at a corner', async () => {
  const over: string[] = [];
  for (const file of FILES)
    for (const mesh of (await io.read(file)).getRoot().listMeshes())
      for (const prim of mesh.listPrimitives()) {
        const names = prim.listSemantics();
        if (names.length > 8) over.push(`${file}: ${names.join(', ')}`);
      }
  expect(over).toEqual([]);
}, 60_000);
