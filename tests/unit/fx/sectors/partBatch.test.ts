import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { PartBatch } from '../../../../src/game/view/fx/sectors/partBatch';

test('a shared draw submits only active shapes and reuses an unchanged index', () => {
  const material = new THREE.MeshBasicNodeMaterial();
  const part = () => new THREE.PlaneGeometry().toNonIndexed();
  const batch = new PartBatch('parts', { a: part(), b: part(), c: part() }, material, 8);
  const geometry = batch.mesh.geometry;
  const draw = (...keys: ('a' | 'b' | 'c')[]) => {
    batch.begin();
    for (const key of keys) batch.put(key, { x: 0, y: 0, z: 0 });
    batch.end();
    expect(batch.mesh.count).toBe(keys.length);
    return Array.from(geometry.index?.array.slice(0, geometry.drawRange.count) ?? []);
  };
  try {
    const ac = draw('a', 'c');
    expect(ac).toEqual([0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17]);
    const version = geometry.index?.version;
    expect(draw('c', 'a', 'c')).toEqual(ac);
    expect(geometry.index?.version).toBe(version);
    draw();
    expect(batch.mesh.visible).toBe(false);
    expect(draw('b')).toEqual([6, 7, 8, 9, 10, 11]);
    expect(draw('b', 'c', 'a')).toHaveLength(18);
  } finally {
    batch.dispose();
    material.dispose();
  }
});
