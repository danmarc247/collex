/** Common vertex finishes for the Blender sets. Reuse the same grain and ink maps as the actors. */
import { attribute, normalView, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { brushedAlloy } from '../../actors/alloy';
import type { ZonePalette } from '../harmony/zonePalettes';
import { zoneWear } from '../harmony/zoneWear';

// Broad, low-intensity reflection from the upper left. Facets catch it without outlining the object.
export function metalBounce() {
  const window = normalView.dot(vec3(-0.57, 0.79, 0.22)).max(0);
  return vec3(0.034, 0.042, 0.053).mul(window.mul(window).add(0.14));
}

export function fieldSurface(name: string, palette?: ZonePalette) {
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = name;
  const pbr = attribute<'vec2'>('aPbr', 'vec2');
  const base = attribute<'vec3'>('color', 'vec3');
  const worn = zoneWear(m, 1.21, 0.53, palette);
  const grain = brushedAlloy(m);
  m.colorNode = vec4(worn(base), 1);
  m.emissiveNode = attribute<'vec3'>('aEmissive', 'vec3').add(metalBounce().mul(pbr.y));
  m.roughnessNode = grain ? pbr.x.add(grain).clamp(0.06, 0.97) : pbr.x;
  m.metalnessNode = pbr.y;
  return m;
}
