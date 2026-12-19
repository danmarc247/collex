/**
 * Optional VRM 1.0 Avatar Loader Adapter (`@pixiv/three-vrm@3.6.1`).
 *
 * Unused at runtime (no `.vrm` avatars ship in `public/assets`). Kept as a lazy-loaded adapter
 * via dynamic `import('@pixiv/three-vrm')` so the package stays out of the boot bundle unless
 * explicitly invoked.
 */
import type { VRM } from '@pixiv/three-vrm';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { markUsed } from '../../../engine/libraryRegistry';

export interface LoadedVrmAvatar {
  vrm: VRM;
  root: THREE.Object3D;
  update(dt: number): void;
  dispose(): void;
}

/** Converts legacy MToon/Standard materials on a loaded VRM into WebGPU-safe MeshStandardNodeMaterial. */
function remapVrmMaterialsToWebGPU(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const convert = (mat: THREE.Material): THREE.MeshStandardNodeMaterial => {
      const m = mat as THREE.MeshStandardMaterial;
      const nodeMat = new THREE.MeshStandardNodeMaterial({
        color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
        map: m.map ?? null,
        normalMap: m.normalMap ?? null,
        emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
        emissiveMap: m.emissiveMap ?? null,
        roughness: typeof m.roughness === 'number' ? m.roughness : 0.65,
        roughnessMap: m.roughnessMap ?? null,
        metalness: typeof m.metalness === 'number' ? m.metalness : 0.15,
        metalnessMap: m.metalnessMap ?? null,
        transparent: m.transparent ?? false,
        alphaTest: m.alphaTest ?? 0,
        side: m.side ?? THREE.FrontSide,
      });
      nodeMat.name = `vrm-webgpu-${mat.name || 'mat'}`;
      mat.dispose();
      return nodeMat;
    };
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(convert);
    } else {
      mesh.material = convert(mesh.material);
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

export async function loadVrmAvatar(url: string): Promise<LoadedVrmAvatar> {
  markUsed('@pixiv/three-vrm');
  const { VRMLoaderPlugin, VRMUtils } = await import('@pixiv/three-vrm');
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser as never));
  const gltf = await loader.loadAsync(url);
  const vrm = (gltf.userData as { vrm?: VRM }).vrm;
  if (!vrm) throw new Error(`VRM data missing in ${url}`);

  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.combineSkeletons(vrm.scene);
  const root = vrm.scene as unknown as THREE.Object3D;
  remapVrmMaterialsToWebGPU(root);

  return {
    vrm,
    root,
    update(dt: number) {
      vrm.update(Math.min(dt, 0.05));
    },
    dispose() {
      root.removeFromParent();
      VRMUtils.deepDispose(vrm.scene);
    },
  };
}
