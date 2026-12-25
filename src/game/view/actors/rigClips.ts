import * as THREE from 'three/webgpu';

const BIND_POS_EPS = 1e-5;

function isConstantBindPos(track: THREE.KeyframeTrack, pos: THREE.Vector3): boolean {
  if (track.getValueSize() !== 3) return false;
  const v = track.values;
  for (let i = 0; i < v.length; i += 3) {
    if (
      Math.abs((v[i] as number) - pos.x) > BIND_POS_EPS ||
      Math.abs((v[i + 1] as number) - pos.y) > BIND_POS_EPS ||
      Math.abs((v[i + 2] as number) - pos.z) > BIND_POS_EPS
    ) {
      return false;
    }
  }
  return true;
}

/** Build once per skeleton. A missing normal-blend track contributes the original bone
 * scale/position during a fade, just like a constant track at the bind transform. Keep the shared
 * source clips intact for costumes whose bind transforms differ. */
export function rigClips(
  clips: readonly THREE.AnimationClip[],
  bones: readonly THREE.Bone[],
  unused?: ReadonlySet<string>,
  inPlaceDodges = false,
  stripBindPositions = false,
) {
  const identity = new Set<string>();
  const bindPos = stripBindPositions ? new Map<string, THREE.Vector3>() : null;
  for (const { name, scale, position } of bones) {
    if (!name) continue;
    if (scale.x === 1 && scale.y === 1 && scale.z === 1) identity.add(`${name}.scale`);
    if (bindPos) bindPos.set(`${name}.position`, position);
  }
  const result = new Map<string, THREE.AnimationClip>();
  for (const clip of clips) {
    const tracks = clip.tracks.filter((track) => {
      if (clip.blendMode !== THREE.NormalAnimationBlendMode) return true;
      if (unused?.has(track.name)) return false;
      if (
        identity.has(track.name) &&
        track.getValueSize() === 3 &&
        track.values.every((value) => value === 1)
      ) {
        return false;
      }
      if (bindPos) {
        const bp = bindPos.get(track.name);
        if (bp && isConstantBindPos(track, bp)) return false;
      }
      return true;
    });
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

/** Leaf bones never read by crowd chassis, forged kits, or right-hand weapon sockets. */
const CROWD_LEAF = /^(?:wrist\.?l|hand\.?l|handslot\.?l|toes\.?[lr])$/i;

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

/** Returns animation track names for unused crowd leaf bones (left wrist/hand/socket and toes). */
export function unusedCrowdLeaves(bones: readonly THREE.Bone[]): Set<string> {
  const omit = new Set<string>();
  for (const bone of bones) {
    if (!CROWD_LEAF.test(bone.name)) continue;
    for (const property of ['position', 'quaternion', 'scale']) omit.add(`${bone.name}.${property}`);
  }
  return omit;
}

/** Returns bone names that can be detached from cloned crowd rigs to shrink `updateMatrixWorld(true)`. */
export function prunableCrowdBoneNames(
  bones: readonly THREE.Bone[],
  indices: Uint16Array,
  weights: Float32Array,
  includeLeaves = false,
): Set<string> {
  const names = new Set<string>();
  for (const track of unusedCrowdControls(bones, indices, weights)) {
    const dot = track.lastIndexOf('.');
    if (dot > 0) names.add(track.slice(0, dot));
  }
  if (includeLeaves) {
    for (const bone of bones) {
      if (CROWD_LEAF.test(bone.name)) names.add(bone.name);
    }
  }
  return names;
}
