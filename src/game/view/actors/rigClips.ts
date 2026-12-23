import * as THREE from 'three/webgpu';

/** Build once per skeleton. A missing normal-blend track contributes the original bone
 * scale during a fade, just like a constant track at the bind scale. Keep the shared
 * source clips intact for costumes whose bind transforms differ. */
export function rigClips(
  clips: readonly THREE.AnimationClip[],
  bones: readonly THREE.Bone[],
  unused?: ReadonlySet<string>,
  inPlaceDodges = false,
) {
  const identity = new Set<string>();
  for (const { name, scale } of bones) {
    if (name && scale.x === 1 && scale.y === 1 && scale.z === 1) identity.add(`${name}.scale`);
  }
  const result = new Map<string, THREE.AnimationClip>();
  for (const clip of clips) {
    const tracks = clip.tracks.filter(
      (track) =>
        clip.blendMode !== THREE.NormalAnimationBlendMode ||
        (!unused?.has(track.name) &&
          (!identity.has(track.name) ||
            track.getValueSize() !== 3 ||
            !track.values.every((value) => value === 1))),
    );
    const dodge = inPlaceDodges && clip.name.startsWith('Dodge_');
    if (dodge) {
      for (const [index, track] of tracks.entries()) {
        if (track.name !== 'root.position' && track.name !== 'hips.position') continue;
        // Both tracks carry baked horizontal displacement. Keep the vertical pose
        // and starting offset through the fade back to locomotion.
        const fixed = track.clone();
        for (let i = 3; i < fixed.values.length; i += 3) {
          fixed.values[i] = fixed.values[0] ?? 0;
          fixed.values[i + 2] = fixed.values[2] ?? 0;
        }
        tracks[index] = fixed;
      }
    }
    if (!dodge && tracks.length === clip.tracks.length) {
      result.set(clip.name, clip);
    } else {
      const compact = new THREE.AnimationClip(clip.name, clip.duration, tracks);
      compact.userData = clip.userData;
      result.set(clip.name, compact);
    }
  }
  return result;
}

// KayKit exports authoring controls alongside baked deform animation. Drop a
// control only when its entire subtree is unweighted and contains no sockets.
const CONTROL = /^(?:(?:knee|heel|elbow|hand)IK|IK-(?:foot|toe)|control-(?:toe|heel|foot)-roll)[lr]$/;

export function unusedCrowdControls(
  bones: readonly THREE.Bone[],
  indices: Uint16Array,
  weights: Float32Array,
): Set<string> {
  const weighted = new Set<number>();
  for (let i = 0; i < weights.length; i++) {
    if (weights[i] !== 0) weighted.add(indices[i] as number);
  }
  const candidates = new Set<THREE.Object3D>();
  for (const [i, bone] of bones.entries()) {
    if (!weighted.has(i) && CONTROL.test(bone.name)) candidates.add(bone);
  }
  const unused = (node: THREE.Object3D): boolean => candidates.has(node) && node.children.every(unused);
  const omit = new Set<string>();
  for (const node of candidates) {
    if (!unused(node)) continue;
    for (const property of ['position', 'quaternion', 'scale']) omit.add(`${node.name}.${property}`);
  }
  return omit;
}
