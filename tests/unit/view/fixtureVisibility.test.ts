import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createFixtures } from '../../../src/game/view/level/lights/fixturesView';
import type { LevelLight } from '../../../src/sim/level';

test('fixture visibility keeps the right tint and flicker without uploading stable positions', () => {
  const light = (x: number, color: number): LevelLight => ({
    kind: 'tube',
    x,
    y: 1,
    z: 0,
    color,
    intensity: 1,
    radius: 4,
    flicker: 'steady',
    rot: 0,
  });
  const material = new THREE.MeshBasicNodeMaterial();
  const view = createFixtures({ lights: [light(100, 0xff0000), light(0, 0x0000ff)] }, material, material);
  const mesh = view.meshes[0] as THREE.InstancedMesh;
  const camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 20);
  const look = (x: number) => {
    camera.position.set(x, 1, 6);
    camera.updateMatrixWorld();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    view.setLevels(new Float32Array([0.25, 0.75]), frustum);
  };
  try {
    look(0);
    expect(mesh.count).toBe(1);
    expect(mesh.geometry.getAttribute('aTint').getZ(0)).toBe(1);
    expect(mesh.geometry.getAttribute('aLevel').getX(0)).toBe(0.75);
    const version = mesh.instanceMatrix.version;
    look(1);
    expect(mesh.instanceMatrix.version).toBe(version);
    look(50);
    expect(mesh.count).toBe(0);
    // An empty kind costs no draw call.
    expect(mesh.visible).toBe(false);
    look(100);
    expect(mesh.count).toBe(1);
    expect(mesh.visible).toBe(true);
    expect(mesh.instanceMatrix.getX(0)).toBe(1);
    expect(mesh.instanceMatrix.array[12]).toBe(100);
    expect(mesh.geometry.getAttribute('aTint').getX(0)).toBe(1);
    expect(mesh.geometry.getAttribute('aLevel').getX(0)).toBe(0.25);
  } finally {
    view.dispose();
    material.dispose();
  }
});
