import * as THREE from 'three/webgpu';
import type { PropTemplate } from '../../../../engine/assets/loader';
import type { PropKind } from '../../../../sim/level';
import { shadowFaces, subpixel } from '../../detail/subpixel';
import { withContour } from '../../ink/edges';
import { twoFinishes } from '../../ink/finishes';
import { inked } from '../../ink/hatch';
import { contoursOn } from '../../ink/look';
import { applyDitherReveal } from '../ditherReveal';
import { hasFinishes, recolour } from '../harmony/finishes';
import { gradeObject } from '../harmony/objectGrain';
import { applyObjectPattern } from '../harmony/patternDetail';
import type { ZonePalette } from '../harmony/zonePalettes';
import type { TilesetId } from '../tilesets';
import { fieldSurface } from './fieldSurface';
import { type PropOverride, roleOf } from './propsView';

export { prepareSubpixel } from '../../detail/subpixel';

/** One prop model in the colours of its Zone. The caller owns geometry and material. */
export function dressProp(
  kind: PropKind,
  tpl: PropTemplate,
  palette: ZonePalette,
  tilesetId?: TilesetId,
): PropOverride {
  return dressGeometry(kind, tpl.geometry.clone(), palette, tilesetId, tpl);
}

export function dressGeometry(
  kind: PropKind,
  source: THREE.BufferGeometry,
  palette: ZonePalette,
  tilesetId?: TilesetId,
  tpl?: PropTemplate,
): PropOverride {
  const geometry = subpixel(source);
  const shadow = shadowFaces(geometry) ?? undefined;
  const finished = hasFinishes(geometry);
  if (finished) {
    recolour(gradeObject(geometry), palette, roleOf(kind));
    const light = geometry.getAttribute('aEmissive');
    const skip = (i: number) => light.getX(i) + light.getY(i) + light.getZ(i) > 0;
    twoFinishes(geometry, { name: 'aPbr', skip });
    if (contoursOn()) withContour(geometry, { skip, crowd: true });
  }
  const material = finished || !tpl ? fieldSurface(`prop-glb-${kind}`, palette) : mappedSurface(kind, tpl);
  if (finished && tilesetId) applyObjectPattern(material, tilesetId, 'housing');
  if (finished) inked(material);
  // Streaming completes behind the loading screen, so warm the final solid variant.
  applyDitherReveal(material, 1, { solidWhenComplete: true });
  return { geometry, material, shadow };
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
