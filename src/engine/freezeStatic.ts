/**
 * Freezes local and world matrix auto-updates on static level subtrees so Three.js skips
 * per-frame transform decomposition/recomposition for geometry that never moves.
 */
import * as THREE from 'three/webgpu';

function shouldSkipFreeze(node: THREE.Object3D): boolean {
  if (node.userData?.dynamicMatrix === true) return true;
  if (node instanceof THREE.SkinnedMesh || (node as { isSkinnedMesh?: boolean }).isSkinnedMesh === true) {
    return true;
  }
  if (node instanceof THREE.Light || (node as { isLight?: boolean }).isLight === true) {
    return true;
  }
  if (node instanceof THREE.Camera || (node as { isCamera?: boolean }).isCamera === true) {
    return true;
  }
  return false;
}

/**
 * Computes finalized world matrices for `root` and its descendants, then disables
 * `matrixAutoUpdate` and `matrixWorldAutoUpdate` on every static node in the subtree.
 *
 * Skips `SkinnedMesh`, `Light`, `Camera`, and any node with `userData.dynamicMatrix === true`.
 * Returns the number of frozen nodes.
 */
export function freezeStaticSubtree(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  let frozen = 0;
  root.traverse((node) => {
    if (shouldSkipFreeze(node)) return;
    node.matrixAutoUpdate = false;
    node.matrixWorldAutoUpdate = false;
    frozen++;
  });
  return frozen;
}
