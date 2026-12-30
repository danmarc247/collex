/** Smoky glass whose colour lives on its edges: prism crystals and the glass growths of Bloom Gallery. */

import {
  abs,
  clamp,
  color,
  dot,
  float,
  max,
  mix,
  normalView,
  positionViewDirection,
  positionWorld,
  pow,
  sin,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

const MAX_OPTIC_EMISSIVE = 2.8;

export interface CrystalRefractionMaterialOptions {
  readonly baseHex?: number;
  readonly rimCyanHex?: number;
  readonly rimMagentaHex?: number;
  readonly ior?: number;
  readonly name?: string;
}

/**
 * Creates a TSL crystal refraction / prismatic Fresnel sheen material safe on both
 * WebGPU and WebGL 2 fallback backends.
 */
export function createCrystalRefractionMaterial(
  uTime: THREE.UniformNode<'float', number>,
  options: CrystalRefractionMaterialOptions = {},
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: options.baseHex ?? 0x26325a,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.86,
  });
  mat.name = options.name ?? 'gallery_crystal_refraction_mat';
  const ndotv = clamp(abs(dot(normalView, positionViewDirection)), 0, 1);
  const fresnel = pow(max(float(0.0001), float(1).sub(ndotv)), 2.4);
  const dispersionPhase = sin(positionWorld.y.mul(4.5).add(uTime.mul(2.4)))
    .mul(0.5)
    .add(0.5);
  const baseCol = color(options.baseHex ?? 0x26325a);
  const spectralRim = mix(
    color(options.rimCyanHex ?? 0x05d9e8),
    color(options.rimMagentaHex ?? 0xff2a6d),
    dispersionPhase,
  );
  // The body stays smoky glass; the colour lives on the edges, where glass bends the light.
  mat.colorNode = vec4(mix(baseCol, spectralRim, fresnel.mul(0.6).add(0.05)), float(0.86));
  mat.emissiveNode = spectralRim
    .mul(fresnel.mul(0.9).add(0.05))
    .min(vec3(MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE));
  return mat;
}

/** Bloom Gallery is lilac and ice-white; ruby and turquoise belong to the prism alone. */
export function createBloomGlassMaterial(
  uTime: THREE.UniformNode<'float', number>,
): THREE.MeshStandardNodeMaterial {
  return createCrystalRefractionMaterial(uTime, {
    baseHex: 0x2a2640,
    rimCyanHex: 0x8fb4ec,
    rimMagentaHex: 0xcbb6f2,
    name: 'gallery_bloom_glass_mat',
  });
}
