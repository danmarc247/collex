/**
 * Additive unlit material for light that is drawn, not computed: glow pools, rain, shafts, motes.
 *
 * Depth-tested but not depth-writing, no fog (fog would add its own colour to the sum), no tone
 * of its own: the colour node decides everything. Opacity is multiplied into the colour by the
 * caller, so additive sums stay predictable for bloom.
 */
import * as THREE from 'three/webgpu';

export function createAdditiveMaterial(name: string): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.name = name;
  mat.transparent = true;
  mat.blending = THREE.AdditiveBlending;
  mat.depthWrite = false;
  mat.fog = false;
  mat.toneMapped = true;
  mat.side = THREE.DoubleSide;
  return mat;
}

/** Normal-blended translucent variant for dark things that must darken (smoke, litter, mist). */
export function createTranslucentMaterial(name: string): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.name = name;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.side = THREE.DoubleSide;
  return mat;
}
