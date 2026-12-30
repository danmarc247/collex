/**
 * Shared types and builder for death fall tracks. Angles as in ../../stance/pose.ts, written for a fall
 * that turns to the left; the other side is the mirror image. Lengths in skeleton units.
 */
import { type Pose, type PoseSpec, poseOf } from '../../stance/pose';

export interface Key {
  readonly at: number;
  readonly how: 'snap' | 'drop' | 'even';
  readonly pose: Pose;
  /** Right foot, then left: place of the ankle (to the left, up, ahead) and toe down in degrees. */
  readonly feet: Float32Array;
  /** Share of the way that the body is thrown, height over the floor, turn of the whole body in degrees. */
  readonly way: number;
  readonly lift: number;
  readonly turn: number;
}

type Foot = readonly [number, number, number, number];
export type KeySpec = [
  at: number,
  how: Key['how'],
  pose: PoseSpec,
  right: Foot,
  left: Foot,
  way?: number,
  lift?: number,
  turn?: number,
];

export interface Track {
  readonly keys: readonly Key[];
  /** Steps at which something heavy meets the floor. */
  readonly lands: readonly number[];
  /** Steps of the last twitch: when it starts and how long it takes. */
  readonly twitch: readonly [number, number];
}

const RAD = Math.PI / 180;

export const track = (
  lands: readonly number[],
  twitch: readonly [number, number],
  ...keys: readonly KeySpec[]
): Track => ({
  lands,
  twitch,
  keys: keys.map(([at, how, pose, r, l, way = 0, lift = 0, turn = 0]) => ({
    at,
    how,
    pose: poseOf(pose),
    feet: Float32Array.from([r[0], r[1], r[2], r[3] * RAD, l[0], l[1], l[2], l[3] * RAD]),
    way,
    lift,
    turn,
  })),
});
