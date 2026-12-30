import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import {
  castWith,
  prepareSubpixel,
  SUBPIXEL,
  shadowFaces,
  subpixel,
} from '../../../src/game/view/detail/subpixel';

const faces = (g: THREE.BufferGeometry) => (g.index?.count ?? 0) / 3;

/** A crate side with a ridge of `height` metres, cut into far more triangles than its shape needs. */
function side(height: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 24);
  const at = geometry.getAttribute('position');
  for (let i = 0; i < at.count; i++) if (Math.abs(at.getX(i)) < 0.05) at.setZ(i, height);
  geometry.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(at.count * 3).fill(120), 3, true));
  return geometry;
}

test('without the simplifier a model stays as it is', () => {
  const geometry = side(0.001);
  const before = faces(geometry);
  subpixel(geometry);
  expect(faces(geometry)).toBe(before);
  expect(shadowFaces(geometry)).toBeNull();
});

test('triangles nobody can see go, and every attribute keeps its kind and its corners', async () => {
  await prepareSubpixel();
  const geometry = side(0.001);
  const before = faces(geometry);
  subpixel(geometry);
  expect(faces(geometry)).toBeLessThan(before / 4);
  const corners = geometry.getAttribute('position').count;
  expect(Math.max(...(geometry.index?.array ?? []))).toBe(corners - 1);
  const color = geometry.getAttribute('color');
  expect(color.count).toBe(corners);
  expect(color.normalized).toBe(true);
  expect(color.getX(0)).toBeCloseTo(120 / 255);
  geometry.computeBoundingBox();
  expect(geometry.boundingBox?.max.x).toBeCloseTo(0.5);
  expect(geometry.boundingBox?.max.y).toBeCloseTo(0.5);
});

test('a ridge that can be seen stays', async () => {
  await prepareSubpixel();
  const geometry = subpixel(side(SUBPIXEL.picture * 6));
  geometry.computeBoundingBox();
  expect(geometry.boundingBox?.max.z).toBeCloseTo(SUBPIXEL.picture * 6);
});

test('the shadow pass draws its own faces, the picture never does', async () => {
  await prepareSubpixel();
  const geometry = side(0.02);
  const own = geometry.index;
  const shadow = shadowFaces(geometry) as THREE.BufferAttribute;
  expect(shadow.count).toBeLessThan((own?.count ?? 0) / 4);
  const mesh = new THREE.Mesh(geometry);
  castWith(mesh, shadow);
  const call = (hook: unknown) => (hook as () => void)();
  call(mesh.onBeforeShadow);
  expect(geometry.index).toBe(shadow);
  call(mesh.onAfterShadow);
  expect(geometry.index).toBe(own);
});
