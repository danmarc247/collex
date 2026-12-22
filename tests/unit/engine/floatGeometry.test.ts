import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { floatGeometry } from '../../../src/engine/assets/floatGeometry';

const ONE = 32767;
const compact = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.BufferAttribute(new Int16Array([-ONE, 0, 0, ONE, 0, 0, 0, ONE, 0]), 3, true),
  );
  g.setAttribute(
    'normal',
    new THREE.BufferAttribute(new Int8Array([0, 0, 127, 0, 0, 127, 0, 0, 127]), 3, true),
  );
  return g;
};
const height = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox?.max.y ?? 0;
};

test('a compact geometry keeps its shape when it is scaled beyond 1 m', () => {
  const g = floatGeometry(compact()).scale(3, 3, 3);
  expect(height(g)).toBeCloseTo(3, 3);
  expect(g.getAttribute('normal').getZ(0)).toBeCloseTo(1, 3);
});

test('without the conversion three.js wraps it, which is why this function exists', () => {
  expect(height(compact().scale(3, 3, 3))).not.toBeCloseTo(3, 1);
});

test('interleaved positions are converted too, plain floats stay as they are', () => {
  const g = new THREE.BufferGeometry();
  const data = new THREE.InterleavedBuffer(new Int16Array([ONE, 0, 0, 0, 0, ONE, 0, 0, 0, 0, 0, 0]), 4);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0, true));
  expect(height(floatGeometry(g).scale(2, 2, 2))).toBeCloseTo(2, 3);

  const plain = new THREE.BoxGeometry(2, 2, 2);
  const before = plain.getAttribute('position');
  expect(floatGeometry(plain).getAttribute('position')).toBe(before);
});
