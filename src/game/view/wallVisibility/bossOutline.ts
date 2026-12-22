import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';

// Boss GLBs split a single skin by material. The silhouette only needs normals and skinning,
// so omit optional UV sets. SkeletonUtils clones skeletons but keeps the same ordered bones.
export function mergeBossOutline(parts: readonly THREE.Mesh[]): THREE.BufferGeometry | null {
  const first = parts[0];
  if (!(first instanceof THREE.SkinnedMesh) || parts.length < 2) return null;
  const inputs: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    if (
      !(part instanceof THREE.SkinnedMesh) ||
      part.parent !== first.parent ||
      !part.matrix.equals(first.matrix) ||
      !part.bindMatrix.equals(first.bindMatrix) ||
      part.bindMode !== first.bindMode ||
      part.morphTargetInfluences ||
      part.skeleton.bones.length !== first.skeleton.bones.length ||
      !part.skeleton.bones.every(
        (bone, i) =>
          bone === first.skeleton.bones[i] &&
          part.skeleton.boneInverses[i]?.equals(first.skeleton.boneInverses[i] as THREE.Matrix4),
      )
    )
      return null;
    const g = new THREE.BufferGeometry();
    g.setIndex(part.geometry.index);
    for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) {
      const attr = part.geometry.getAttribute(name);
      if (!attr) return null;
      g.setAttribute(name, attr);
    }
    inputs.push(g);
  }
  return mergeGeometries(inputs);
}
