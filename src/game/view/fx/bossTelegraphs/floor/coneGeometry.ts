/** Arc and fill of a cone with radius 1, rewritten in place when its angle changes. */

import * as THREE from 'three/webgpu';

export function writeConeFillPositions(positions: Float32Array, segments: number, arcRad: number): void {
  positions[0] = 0;
  positions[1] = 0;
  positions[2] = 0;
  const half = arcRad * 0.5;
  for (let i = 0; i <= segments; i++) {
    const theta = -half + (arcRad * i) / segments;
    const base = (i + 1) * 3;
    positions[base] = Math.sin(theta);
    positions[base + 1] = 0;
    positions[base + 2] = Math.cos(theta);
  }
}

export function buildUnitConeFillGeometry(segments: number): {
  geometry: THREE.BufferGeometry;
  posAttr: THREE.BufferAttribute;
} {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 2) * 3);
  const indices = new Uint16Array(segments * 3);
  for (let i = 0; i < segments; i++) {
    const base = i * 3;
    indices[base] = 0;
    indices[base + 1] = i + 1;
    indices[base + 2] = i + 2;
  }
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', posAttr);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  writeConeFillPositions(positions, segments, Math.PI * 0.5);
  geometry.computeVertexNormals();
  return { geometry, posAttr };
}

export function writeConeArcPositions(
  positions: Float32Array,
  segments: number,
  arcRad: number,
  innerRadius: number,
  outerRadius: number,
): void {
  const half = arcRad * 0.5;
  for (let i = 0; i <= segments; i++) {
    const theta = -half + (arcRad * i) / segments;
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    const base = i * 6;
    positions[base] = sin * innerRadius;
    positions[base + 1] = 0;
    positions[base + 2] = cos * innerRadius;
    positions[base + 3] = sin * outerRadius;
    positions[base + 4] = 0;
    positions[base + 5] = cos * outerRadius;
  }
}

export function buildUnitConeArcGeometry(segments: number): {
  geometry: THREE.BufferGeometry;
  posAttr: THREE.BufferAttribute;
} {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const indices = new Uint16Array(segments * 6);
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const base = i * 6;
    indices[base] = a;
    indices[base + 1] = b;
    indices[base + 2] = c;
    indices[base + 3] = b;
    indices[base + 4] = d;
    indices[base + 5] = c;
  }
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', posAttr);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  writeConeArcPositions(positions, segments, Math.PI * 0.5, 0.88, 1.0);
  geometry.computeVertexNormals();
  return { geometry, posAttr };
}
