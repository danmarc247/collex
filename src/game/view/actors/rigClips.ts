import * as THREE from 'three/webgpu';

/** Build once per skeleton. A missing normal-blend track contributes the original bone
 * scale during a fade, just like a constant track at the bind scale. Keep the shared
 * source clips intact for costumes whose bind transforms differ. */
export function rigClips(clips: readonly THREE.AnimationClip[], bones: readonly THREE.Bone[]) {
  const identity = new Set<string>();
  for (const { name, scale } of bones) {
    if (name && scale.x === 1 && scale.y === 1 && scale.z === 1) identity.add(`${name}.scale`);
  }
  const result = new Map<string, THREE.AnimationClip>();
  for (const clip of clips) {
    const tracks = clip.tracks.filter(
      (track) =>
        clip.blendMode !== THREE.NormalAnimationBlendMode ||
        !identity.has(track.name) ||
        track.getValueSize() !== 3 ||
        !track.values.every((value) => value === 1),
    );
    if (tracks.length === clip.tracks.length) {
      result.set(clip.name, clip);
    } else {
      const compact = new THREE.AnimationClip(clip.name, clip.duration, tracks);
      compact.userData = clip.userData;
      result.set(clip.name, compact);
    }
  }
  return result;
}
