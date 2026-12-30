import type * as THREE from 'three/webgpu';
import { createAssetCache } from './assetCache';
import { estimateGeometryBytes, estimateTextureBytes } from './gpuBytes';
import { activeAssetScope, residencyTracker } from './residency';

/**
 * A cache for models a view turns into templates of its own. They leave GPU memory with the assets
 * of their place, like everything else here. A file that cannot be read gives null and is tried again.
 */
export function createTemplateCache<K extends string, T>(
  group: string,
  build: (id: K) => Promise<T | null>,
  parts: (template: T) => {
    geometry: THREE.BufferGeometry | readonly THREE.BufferGeometry[];
    textures: readonly (THREE.Texture | null)[];
    materials?: readonly THREE.Material[];
  },
): (id: K) => Promise<T | null> {
  const cache = createAssetCache<string, T | null>(residencyTracker, 'prop', () => null);
  residencyTracker.registerAbandoner((scope) => cache.abandonInactive(scope));
  return (id) =>
    cache
      .load(`${group}:${id}`, activeAssetScope() ?? 'core', async () => {
        const value = await build(id);
        if (!value) return { value, estimatedBytes: 0 };
        const { geometry, textures, materials = [] } = parts(value);
        const maps = new Set(textures.filter((map) => map !== null));
        const uniqueMaterials = new Set(materials);
        const geometries = Array.isArray(geometry) ? geometry : [geometry];
        let estimatedBytes = geometries.reduce((sum, g) => sum + estimateGeometryBytes(g), 0);
        for (const map of maps) estimatedBytes += estimateTextureBytes(map);
        return {
          value,
          estimatedBytes,
          dispose() {
            for (const thing of [...geometries, ...maps, ...uniqueMaterials]) thing.dispose();
          },
        };
      })
      .catch(() => null);
}
