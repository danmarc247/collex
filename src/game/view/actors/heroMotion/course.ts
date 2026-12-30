/**
 * The course of an attack over the steps of the simulation. Time runs from 0 to 1 in the wind-up, to 2 while the blow is
 * active and to 3 in the recovery, whatever the attack speed; at 1 the weapon is where the hit lands. Pure.
 */
import { AT, PART_OF, type PerPart, type Pose, type PoseSpec, poseOf, SIZE } from './pose';

export interface Key {
  readonly at: number;
  readonly pose: PoseSpec;
  /** Places of the feet from here on: right x, z, left x, z. */
  readonly feet?: Feet;
}
export type Feet = readonly [number, number, number, number];
export interface Course {
  readonly times: readonly number[];
  readonly poses: readonly Pose[];
  readonly feet: readonly (Feet | null)[];
}

/** Every key says only what differs from the one before it. */
export function courseOf(start: Pose, keys: readonly Key[]): Course {
  const poses: Pose[] = [];
  let last = start;
  for (const k of keys) {
    last = poseOf(k.pose, last);
    poses.push(last);
  }
  return { times: keys.map((k) => k.at), poses, feet: keys.map((k) => k.feet ?? null) };
}

/** Steps by which a part is ahead of the weapon: the blow comes out of the floor. */
export const LEADS: PerPart = { hips: 1.6, chest: 0.8, head: 1.2, arms: 0 };

export function phaseAt(steps: number, windup: number, active: number, recover: number): number {
  if (steps <= windup) return steps / windup;
  if (steps <= windup + active) return 1 + (steps - windup) / active;
  return 2 + Math.min(1, (steps - windup - active) / recover);
}

const slope = (a: number, b: number, c: number, ta: number, tb: number, tc: number): number => {
  const l = (b - a) / (tb - ta);
  const r = (c - b) / (tc - tb);
  // No overshoot at a turning point: the hold before a blow stays a hold.
  if (l * r <= 0) return 0;
  const m = (l * (tc - tb) + r * (tb - ta)) / (tc - ta);
  return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(l), 3 * Math.abs(r));
};

/**
 * Writes the pose at `steps`. `began`: the pose it was in, at step 0. The first move is quick, so that the key press shows
 * in the next picture.
 */
export function follow(
  out: Pose,
  course: Course,
  began: Pose,
  steps: number,
  length: readonly [number, number, number],
): void {
  const { times, poses } = course;
  const n = times.length;
  for (let i = 0; i < SIZE; i++) {
    const lead = LEADS[PART_OF[i] as keyof PerPart] * Math.min(1, steps / 4);
    const t = phaseAt(steps + lead, ...length);
    let k = 0;
    while (k < n && t > (times[k] as number)) k++;
    if (k === n) {
      out[i] = (poses[n - 1] as Pose)[i] as number;
      continue;
    }
    const time = (j: number) => (j < 0 ? 0 : (times[j] as number));
    const value = (j: number) => (j < 0 ? began[i] : (poses[j] as Pose)[i]) as number;
    const [t0, t1] = [time(k - 1), time(k)];
    const [a, b] = [value(k - 1), value(k)];
    const h = t1 - t0;
    const m0 = k === 0 ? (2.6 * (b - a)) / h : slope(value(k - 2), a, b, time(k - 2), t0, t1);
    const m1 = k === n - 1 ? 0 : slope(a, b, value(k + 1), t0, t1, time(k + 1));
    const u = (t - t0) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    out[i] =
      (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * m1;
  }
}

/** The places of the feet that hold at `t`, or null for those of the guard. */
export function feetAt(course: Course, t: number): Feet | null {
  let feet: Feet | null = null;
  for (let k = 0; k < course.times.length; k++) {
    const from = k ? (course.times[k - 1] as number) : 0;
    if (t < from) break;
    feet = course.feet[k] ?? feet;
  }
  return feet;
}

/** Yaw of the shaft without whole turns, for tests. */
export const shaftYaw = (p: Pose) => p[AT.shaftY] as number;
