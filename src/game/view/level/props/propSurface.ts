import * as THREE from 'three/webgpu';
import type { PropTemplate } from '../../../../engine/assets/loader';
import type { PropKind } from '../../../../sim/level';
import { applyDitherReveal } from '../ditherReveal';
import { hasFinishes, recolour } from '../harmony/finishes';
import type { ZonePalette } from '../harmony/zonePalettes';
import { fieldSurface } from './fieldSurface';
import { type PropOverride, roleOf } from './propsView';

/** One prop model in the colours of its Zone. The caller owns geometry and material. */
export function dressProp(kind: PropKind, tpl: PropTemplate, palette: ZonePalette): PropOverride {
  const geometry = tpl.geometry.clone();
  const finished = hasFinishes(geometry);
  if (finished) recolour(geometry, palette, roleOf(kind));
  const material = finished ? fieldSurface(`prop-glb-${kind}`, palette) : mappedSurface(kind, tpl);
  // Streaming completes behind the loading screen, so warm the final solid variant.
  applyDitherReveal(material, 1, { solidWhenComplete: true });
  return { geometry, material };
}

function mappedSurface(kind: string, tpl: PropTemplate) {
  const mat = new THREE.MeshStandardNodeMaterial({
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
