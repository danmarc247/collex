import { attribute, float, instancedBufferAttribute, mix, positionGeometry, step } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { brushedAlloy } from './alloy';
import { press } from './patina';

/** The shared prop material: vertex colour as albedo, vertex colour * glow as emission. */
export function createPropMaterial(tint?: THREE.InstancedBufferAttribute): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = tint ? 'prop_tinted' : 'prop_painted';
  const vc = attribute('color', 'vec3') as unknown as Node<'vec3'>;
  // With a per-instance tint, vertices flagged 1 take the instance colour (loot tape in tier colour).
  const flag = attribute('flag', 'float') as unknown as Node<'float'>;
  const c = tint
    ? (mix(
        vc,
        vc.mul(instancedBufferAttribute(tint, 'vec3') as unknown as Node<'vec3'>),
        step(0.5, flag),
      ) as unknown as Node<'vec3'>)
    : vc;
  const glow = attribute('glow', 'float') as unknown as Node<'float'>;
  m.colorNode = c.mul(float(1).sub(glow.min(1).mul(0.6)));
  m.emissiveNode = c.mul(glow);
  m.roughnessNode = float(0.42);
  m.metalnessNode = float(0.35);
  return m;
}

/** Blender's separate ceramic, rubber, oxidised and brushed finishes in one draw. */
export function createHardwareMaterial() {
  const m = createPropMaterial();
  const p = attribute('pbr', 'vec4') as unknown as Node<'vec4'>;
  m.name = 'k04_machined';
  const seal = press(m, positionGeometry, 2.84);
  if (seal) m.colorNode = seal.apply(attribute('color', 'vec3') as unknown as Node<'vec3'>, 1, true);
  const wear = brushedAlloy(m);
  m.roughnessNode = wear ? p.x.add(wear.mul(1.7)).clamp(0.06, 0.97) : p.x;
  m.metalnessNode = p.y;
  return m;
}
