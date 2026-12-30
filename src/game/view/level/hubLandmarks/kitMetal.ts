/** Kit parts drawn on their own, in the finishes of the kit: colour, roughness, metal and light per corner. */
import * as THREE from 'three/webgpu';
import { brushedAlloy } from '../../actors/alloy';

const { attribute } = THREE.TSL;

export function createKitMetal(name: string): THREE.MeshStandardNodeMaterial {
  const metal = new THREE.MeshStandardNodeMaterial();
  metal.name = name;
  const paint = attribute('color', 'vec3');
  const pbr = attribute('pbr', 'vec4');
  brushedAlloy(metal);
  metal.colorNode = paint;
  metal.roughnessNode = pbr.x;
  metal.metalnessNode = pbr.y;
  metal.emissiveNode = paint.mul(pbr.w);
  return metal;
}
