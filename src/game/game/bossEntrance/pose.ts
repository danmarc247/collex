/** The pose a boss takes in its entrance: places in its own clips over time, with a wind-up, a hit and a settling. */
import type { BossClip } from '../../view/actors/bossMotion';

export interface PoseKey {
  /** Seconds after the start of the entrance. */
  readonly at: number;
  readonly clip: BossClip;
  /** Place in the clip, 0 to 1. */
  readonly share: number;
}
export type Pose = readonly PoseKey[];

export interface PosePlace {
  clip: BossClip;
  share: number;
}

/**
 * Between two keys of one clip the way starts slowly and is fastest just before the later key, as a weight
 * falls; after the hit it starts fast and dies out. A key of another clip takes over at its own time.
 */
export function poseAt(pose: Pose, time: number, impact = 1.15): PosePlace {
  let from = pose[0] as PoseKey;
  let to = from;
  for (const key of pose) {
    if (key.at > time) {
      to = key;
      break;
    }
    from = key;
    to = key;
  }
  if (to === from || to.clip !== from.clip) return { clip: from.clip, share: from.share };
  const u = (time - from.at) / (to.at - from.at);
  const eased = to.at <= impact ? u * u * (1.6 - 0.6 * u) : 1 - (1 - u) ** 3;
  return { clip: from.clip, share: from.share + (to.share - from.share) * eased };
}
