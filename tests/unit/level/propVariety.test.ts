/** Several models for one kind of prop: every prop is drawn once, near ones differ, and each can break. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createProps } from '../../../src/game/view/level/props/propsView';
import { MOST_SCALE, scaleOf, withVariety } from '../../../src/game/view/level/props/propVariety';
import type { Level } from '../../../src/sim/level';

const model = (size: number) => ({
  geometry: new THREE.BoxGeometry(size, size, size),
  material: new THREE.MeshBasicNodeMaterial(),
});
const level = {
  seed: 7,
  depth: 1,
  lights: [],
  props: Array.from({ length: 9 }, (_, i) => ({ kind: 'rubble', x: i * 2, z: 0, rot: 0, yaw: i * 0.7 })),
} as unknown as Level;

describe('several models for one kind', () => {
  test('neighbours get different models, turns and sizes, and nothing is drawn twice', () => {
    const models = [model(1), model(0.5), model(0.2)];
    const part = createProps(level, new THREE.MeshBasicNodeMaterial(), { rubble: models });
    const meshes = part.meshes.filter((m) => m.name === 'prop-rubble') as THREE.InstancedMesh[];
    expect(meshes.map((m) => m.geometry)).toEqual(models.map((m) => m.geometry));
    const [at, scale, matrix] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
    const owner = new Map<number, number>();
    const sizes = new Set<string>();
    meshes.forEach((mesh, k) => {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        matrix.decompose(at, new THREE.Quaternion(), scale);
        expect(owner.has(at.x)).toBe(false);
        owner.set(at.x, k);
        sizes.add(scale.x.toFixed(2));
      }
    });
    expect(owner.size).toBe(level.props.length);
    for (let i = 1; i < level.props.length; i++) expect(owner.get(i * 2)).not.toBe(owner.get(i * 2 - 2));
    expect(sizes.size).toBeGreaterThan(2);
    const before = part.drawn;
    level.props.forEach((_, i) => {
      expect(part.breakByTag(`rubble#${i}`)).toBe(true);
    });
    expect(part.drawn).toBe(before - level.props.length);
    part.dispose();
  });

  test('a kind with one model keeps its size', () => {
    const part = createProps(level, new THREE.MeshBasicNodeMaterial(), { rubble: model(1) });
    const mesh = part.meshes.find((m) => m.name === 'prop-rubble') as THREE.InstancedMesh;
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      expect(matrix.getMaxScaleOnAxis()).toBeCloseTo(1, 5);
    }
    part.dispose();
  });

  test('sizes stay within the bound that the culling uses', () => {
    for (let i = 0; i < 400; i++) expect(scaleOf(i)).toBeLessThanOrEqual(MOST_SCALE + 1e-9);
    expect(withVariety('polarized_prism', []).map(([kind]) => kind)).toEqual(['rubble']);
    expect(withVariety('corroded_noir', [])).toEqual([]);
  });
});
