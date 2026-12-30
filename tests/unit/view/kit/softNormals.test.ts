import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { softenNormals } from '../../../../src/game/view/actors/softNormals';

/** Two squares that share the edge between point 1 and point 2; the second one is folded down by `degrees`. */
function fold(degrees: number) {
  const a = (degrees * Math.PI) / 180;
  const [x, z] = [1 + Math.cos(a), -Math.sin(a)];
  const at = [
    [0, 0, 0],
    [1, 0, 0],
    [1, 1, 0],
    [0, 1, 0],
    [x, 0, z],
    [x, 1, z],
  ];
  const points = [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(Float32Array.from(points.flatMap((p) => at[p] as number[])), 3),
  );
  geometry.computeVertexNormals();
  softenNormals(geometry, points, 0);
  return geometry.getAttribute('normal');
}

test('A gentle bend shares its normals across the edge', () => {
  const n = fold(20);
  expect(n.getX(1)).toBeCloseTo(Math.sin((10 * Math.PI) / 180), 3);
  expect(n.getX(6)).toBeCloseTo(n.getX(1), 5);
  // The far corner of the flat side is not touched by the bend.
  expect(n.getX(0)).toBeCloseTo(0, 5);
});

test('A sharp edge stays hard', () => {
  const n = fold(60);
  expect(n.getX(1)).toBeCloseTo(0, 5);
  expect(n.getX(6)).toBeCloseTo(Math.sin((60 * Math.PI) / 180), 3);
});
