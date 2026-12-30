import type * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { creatorName, memoryByCreator } from '../../../src/engine/gpuMemory';

type Info = THREE.WebGPURenderer['info'];
type Resource = Info['resources'] extends Set<infer R> ? R : never;
const pass = (scene: string, target: string | null) =>
  [
    {
      scene: { name: scene },
      renderTarget: target === null ? null : { textures: [{ name: target }], depthTexture: null },
    },
  ] as unknown as Resource['creator'];
const item = (type: string, size: number, creator: Resource['creator']): Resource => ({
  type,
  size,
  creator,
  name: '',
});

test('memory is summed by the pass or scene that made it, largest first', () => {
  const rows = memoryByCreator([
    item('textures', 100, pass('world', 'output')),
    item('attributes', 20, pass('world', 'output')),
    item('textures', 500, pass('world', 'Shadow / Map')),
    item('uniformBuffers', 5, null),
    item('programs', 9000, pass('world', 'output')),
  ]);
  expect(rows).toEqual([
    { creator: 'Shadow pass', count: 1, textureBytes: 500, bufferBytes: 0 },
    { creator: 'world pass', count: 3, textureBytes: 100, bufferBytes: 20 },
    { creator: 'outside of passes', count: 1, textureBytes: 0, bufferBytes: 5 },
  ]);
});

test('the innermost call names the creator', () => {
  const nested = [
    ...(pass('world', 'output') ?? []),
    ...(pass('world', 'Shadow / Map') ?? []),
  ] as NonNullable<Resource['creator']>;
  expect(creatorName(nested)).toBe('Shadow pass');
  const depthOnly = [
    { scene: { name: 'world' }, renderTarget: { textures: [], depthTexture: { name: 'Shadow / Depth' } } },
  ] as unknown as Resource['creator'];
  expect(creatorName(depthOnly)).toBe('Shadow pass');
  expect(creatorName(pass('quad', null))).toBe('quad to screen');
  expect(creatorName([{ computeNode: { name: 'sparks' } }] as unknown as Resource['creator'])).toBe(
    'compute sparks',
  );
});
