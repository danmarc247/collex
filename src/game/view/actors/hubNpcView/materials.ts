/** The materials all persons share. */

import { color, instancedBufferAttribute } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { createPersonMaterial } from '../people/personSurface';
import type { FigureSkin } from '../skin/maps';
import { BEACON_COLOR_HEX, BEACON_EMISSIVE_BASE } from './profiles.data';
import type { HubNpcSharedMaterialKey } from './types';

export function createSharedMaterials(
  skin: FigureSkin | null,
): Readonly<Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>> {
  const silhouette = createPersonMaterial(undefined, 'inside', skin);
  silhouette.name = 'hub_npc_mat_silhouette';
  return { silhouette };
}

export function createInstancedBeaconMaterial(
  intensityAttr: THREE.InstancedBufferAttribute,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: BEACON_COLOR_HEX,
    emissive: BEACON_COLOR_HEX,
    emissiveIntensity: BEACON_EMISSIVE_BASE,
    roughness: 0.2,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  mat.name = 'hub_npc_beacon_mat';
  const intensityNode = instancedBufferAttribute<'float'>(intensityAttr, 'float');
  mat.emissiveNode = color(BEACON_COLOR_HEX).mul(intensityNode);
  return mat;
}
