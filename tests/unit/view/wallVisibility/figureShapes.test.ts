/** The outlines behind walls need the shape of every part, also of bodies drawn in one go. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { addChassisBatches } from '../../../../src/game/view/actors/enemyMesh';
import { FigureBatches } from '../../../../src/game/view/actors/figureBatches';

test('the batches know the shape of body parts and of single parts until they are removed', () => {
  const batches = new FigureBatches();
  const { dispose: free } = addChassisBatches(batches, 2);
  const keys = batches.figure('chassis')?.keys ?? [];
  expect(keys.length).toBeGreaterThan(5);
  for (const key of keys) {
    expect(batches.shape(key)?.getAttribute('position').count, key).toBeGreaterThan(0);
  }
  const geometry = new THREE.BoxGeometry();
  batches.add({ key: 'blade', geometry, material: new THREE.MeshBasicNodeMaterial(), capacity: 1 });
  expect(batches.shape('blade')).toBe(geometry);
  batches.remove('blade');
  batches.removeFigure('chassis');
  for (const key of ['blade', ...keys]) expect(batches.shape(key)).toBeUndefined();
  batches.dispose();
  free();
});
