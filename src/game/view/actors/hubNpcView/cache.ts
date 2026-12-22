/** Geometry and materials of all persons, built once and shared. */
import type * as THREE from 'three/webgpu';
import { HUB_ROUTINE_NPC_IDS, type HubRoutineNpcId } from '../../../../sim/npc/hubRoutines';
import { mergeBakedParts } from './bake';
import { createSharedMaterials } from './materials';
import { buildRolePartLists, createPrimitiveTemplates } from './parts';
import type { SharedHubNpcCache } from './types';

let sharedCache: SharedHubNpcCache | null = null;

function trackGeo<T extends THREE.BufferGeometry>(set: Set<THREE.BufferGeometry>, name: string, geo: T): T {
  geo.name = name;
  set.add(geo);
  return geo;
}

/**
 * Returns the lazily initialized shared geometry and `MeshStandardNodeMaterial` cache
 * used across all Outpost-04 Living NPC rigs.
 */
export function getSharedHubNpcCache(): SharedHubNpcCache {
  if (sharedCache) return sharedCache;

  const uniqueGeometries = new Set<THREE.BufferGeometry>();
  const materials = createSharedMaterials();
  const templates = createPrimitiveTemplates();

  const silhouettes = {} as Record<HubRoutineNpcId, THREE.BufferGeometry>;
  const accents = {} as Record<HubRoutineNpcId, THREE.BufferGeometry>;

  let beacon: THREE.BufferGeometry;
  try {
    for (const id of HUB_ROUTINE_NPC_IDS) {
      const { opaque, accent } = buildRolePartLists(id, templates);
      silhouettes[id] = trackGeo(
        uniqueGeometries,
        `hub_npc_silhouette_geo_${id}`,
        mergeBakedParts(opaque, `${id}_silhouette`),
      );
      accents[id] = trackGeo(
        uniqueGeometries,
        `hub_npc_accent_geo_${id}`,
        mergeBakedParts(accent, `${id}_accent`),
      );
    }

    beacon = trackGeo(
      uniqueGeometries,
      'hub_npc_beacon_geo',
      mergeBakedParts(
        [
          { geo: templates.beaconStem, position: [0, 0.1, 0], scale: [0.72, 1.85, 0.72] },
          { geo: templates.beaconDot, position: [0, -0.2, 0] },
          { geo: templates.beaconHalo, position: [0, -0.02, 0], rotation: [Math.PI / 2, Math.PI / 4, 0] },
        ],
        'hub_beacon',
      ),
    );
  } finally {
    for (const templateGeo of Object.values(templates)) {
      (templateGeo as THREE.BufferGeometry).dispose();
    }
  }

  sharedCache = {
    materials,
    geometries: {
      silhouettes,
      accents,
      beacon,
    },
    uniqueGeometries,
  };
  return sharedCache;
}

/** Disposes and clears the shared Outpost-04 NPC geometry and material cache. */
export function disposeSharedHubNpcCache(): void {
  if (!sharedCache) return;
  for (const geo of sharedCache.uniqueGeometries) {
    geo.dispose();
  }
  for (const mat of Object.values(sharedCache.materials)) {
    mat.dispose();
  }
  sharedCache = null;
}
