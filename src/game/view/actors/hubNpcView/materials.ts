/** The materials all persons share. */

import { attribute, color, instancedBufferAttribute, positionGeometry } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { brushedAlloy } from '../alloy';
import { press } from '../patina';
import { BEACON_COLOR_HEX, BEACON_EMISSIVE_BASE } from './profiles.data';
import type { HubNpcSharedMaterialKey } from './types';

function createSilhouetteMaterial(): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'hub_npc_mat_silhouette';
  const vc = attribute('color', 'vec3') as unknown as Node<'vec3'>;
  const pbr = attribute('pbr', 'vec2') as unknown as Node<'vec2'>;
  const wear = press(mat, positionGeometry, 1.67);
  mat.colorNode = wear ? wear.apply(vc, 0.41) : vc;
  brushedAlloy(mat);
  mat.roughnessNode = pbr.x as unknown as Node<'float'>;
  mat.metalnessNode = pbr.y as unknown as Node<'float'>;
  return mat;
}

function createAccentMaterial(): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'hub_npc_mat_accent';
  const vc = attribute('color', 'vec3') as unknown as Node<'vec3'>;
  const pbr = attribute('pbr', 'vec2') as unknown as Node<'vec2'>;
  const em = attribute('emissive', 'vec3') as unknown as Node<'vec3'>;
  mat.colorNode = vc;
  mat.roughnessNode = pbr.x as unknown as Node<'float'>;
  mat.metalnessNode = pbr.y as unknown as Node<'float'>;
  mat.emissiveNode = em;
  return mat;
}

export function createSharedMaterials(): Readonly<
  Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>
> {
  return {
    silhouette: createSilhouetteMaterial(),
    accent: createAccentMaterial(),
  };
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
