/** The pose a boss takes in its entrance: places in its own clips over time, with a wind-up, a hit and a settling. */
import type { PosePart } from '../../contracts';
import type { BossClip } from '../../view/actors/bossMotion';

export interface PosePlace {
  readonly clip: BossClip;
  /** Place in the clip, 0 to 1. */
  readonly share: number;
}
export interface PoseKey extends PosePlace {
  /** Seconds after the start of the entrance. */
  readonly at: number;
  /** Hips and legs, when they come from another place than the upper body. */
  readonly legs?: PosePlace;
}
export type Pose = readonly PoseKey[];

function half(name: PosePart['half'], from: PosePlace, to: PosePlace, u: number): PosePart[] {
  const part = (place: PosePlace, share: number, weight: number) => ({
    clip: place.clip,
    half: name,
    share,
    weight,
  });
  if (from.clip === to.clip) return [part(from, from.share + (to.share - from.share) * u, 1)];
  return [part(from, from.share, 1 - u), part(to, to.share, u)].filter((p) => p.weight > 0);
}

/**
 * Between two keys the way starts slowly and is fastest just before the later key, as a weight falls; after the
 * hit it starts fast and dies out. Places in the same clip are joined through that clip, others are mixed.
 */
export function poseAt(pose: Pose, time: number, impact = 1.15): PosePart[] {
  const next = pose.findIndex((key) => key.at > time);
  const to = pose[next < 0 ? pose.length - 1 : next] as PoseKey;
  const from = pose[next < 0 ? pose.length - 1 : Math.max(0, next - 1)] as PoseKey;
  const u = to.at > from.at ? (time - from.at) / (to.at - from.at) : 0;
  const eased = to.at <= impact ? u * u * (1.6 - 0.6 * u) : 1 - (1 - u) ** 3;
  return [...half('legs', from.legs ?? from, to.legs ?? to, eased), ...half('upper', from, to, eased)];
}
