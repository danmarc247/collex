/**
 * The body in the attacks of a boss: a long coil over the rear foot, a blow that starts in the pelvis and lands with the
 * front foot, a dead stop, and a slow way back. Steps and hits are those of the simulation; nothing here moves them.
 */
import { AT, PART, type Pose, type PoseSpec, poseOf, SIZE } from './pose';

/** Places of left and right foot from the middle, in leg lengths: to its left, ahead. */
export type Homes = readonly [number, number, number, number];
export interface Blow {
  readonly coil: Pose;
  readonly blow: Pose;
  readonly stands: Homes;
  readonly lands: Homes;
  /** Steps by which its upper body arrives later. */
  readonly whip?: number;
}

/** In the order of `BOSS_ATTACKS`; the attacks of its Sector use the first. */
export const BLOWS: readonly [Blow, Blow, Blow] = [
  // Sweep: wound up over the right hip, then unwound through the front foot.
  {
    coil: poseOf({
      sink: 0.09,
      ahead: -0.13,
      aside: -0.06,
      hipsP: -4,
      hipsY: -24,
      spineP: -3,
      spineY: -10,
      chestP: -5,
      chestY: -12,
      chestR: 8,
      headP: 4,
      headY: 30,
      rightP: -12,
      rightRise: 14,
      leftP: -42,
      leftElbow: -30,
    }),
    blow: poseOf({
      sink: 0.16,
      ahead: 0.22,
      aside: 0.05,
      hipsP: 12,
      hipsY: 20,
      spineP: 10,
      spineY: 9,
      chestP: 14,
      chestY: 14,
      chestR: -7,
      headP: -20,
      headY: -22,
      rightP: -88,
      rightElbow: 14,
      leftP: 34,
      leftRise: 16,
    }),
    stands: [0.2, 0.06, -0.24, -0.36],
    lands: [0.24, 0.5, -0.24, -0.36],
  },
  // Slam: reared up with both arms over the head, then everything down at once.
  {
    coil: poseOf({
      sink: 0.02,
      ahead: -0.17,
      hipsP: -11,
      spineP: -9,
      chestP: -12,
      headP: 16,
      rightP: -56,
      rightElbow: -18,
      leftP: -132,
      leftRise: 12,
      leftElbow: -34,
    }),
    blow: poseOf({
      sink: 0.27,
      ahead: 0.24,
      hipsP: 24,
      spineP: 16,
      chestP: 18,
      headP: -38,
      rightP: -104,
      rightElbow: 20,
      leftP: -48,
      leftElbow: 10,
    }),
    stands: [0.24, 0.02, -0.25, -0.34],
    lands: [0.27, 0.52, -0.25, -0.34],
  },
  // Summon: folded over itself, then thrown open.
  {
    coil: poseOf({
      sink: 0.17,
      ahead: 0.03,
      hipsP: 16,
      spineP: 13,
      chestP: 17,
      headP: 16,
      rightP: 40,
      rightRise: -8,
      leftP: -34,
      leftRise: -12,
      leftElbow: -46,
    }),
    blow: poseOf({
      sink: 0.05,
      ahead: 0.04,
      hipsP: -6,
      spineP: -9,
      chestP: -17,
      headP: -14,
      rightP: -96,
      rightRise: 66,
      leftP: -14,
      leftRise: 74,
      leftElbow: 12,
    }),
    stands: [0.25, 0.04, -0.25, -0.12],
    lands: [0.3, 0.14, -0.3, -0.14],
  },
];

/** The three attacks as one boss strikes them. Feet, order and length stay. */
export const accented = (a: {
  coil: PoseSpec;
  blow: PoseSpec;
  whip: number;
}): readonly [Blow, Blow, Blow] => {
  const [coil, blow] = [poseOf(a.coil), poseOf(a.blow)];
  const own = (b: Blow): Blow => ({
    ...b,
    coil: b.coil.map((v, i) => v + (coil[i] as number)),
    blow: b.blow.map((v, i) => v + (blow[i] as number)),
    whip: a.whip,
  });
  return [own(BLOWS[0]), own(BLOWS[1]), own(BLOWS[2])];
};

/** Steps before the hit at which each part lets go, and after it at which it arrives: pelvis, spine, chest, arms. */
const LEAVES = [7, 4, 2, 0] as const;
const ARRIVES = [2, 3, 4, 6] as const;
/** Steps before the hit at which the front foot is lifted. */
export const STEPS_IN = 9;
/** Share of the way back in which the body still hangs in the blow, and after which the feet close up again. */
const HANGS = 0.22;
export const CLOSES = 0.5;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** `out` in the coil, `left` steps before the hit of a warning that is `share` over. */
export function coiling(out: Pose, began: Pose, b: Blow, share: number, left: number): void {
  // Most of the way slowly, and it still creeps on when it is there.
  const k = 0.93 * smooth(clamp01(share / 0.8)) + 0.07 * share;
  for (let i = 0; i < SIZE; i++) {
    const from = began[i] as number;
    out[i] = from + ((b.coil[i] as number) - from) * k;
  }
  driving(out, out, b, -left);
}

/** Drives `from` into the blow, `steps` after the hit (before it: negative). It gathers speed until it stops dead. */
export function driving(out: Pose, from: Pose, b: Blow, steps: number): void {
  const whip = b.whip ?? 0;
  for (let i = 0; i < SIZE; i++) {
    const part = PART[i] as 0 | 1 | 2 | 3;
    const leaves = LEAVES[part];
    // Never before the pelvis has arrived.
    const arrives = part < 2 ? ARRIVES[part] : Math.max(ARRIVES[0], ARRIVES[part] + whip);
    const k = clamp01((steps + leaves) / (leaves + arrives)) ** 2;
    const at = from[i] as number;
    out[i] = at + ((b.blow[i] as number) - at) * k;
  }
  // The stop runs back up through the body.
  const since = steps - Math.max(ARRIVES[0], ARRIVES[2] + whip);
  if (since <= 0) return;
  const rings = Math.exp(-since / 5) * Math.sin(since * 0.9);
  out[AT.sink] = (out[AT.sink] as number) + 0.035 * rings;
  out[AT.chestP] = (out[AT.chestP] as number) + 5 * rings;
  out[AT.headP] = (out[AT.headP] as number) + 8 * rings;
}

/** Back from the blow to `rest`, `share` of the way back over. The pelvis rises last. */
export function rising(out: Pose, b: Blow, rest: Pose, share: number): void {
  for (let i = 0; i < SIZE; i++) {
    const late = PART[i] === 0 ? 0.12 : PART[i] === 3 ? 0 : 0.06;
    const k = smooth(clamp01((share - HANGS - late) / (1 - HANGS - late)));
    const from = b.blow[i] as number;
    out[i] = from + ((rest[i] as number) - from) * k;
  }
}
