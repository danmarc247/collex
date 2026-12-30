import * as THREE from 'three/webgpu';
import type { PropTemplate } from '../../../../engine/assets/loader';
import { applyDitherReveal } from '../ditherReveal';
import { fieldSurface } from './fieldSurface';

export function createPropSurface(kind: string, tint: number, tpl: PropTemplate) {
  // Streaming completes behind the loading screen, so warm the final solid variant.
  const mat = tpl.geometry.hasAttribute('aPbr')
    ? fieldSurface(`prop-glb-${kind}`, tint)
    : mappedSurface(kind, tint, tpl);
  applyDitherReveal(mat, 1, { solidWhenComplete: true });
  return mat;
}

function mappedSurface(kind: string, tint: number, tpl: PropTemplate) {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: tint,
    roughness: tpl.roughnessMap ? tpl.roughness : Math.max(0.58, tpl.roughness),
    metalness: tpl.metalnessMap ? tpl.metalness : Math.min(0.65, tpl.metalness),
  });
  if (tpl.map) mat.map = tpl.map;
  if (tpl.normalMap) {
    mat.normalMap = tpl.normalMap;
    mat.normalScale = new THREE.Vector2(1.0, 1.0);
  }
  if (tpl.roughnessMap) mat.roughnessMap = tpl.roughnessMap;
  if (tpl.metalnessMap && tpl.metalness > 0) mat.metalnessMap = tpl.metalnessMap;
  if (tpl.emissiveMap) {
    mat.emissiveMap = tpl.emissiveMap;
    mat.emissive = new THREE.Color(0xffffff);
    mat.emissiveIntensity = 0.85;
  }
  mat.name = `prop-glb-${kind}`;
  return mat;
}
