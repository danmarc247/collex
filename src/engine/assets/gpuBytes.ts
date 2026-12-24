/** What loaded textures and geometries take in GPU memory, estimated. */
import type * as THREE from 'three/webgpu';
import { estimateGeometryVramBytes, estimateTextureVramBytes } from './memoryBudget';

export function estimateTextureBytes(tex: THREE.Texture | null | undefined): number {
  if (!tex) return 0;
  const img = tex.image as { width?: number; height?: number } | undefined;
  const w = typeof img?.width === 'number' ? img.width : 0;
  const h = typeof img?.height === 'number' ? img.height : 0;
  return estimateTextureVramBytes(w, h, tex.generateMipmaps !== false);
}

export function estimateGeometryBytes(geo: THREE.BufferGeometry): number {
  const seenBuffers = new Set<ArrayBufferView>();
  let total = 0;

  if (geo.index?.array) {
    seenBuffers.add(geo.index.array);
    total += geo.index.array.byteLength;
  }

  for (const attr of Object.values(geo.attributes)) {
    if (!attr) continue;
    if ('data' in attr && attr.data?.array) {
      if (!seenBuffers.has(attr.data.array)) {
        seenBuffers.add(attr.data.array);
        total += attr.data.array.byteLength;
      }
    } else if ('array' in attr && attr.array) {
      if (!seenBuffers.has(attr.array)) {
        seenBuffers.add(attr.array);
        total += attr.array.byteLength;
      }
    }
  }

  return estimateGeometryVramBytes(total);
}
