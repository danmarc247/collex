import { attribute, mx_noise_float, uv, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';

/** Name of the material on the bodies of floor hazards. */
export const HAZARD_METAL = 'floor-hazard-metal';

/** Brushed metal: the parts carry colour, glow, roughness and metalness; fine streaks break it up. */
export function createHazardMetal(): THREE.MeshStandardNodeMaterial {
  const metal = new THREE.MeshStandardNodeMaterial();
  metal.name = HAZARD_METAL;
  const surf = attribute('aSurf', 'vec4');
  const brush = mx_noise_float(vec3(uv().x.mul(9), uv().y.mul(160), 0));
  const paint = attribute('color', 'vec3');
  metal.colorNode = paint.mul(brush.mul(0.22).add(1));
  metal.roughnessNode = surf.y.add(brush.mul(0.12)).clamp(0.05, 1);
  metal.metalnessNode = surf.z;
  metal.emissiveNode = paint.mul(surf.x);
  return metal;
}
