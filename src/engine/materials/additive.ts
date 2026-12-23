/**
 * Additive unlit material for light that is drawn, not computed: glow pools, rain, shafts, motes.
 *
 * Depth-tested but not depth-writing, no fog (fog would add its own colour to the sum), no tone
 * of its own: the colour node decides everything. Opacity is multiplied into the colour by the
 * caller, so additive sums stay predictable for bloom.
 */
import * as THREE from 'three/webgpu';

/**
 * Seen from both sides in one draw call. By default the renderer draws a transparent two-sided mesh
 * twice, back sides first. That only matters where a back side is seen through a front side of the
 * same mesh; flat quads never show both, and sums of light have no order.
 */
export function bothSidesAtOnce(mat: THREE.Material): void {
  mat.side = THREE.DoubleSide;
  mat.forceSinglePass = true;
}

export function createAdditiveMaterial(name: string): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.name = name;
  mat.transparent = true;
  mat.blending = THREE.AdditiveBlending;
  mat.depthWrite = false;
  mat.fog = false;
  mat.toneMapped = true;
  bothSidesAtOnce(mat);
  return mat;
}
