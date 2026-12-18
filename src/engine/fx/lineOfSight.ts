/**
 * Line-of-sight fade: how much a fragment stands between the camera and what it looks at.
 *
 * The distance from the fragment to the segment camera -> focus decides the fade: 1 inside
 * `inner` metres, 0 beyond `outer`. Fragments beyond the focus (behind the player as seen from
 * the camera) never fade. Combine with `ditherKeep` for occluder cut-outs on walls.
 */
import { clamp, dot, float, length, smoothstep, step } from 'three/tsl';
import type { FloatNode, Vec3Node } from './tsl';

export function lineOfSightFade(
  fragment: Vec3Node,
  camera: Vec3Node,
  focus: Vec3Node,
  inner: number,
  outer: number,
): FloatNode {
  const seg = focus.sub(camera);
  const len2 = dot(seg, seg).max(1e-4);
  const t = clamp(dot(fragment.sub(camera), seg).div(len2), 0, 1);
  const closest = camera.add(seg.mul(t));
  const d = length(fragment.sub(closest));
  const inTube = smoothstep(float(outer), float(inner), d);
  // Only fragments in front of the focus, with a short ramp near it.
  const before = float(1).sub(step(float(0.985), t));
  return inTube.mul(before);
}
