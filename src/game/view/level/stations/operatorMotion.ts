/**
 * What an operator at a station does, as plain numbers: when it works, where its hands go and how it
 * bends. Pure functions of the time, so a figure that was out of view continues in the right place.
 *
 * Lengths are metres in the space of the figure: +x its left, +y up, +z ahead. Angles are radians.
 */
import { hash01 } from '../../fx/shared';

/** check: compares two pads. patch: plugs a probe in and out. type: taps on a tablet.
 * stamp: stamps a ledger page by page. */
export type OperatorTask = 'check' | 'patch' | 'type' | 'stamp';

export const OPERATOR_MOTION = {
  /** Seconds of one round of work and rest, and the share of it that is work. */
  round: [15, 21],
  working: 0.72,
  /** Seconds between rest and work, and to stop working when the player comes. */
  change: 0.8,
  /** The player is noticed within this distance and forgotten beyond the second one. */
  notice: 4.5,
  forget: 5.2,
  /** How fast body and head turn, per second, and how far the head turns against the body. */
  turnRate: 4,
  headTurn: 1.1,
  /** Towards the station while working. At rest and with reduced motion the figure stands as built. */
  workYaw: 1.05,
} as const;

export interface OperatorPose {
  /** Bend forward and turn of the spine and chest. */
  bend: number;
  twist: number;
  /** Head down and to the side. */
  nod: number;
  look: number;
  /** Shift of each hand from where the figure holds it. */
  readonly left: { x: number; y: number; z: number };
  readonly right: { x: number; y: number; z: number };
}

export const createOperatorPose = (): OperatorPose => ({
  bend: 0,
  twist: 0,
  nod: 0,
  look: 0,
  left: { x: 0, y: 0, z: 0 },
  right: { x: 0, y: 0, z: 0 },
});

const TAU = Math.PI * 2;
const fract = (x: number) => x - Math.floor(x);
const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Seconds one operator is ahead of another. Two at the same outpost are never close to each other. */
export const operatorPhase = (seed: number, index: number): number =>
  index * 6.1 + hash01(seed * 31 + index) * 3;

/** 1 while it works, 0 while it rests, with a soft change between the two. */
export function workShare(time: number, phase: number): number {
  const { round, working, change } = OPERATOR_MOTION;
  const length = round[0] + (round[1] - round[0]) * hash01(Math.round(phase * 1000));
  const at = fract((time + phase) / length) * length;
  const until = length * working;
  return ease(at / change) * (1 - ease((at - until) / change));
}

/** 0 to 1 and back within `length` seconds: out fast, a pause there, and back. */
const reach = (time: number, length: number): number => {
  const t = fract(time / length);
  return ease(t / 0.22) * (1 - ease((t - 0.55) / 0.25));
};

const POSES: Record<OperatorTask, (t: number, out: OperatorPose) => void> = {
  check(t, out) {
    // Reads the left pad, then the right one, and lifts the one it reads.
    const side = ease(0.5 + 0.9 * Math.sin((t * TAU) / 5.2));
    out.bend = 0.1 + Math.sin(t * 1.3) * 0.015;
    out.twist = (side - 0.5) * 0.24;
    out.nod = 0.3 + Math.sin(t * 2.1) * 0.03;
    out.look = (side - 0.5) * 0.7;
    out.left.y = side * 0.11;
    out.left.z = side * -0.03;
    out.right.y = (1 - side) * 0.13;
    out.right.x = (1 - side) * 0.03;
  },
  patch(t, out) {
    // Plugs in, holds, pulls out, and takes the next socket a hand's width further.
    const plug = reach(t, 2.6);
    const socket = Math.sin(Math.floor(t / 2.6) * 2.4);
    const before = Math.sin((Math.floor(t / 2.6) - 1) * 2.4);
    const at = before + (socket - before) * ease(fract(t / 2.6) / 0.22);
    out.bend = 0.16 + plug * 0.07;
    out.twist = 0.06 + plug * 0.1;
    out.nod = 0.22 + plug * 0.06;
    out.look = -0.12 + at * 0.12;
    out.right.x = at * 0.05;
    out.right.y = -0.09 + at * 0.04 - plug * 0.05;
    out.right.z = plug * 0.09;
    out.left.x = 0.04;
    out.left.y = 0.03 + Math.sin(t * 1.7) * 0.012;
    out.left.z = 0.06 + plug * 0.03;
  },
  type(t, out) {
    // Bursts of taps with short stops to read; the hand wanders over the tablet.
    const burst = ease(0.5 + 2.2 * Math.sin((t * TAU) / 4.3));
    out.bend = 0.09;
    out.twist = 0.08;
    out.nod = 0.26 + (1 - burst) * 0.07 + Math.sin(t * 1.4) * 0.015;
    out.look = 0.14 + Math.sin(t * 0.9) * 0.06;
    out.left.y = Math.sin(t * 1.1) * 0.012;
    // The right arm hangs at the side in the model: up to the edge of the tablet.
    out.right.x = 0.25 + Math.sin(t * 2.2) * 0.035;
    out.right.y = 0.36 + burst * Math.sin(t * TAU * 2.1) * 0.022;
    out.right.z = 0.26 + Math.cos(t * 1.7) * 0.02;
  },
  stamp(t, out) {
    // Looks for the line, brings the stamp down, holds it there and lifts it again.
    const press = reach(t, 2.9);
    const line = Math.sin(Math.floor(t / 2.9) * 1.9);
    const before = Math.sin((Math.floor(t / 2.9) - 1) * 1.9);
    const at = before + (line - before) * ease(fract(t / 2.9) / 0.2);
    out.bend = 0.07 + press * 0.05;
    out.twist = 0.05;
    out.nod = 0.27 + press * 0.05;
    out.look = 0.06 + at * 0.08;
    out.left.y = 0.01 + press * -0.012;
    // The right arm hangs at the side in the model, with the stamp in its hand.
    out.right.x = 0.17 + at * 0.04;
    out.right.y = 0.47 - press * 0.085;
    out.right.z = 0.24 + at * 0.02;
  },
};

/** Writes the pose of `task` at `time` seconds into `out`. */
export function operatorPose(task: OperatorTask, time: number, out: OperatorPose): OperatorPose {
  POSES[task](time, out);
  return out;
}
