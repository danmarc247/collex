/** One drawing for many things, of which only those in sight cost triangles. */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';

export interface SightBatch {
  readonly geometry: THREE.BufferGeometry;
  /** Things drawn after the last `cull()`; all of them before the first. */
  readonly shown: number;
  cull(frustum: THREE.Frustum): void;
}

/** Merges the parts, each a thing of its own, and takes them over. */
export function mergeInSight(parts: readonly THREE.BufferGeometry[]): SightBatch {
  const spheres: THREE.Sphere[] = [];
  const spans: { readonly start: number; readonly count: number }[] = [];
  let start = 0;
  for (const g of parts) {
    if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
    const count = g.index?.count ?? 0;
    spans.push({ start, count });
    start += count;
    g.computeBoundingSphere();
    spheres.push(g.boundingSphere as THREE.Sphere);
  }
  const geometry = mergeGeometries([...parts], false);
  for (const g of parts) g.dispose();
  const index = geometry.index as THREE.BufferAttribute;
  index.setUsage(THREE.DynamicDrawUsage);
  const all = index.array.slice();
  let shown = parts.length;
  let seen = spheres.map(() => true);
  let next = seen.slice();
  return {
    geometry,
    get shown() {
      return shown;
    },
    cull(frustum) {
      spheres.forEach((sphere, i) => {
        next[i] = frustum.intersectsSphere(sphere);
      });
      if (next.every((v, i) => v === seen[i])) return;
      [seen, next] = [next, seen];
      let at = 0;
      shown = 0;
      spans.forEach(({ start: from, count }, i) => {
        if (!seen[i]) return;
        index.array.set(all.subarray(from, from + count), at);
        at += count;
        shown++;
      });
      geometry.setDrawRange(0, at);
      index.needsUpdate = true;
    },
  };
}
