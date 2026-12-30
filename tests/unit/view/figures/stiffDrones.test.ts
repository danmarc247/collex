import { type Mesh, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { swayOf } from '../../../../src/game/view/actors/secondary/weights';

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const shapeOf = (mesh: Mesh, name: string) => {
  const from = mesh.listPrimitives()[0]?.getAttribute(name);
  return from && new THREE.BufferAttribute(Float32Array.from(from.getArray() ?? []), from.getElementSize());
};

// Long rails and ring plates look like loose strips to the game, which would bend them in a fast attack.
test.each(
  ['noir_drone', 'sodium_arc_drone', 'prism_caster', 'synaptic_weaver', 'astrolabe_arbiter'].flatMap((id) => [
    `parts/${id}`,
    `crowd/${id}`,
  ]),
)('%s keeps its body stiff while it turns and dives', async (file) => {
  await MeshoptDecoder.ready;
  const doc = await io.read(`public/assets/enemies/${file}.glb`);
  const body = doc
    .getRoot()
    .listMeshes()
    .filter((m) => m.getName().split('.')[0] === 'body');
  expect(body.length).toBe(2);
  for (const mesh of body) {
    const shape = new THREE.BufferGeometry();
    for (const [name, key] of [
      ['POSITION', 'position'],
      ['_SWAY', '_sway'],
    ] as const) {
      const values = shapeOf(mesh, name);
      if (values) shape.setAttribute(key, values);
    }
    expect(swayOf({ bone: 'body', local: new THREE.Matrix4(), swings: false }, shape, false)).toBeNull();
  }
});
