/**
 * How each role stands, moves, winds up, strikes, is hit and falls. Only looks: the simulation decides when.
 * Angles in degrees, lengths in skeleton units (the figure is 2.17 high). The heavy arm is written on the right.
 * What the numbers mean: pose.ts. A change here is a change of feel and needs pictures from low and from the
 * game camera.
 */
import { type Attack, type AttackSpec, attackOf } from './attack';
import type { StepStyle } from './footwork';
import { AT, type PerPart, type Pose, type PoseSpec, poseOf } from './pose';
import type { Twitch } from './rhythm';

export interface StanceSheet {
  /** Asleep on its feet. */
  readonly dormant: Pose;
  readonly idle: Pose;
  /** The same guard with the weight on the other leg. */
  readonly poise: Pose;
  readonly move: Pose;
  /** It takes them in turn: never the same twice. */
  readonly attacks: readonly Attack[];
  readonly hurt: Pose;
  readonly fall: Pose;
  /** Seconds in which it finds back into its stance. */
  /** Seconds it keeps a guard at least, how far it goes over into the other one, and degrees it breathes. */
  readonly shifts: readonly [number, number, number];
  readonly settle: number;
  /** Against that, how fast each part answers. */
  readonly rate: PerPart;
  /** With each step the hips go over the foot that carries: to the side, and degrees they tip. */
  readonly weight: readonly [number, number];
  /** The same for walking, where it differs, and skeleton units the hips sag as a foot lands. */
  readonly tread?: readonly [number, number, number];
  /** Share of the wind-up in which it gets into its coil; then it holds dead still. */
  readonly coiled: number;
  readonly twitch: Twitch;
  /** Degrees: head to the side, head tipped, chest turned, arms lifted. */
  readonly jerk: readonly [number, number, number, number];
  readonly walk: StepStyle;
  /** With each step, degrees: chest turns, shoulders roll, chest jolts as a foot lands; and arms swing, as a share. */
  readonly step: readonly [number, number, number, number];
  /** How suddenly a step passes from one side to the other, 0 to 1. */
  readonly hard: number;
  /** Furthest the head follows the player, degrees to a side. */
  readonly gaze: number;
  /** Seconds the body trails behind the head when it turns, and the most it may, degrees. */
  readonly late: readonly [number, number];
}

/** The body turned the other way over the other leg. The feet stay, and so does the hand that is lower. */
function otherGuard(idle: Pose, by: number): Pose {
  const p = idle.slice();
  const add = (at: number, d: number) => {
    p[at] = (p[at] as number) + d * by;
  };
  for (const at of [AT.hipsY, AT.spineY, AT.chestY]) add(at, -1.9 * (idle[at] as number));
  add(AT.hipsR, 5);
  add(AT.chestR, -0.65 * (idle[AT.chestR] as number));
  add(AT.chestP, -3);
  add(AT.headR, 20);
  add(AT.aside, 0.09);
  add(AT.ahead, 0.05);
  add(AT.sink, 0.02);
  add(AT.rfZ, 0.5);
  add(AT.rfY, -0.12);
  add(AT.lfY, 0.1);
  add(AT.luZ, -0.35);
  return p;
}

export const sheet = (
  s: Omit<StanceSheet, 'dormant' | 'idle' | 'poise' | 'move' | 'attacks' | 'hurt' | 'fall'> & {
    dormant: PoseSpec;
    idle: PoseSpec;
    move: PoseSpec;
    attacks: readonly AttackSpec[];
    hurt: PoseSpec;
    fall: PoseSpec;
  },
): StanceSheet => ({
  ...s,
  dormant: poseOf(s.dormant),
  idle: poseOf(s.idle),
  poise: otherGuard(poseOf(s.idle), s.shifts[1]),
  move: poseOf(s.move),
  attacks: s.attacks.map((a) => attackOf(poseOf(s.idle), a)),
  hurt: poseOf(s.hurt),
  fall: poseOf(s.fall),
});
