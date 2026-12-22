/** The materials all persons share. */
import { attribute } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { HubNpcSharedMaterialKey } from './types';

function createSilhouetteMaterial(): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'hub_npc_mat_silhouette';
  const vc = attribute('color', 'vec3') as unknown as Node<'vec3'>;
  const pbr = attribute('pbr', 'vec2') as unknown as Node<'vec2'>;
  mat.colorNode = vc;
  mat.roughnessNode = pbr.x as unknown as Node<'float'>;
  mat.metalnessNode = pbr.y as unknown as Node<'float'>;
  return mat;
}

export function createSharedMaterials(): Readonly<
  Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>
> {
  const mat = (
    key: Exclude<HubNpcSharedMaterialKey, 'silhouette'>,
    params: ConstructorParameters<typeof THREE.MeshStandardNodeMaterial>[0],
  ): THREE.MeshStandardNodeMaterial => {
    const m = new THREE.MeshStandardNodeMaterial(params);
    m.name = `hub_npc_mat_${key}`;
    return m;
  };

  return {
    silhouette: createSilhouetteMaterial(),
    pellAccent: mat('pellAccent', {
      color: 0x2b1d0d,
      emissive: 0xffb347,
      emissiveIntensity: 1.35,
      roughness: 0.24,
      metalness: 0.2,
    }),
    solisOptic: mat('solisOptic', {
      color: 0x081a1c,
      emissive: 0x18e0d0,
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.2,
    }),
    krollOptic: mat('krollOptic', {
      color: 0x130b24,
      emissive: 0x7a3cff,
      emissiveIntensity: 1.7,
      roughness: 0.16,
      metalness: 0.18,
    }),
    sweeperAccent: mat('sweeperAccent', {
      color: 0x11252a,
      emissive: 0x3a94a3,
      emissiveIntensity: 0.95,
      roughness: 0.28,
      metalness: 0.2,
    }),
    runnerOptic: mat('runnerOptic', {
      color: 0x24180c,
      emissive: 0xc88f46,
      emissiveIntensity: 1.05,
      roughness: 0.22,
      metalness: 0.15,
    }),
    courierHazard: mat('courierHazard', {
      color: 0xd0861c,
      emissive: 0xd0861c,
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.32,
    }),
  };
}
