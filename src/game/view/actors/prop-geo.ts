import { attribute, float, positionGeometry } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { brushedAlloy } from './alloy';
import { press } from './patina';

/** Blender's separate ceramic, rubber, oxidised and brushed finishes in one draw. */
export function createHardwareMaterial() {
  const m = new THREE.MeshStandardNodeMaterial();
  const c = attribute('color', 'vec3') as unknown as Node<'vec3'>;
  const glow = attribute('glow', 'float') as unknown as Node<'float'>;
  m.colorNode = c.mul(float(1).sub(glow.min(1).mul(0.6)));
  m.emissiveNode = c.mul(glow);
  const p = attribute('pbr', 'vec4') as unknown as Node<'vec4'>;
  m.name = 'k04_machined';
  const seal = press(m, positionGeometry, 2.84);
  if (seal) m.colorNode = seal.apply(c, 1, true);
  const wear = brushedAlloy(m);
  m.roughnessNode = wear ? p.x.add(wear.mul(1.7)).clamp(0.06, 0.97) : p.x;
  m.metalnessNode = p.y;
  return m;
}
