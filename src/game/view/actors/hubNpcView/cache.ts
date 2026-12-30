/** Geometry and materials of all persons, built once and shared. */
import type * as THREE from 'three/webgpu';
import { HUB_CREW_IDS, type HubCrewId } from '../../../../sim/npc/crewCast';
import { contoursOn } from '../../ink/look';
import { mergeBakedParts } from './bake';
import { crewSkin } from './crewBodies';
import { createSharedMaterials } from './materials';
import { createPrimitiveTemplates, crewGeometry } from './parts';
import type { SharedHubNpcCache } from './types';

let sharedCache: SharedHubNpcCache | null = null;

function trackGeo<T extends THREE.BufferGeometry>(set: Set<THREE.BufferGeometry>, name: string, geo: T): T {
  geo.name = name;
  set.add(geo);
  return geo;
}

/**
 * Returns the lazily initialized shared geometry and `MeshStandardNodeMaterial` cache
 * used across all Outpost-04 Living NPC rigs. `loadHubCrew()` comes first.
 */
export function getSharedHubNpcCache(): SharedHubNpcCache {
  const contours = contoursOn();
  const skin = crewSkin();
  if (sharedCache?.contours === contours && sharedCache.skin === skin) return sharedCache;
  disposeSharedHubNpcCache();

  const uniqueGeometries = new Set<THREE.BufferGeometry>();
  const materials = createSharedMaterials(skin);
  const templates = createPrimitiveTemplates();

  const silhouettes = {} as Record<HubCrewId, THREE.BufferGeometry>;

  let beacon: THREE.BufferGeometry;
  try {
    for (const id of HUB_CREW_IDS) {
      silhouettes[id] = trackGeo(uniqueGeometries, `hub_npc_silhouette_geo_${id}`, crewGeometry(id));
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
    contours,
    skin,
    materials,
    geometries: {
      silhouettes,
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
  // The pictures stay in memory and go back to the graphics card when the crew is drawn again.
  sharedCache.skin?.dispose();
  sharedCache = null;
}
