import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { keyShadowReach } from '../../../src/game/view/level/lights/keyLight';
import { createProps } from '../../../src/game/view/level/props/propsView';
import type { Level } from '../../../src/sim/level/schema';

const crates = (at: readonly (readonly [number, number])[]) =>
  createProps(
    { props: at.map(([x, z]) => ({ kind: 'crate', x, z, rot: 0 })) } as unknown as Level,
    new THREE.MeshStandardNodeMaterial(),
  );

/** A camera over the focus that looks towards -z, so everything at +z is behind it. */
const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 120);
camera.position.set(0, 3, 0);
camera.lookAt(0, 2, -20);

const places = (mesh: THREE.InstancedMesh) =>
  Array.from({ length: mesh.count }, (_, i) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(i, m);
    return [m.elements[12], m.elements[14]];
  });

test('Shadow casters behind the camera stay', () => {
  const props = crates([
    [0, 15],
    [0, 80],
  ]);
  props.cull(camera, 0, 0, keyShadowReach());
  expect(places(props.meshes[0] as THREE.InstancedMesh)).toEqual([[0, 15]]);
  props.dispose();
});

test('Broken props vanish: the broken one is never drawn again, the total stays', () => {
  const props = crates(Array.from({ length: 20 }, (_, i) => [i - 10, -8] as const));
  const mesh = props.meshes[0] as THREE.InstancedMesh;
  expect(props.breakByTag('crate#12')).toBe(true);
  // Away and back again, so the buffer is written anew.
  props.cull(camera, 0, 500, 1);
  props.cull(camera, 0, 0, keyShadowReach());
  expect(places(mesh)).toHaveLength(19);
  expect(places(mesh)).not.toContainEqual([2, -8]);
  expect(props.count).toBe(20);
  props.dispose();
});

test('Unchanged view writes nothing', () => {
  const props = crates([
    [0, -8],
    [0, 80],
  ]);
  const mesh = props.meshes[0] as THREE.InstancedMesh;
  const before = mesh.instanceMatrix.version;
  props.cull(camera, 0, 0, keyShadowReach());
  const first = mesh.instanceMatrix.version;
  expect(first).toBeGreaterThan(before);
  props.cull(camera, 0, 0, keyShadowReach());
  expect(mesh.instanceMatrix.version).toBe(first);
  props.dispose();
});
