import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { freezeStaticSubtree } from '../../../src/engine/freezeStatic';

describe('freezeStaticSubtree', () => {
  test('freezes static groups and meshes and finalizes world matrices', () => {
    const root = new THREE.Group();
    root.position.set(10, 2, -5);

    const childGroup = new THREE.Group();
    childGroup.position.set(1, 3, 4);
    root.add(childGroup);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    mesh.position.set(-2, 0.5, 1);
    childGroup.add(mesh);

    const frozen = freezeStaticSubtree(root);

    expect(frozen).toBe(3);
    expect(root.matrixAutoUpdate).toBe(false);
    expect(root.matrixWorldAutoUpdate).toBe(false);
    expect(childGroup.matrixAutoUpdate).toBe(false);
    expect(childGroup.matrixWorldAutoUpdate).toBe(false);
    expect(mesh.matrixAutoUpdate).toBe(false);
    expect(mesh.matrixWorldAutoUpdate).toBe(false);

    const worldPos = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
    expect(worldPos.x).toBeCloseTo(9, 6);
    expect(worldPos.y).toBeCloseTo(5.5, 6);
    expect(worldPos.z).toBeCloseTo(0, 6);

    mesh.geometry.dispose();
    mesh.material.dispose();
  });

  test('skips dynamicMatrix nodes, Light, Camera, and SkinnedMesh while freezing static siblings', () => {
    const root = new THREE.Group();

    const staticMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    staticMesh.position.set(2, 0, 3);
    root.add(staticMesh);

    const dynamicGroup = new THREE.Group();
    dynamicGroup.userData.dynamicMatrix = true;
    dynamicGroup.position.set(1, 2, 3);
    root.add(dynamicGroup);

    const light = new THREE.PointLight(0xffffff, 1, 10);
    light.position.set(0, 4, 0);
    root.add(light);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1);
    root.add(dirLight);

    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    root.add(camera);

    const skinned = new THREE.SkinnedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    root.add(skinned);

    const frozen = freezeStaticSubtree(root);

    // Only root and staticMesh should be frozen (2 nodes).
    expect(frozen).toBe(2);

    expect(root.matrixAutoUpdate).toBe(false);
    expect(root.matrixWorldAutoUpdate).toBe(false);
    expect(staticMesh.matrixAutoUpdate).toBe(false);
    expect(staticMesh.matrixWorldAutoUpdate).toBe(false);

    for (const dynamicNode of [dynamicGroup, light, dirLight, camera, skinned]) {
      expect(dynamicNode.matrixAutoUpdate).toBe(true);
      expect(dynamicNode.matrixWorldAutoUpdate).toBe(true);
    }

    // World matrix for dynamic nodes was still computed during the initial pass.
    const lightWorldPos = new THREE.Vector3().setFromMatrixPosition(light.matrixWorld);
    expect(lightWorldPos.y).toBeCloseTo(4, 6);

    staticMesh.geometry.dispose();
    staticMesh.material.dispose();
    skinned.geometry.dispose();
    skinned.material.dispose();
  });

  test('freezes static InstancedMesh container without preventing instance updates', () => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial();
    const inst = new THREE.InstancedMesh(geo, mat, 2);

    const frozen = freezeStaticSubtree(inst);
    expect(frozen).toBe(1);
    expect(inst.matrixAutoUpdate).toBe(false);
    expect(inst.matrixWorldAutoUpdate).toBe(false);

    const m = new THREE.Matrix4().makeTranslation(5, 0, -3);
    inst.setMatrixAt(0, m);
    const out = new THREE.Matrix4();
    inst.getMatrixAt(0, out);
    expect(new THREE.Vector3().setFromMatrixPosition(out)).toEqual(new THREE.Vector3(5, 0, -3));

    geo.dispose();
    mat.dispose();
    inst.dispose();
  });
});
