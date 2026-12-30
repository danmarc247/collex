/** The light ring of the turntable. The figure has its own material (view/actors/heroMesh.ts). */

import * as THREE from 'three/webgpu';
import { K04_COUTURE_PALETTE } from './palette.data';

export function createAccentMaterial(): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial({
    color: K04_COUTURE_PALETTE.baselineCyan,
    emissive: K04_COUTURE_PALETTE.baselineCyan,
    emissiveIntensity: 0.32,
    roughness: 0.22,
    metalness: 0.1,
  });
  material.name = 'k04_preview_accent_glow';
  return material;
}
