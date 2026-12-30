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

test('parts that lie across each other keep to themselves, and the hooks of a mesh stay', async () => {
  await prepareSubpixel();
  const geometry = side(0.02);
  const half = (corner: number) => (geometry.getAttribute('position').getX(corner) > 0.2 ? 1 : 0);
  // Two parts share no face.
  const { index } = geometry;
  const apart: number[] = [];
  for (let i = 0; i < (index?.count ?? 0); i += 3) {
    const face = [0, 1, 2].map((k) => index?.getX(i + k) as number);
    if (new Set(face.map(half)).size === 1) apart.push(...face);
  }
  geometry.setIndex(apart);
  const shadow = shadowFaces(geometry, half) as THREE.BufferAttribute;
  expect(shadow.count).toBeLessThan(apart.length / 4);
  for (let i = 0; i < shadow.count; i += 3)
    expect(new Set([0, 1, 2].map((k) => half(shadow.getX(i + k)))).size).toBe(1);
  const mesh = new THREE.Mesh(geometry);
  const calls: string[] = [];
  mesh.onBeforeShadow = () => calls.push('before');
  mesh.onAfterShadow = () => calls.push('after');
  castWith(mesh, shadow);
  (mesh.onBeforeShadow as unknown as () => void)();
  (mesh.onAfterShadow as unknown as () => void)();
  expect(calls).toEqual(['before', 'after']);
  expect(geometry.index?.count).toBe(apart.length);
});
