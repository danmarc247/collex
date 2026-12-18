/**
 * Quad batch: N independent quads in ONE plain geometry, positioned entirely in the vertex
 * shader (rain, splashes, motes, reflection streaks, steam, litter).
 *
 * Every quad has 4 vertices sharing its per-quad attributes; `corner` (vec2) holds the vertex's
 * quad-local position, x in [-0.5, 0.5] and y in [0, 1]. Meshes using a batch keep an identity
 * transform, disable frustum culling (the shader moves the quads) and draw in one call.
 */
import { attribute } from 'three/tsl';
import * as THREE from 'three/webgpu';

export interface QuadAttr {
  name: string;
  size: 1 | 2 | 3 | 4;
  dynamic?: boolean;
}

export class QuadBatch {
  readonly geometry = new THREE.BufferGeometry();
  private readonly attrs = new Map<string, THREE.BufferAttribute>();

  constructor(
    readonly count: number,
    defs: readonly QuadAttr[],
  ) {
    const corner = new Float32Array(count * 8);
    const idx = count * 4 > 65535 ? new Uint32Array(count * 6) : new Uint16Array(count * 6);
    const cs = [-0.5, 0, 0.5, 0, 0.5, 1, -0.5, 1];
    for (let q = 0; q < count; q++) {
      corner.set(cs, q * 8);
      const v = q * 4;
      idx.set([v, v + 1, v + 2, v, v + 2, v + 3], q * 6);
    }
    // position is required by the renderer; the shader replaces it.
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 12), 3));
    this.geometry.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
    this.geometry.setIndex(new THREE.BufferAttribute(idx, 1));
    for (const d of defs) {
      const a = new THREE.BufferAttribute(new Float32Array(count * 4 * d.size), d.size);
      if (d.dynamic) a.setUsage(THREE.DynamicDrawUsage);
      this.geometry.setAttribute(d.name, a);
      this.attrs.set(d.name, a);
    }
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  }

  /** Writes per-quad values (x..w) for quad `q` into attribute `name`. */
  set(name: string, q: number, x: number, y = 0, z = 0, w = 0): void {
    const a = this.attrs.get(name);
    if (!a) return;
    const arr = a.array as Float32Array;
    const s = a.itemSize;
    const base = q * 4 * s;
    for (let v = 0; v < 4; v++) {
      const o = base + v * s;
      arr[o] = x;
      if (s > 1) arr[o + 1] = y;
      if (s > 2) arr[o + 2] = z;
      if (s > 3) arr[o + 3] = w;
    }
  }

  touch(name: string): void {
    const a = this.attrs.get(name);
    if (a) a.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

/** TSL accessor of the quad corner. */
export const cornerAttr = () => attribute('corner', 'vec2');

/** Mesh for a quad batch: identity transform, never culled, no shadows. */
export function quadMesh(batch: QuadBatch, material: THREE.Material, name: string): THREE.Mesh {
  const mesh = new THREE.Mesh(batch.geometry, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
