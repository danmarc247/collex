/**
 * The course of an attack: a move the wrong way, the coil, a hold that tightens, the blow, its follow-through past the
 * target, and the way back with the weight first. Everything hangs on the step of the simulation, so nothing here can come
 * early or late. Pure.
 */
import { AT, blank, mix, mixInTurn, type PerPart, type Pose, type PoseSpec, poseOf } from './pose';
import { strikeInto } from './rhythm';
import type { Tempo } from './tempo';

export interface AttackSpec {
  readonly coil: PoseSpec;
  readonly blow: PoseSpec;
  /** Where the blow carries it. */
  readonly after: PoseSpec;
}
export interface Attack {
  /** The coil, and the coil drawn tight. */
  readonly coil: Pose;
  readonly tight: Pose;
  readonly blow: Pose;
  readonly after: Pose;
}
export interface Times {
  readonly windup: number;
  readonly active: number;
  readonly recover: number;
}

/** Share of the wind-up in which it moves the wrong way, and how far, against the way to the coil. */
const GATHER = [0.18, -0.32, 0.08] as const;
/** While it waits for the blow the weight goes on down and back. */
const LOADS = { sink: 0.9, ahead: -0.7 } as const;
/** Share of the recovery in which the blow runs out. */
const RUNS_OUT = 0.2;
/** In a blow the hips go first and the claws last; the eyes stay on the target. */
const WHIP: PerPart = { hips: 0, spine: 0.06, chest: 0.12, head: 0.2, upper: 0.14, fore: 0.24 };
const BACK: PerPart = { hips: 0, spine: 0.12, chest: 0.24, head: 0.06, upper: 0.32, fore: 0.44 };

export function attackOf(idle: Pose, s: AttackSpec): Attack {
  const coil = poseOf(s.coil);
  const tight = mix(blank(), idle, coil, 2);
  tight[AT.sink] = (coil[AT.sink] as number) + LOADS.sink;
  tight[AT.ahead] = (coil[AT.ahead] as number) + LOADS.ahead;
  for (const at of [AT.wide, AT.split]) tight[at] = coil[at] as number;
  const blow = poseOf(s.blow);
  return { coil, tight, blow, after: poseOf(s.after) };
}

const strike = (u: number) => strikeInto(u, 0.7);
/** The move the wrong way, out of the guard it happens to be in. */
const gather = blank();
const run = (u: number) => strikeInto(u, 1);

/** `x`: share of the wind-up. `coiled`: share at which the coil is in place. */
export function windUp(out: Pose, began: Pose, a: Attack, x: number, coiled: number, by: Tempo): void {
  const ready = Math.min(0.52, coiled * by.takes);
  const first = Math.min(GATHER[0], ready * 0.4);
  if (x < ready) {
    mix(gather, began, a.coil, GATHER[1]);
    gather[AT.sink] = (began[AT.sink] as number) + GATHER[2];
    // The feet do not shuffle for it.
    for (const at of [AT.wide, AT.split]) gather[at] = began[at] as number;
  }
  if (x < first) mixInTurn(out, began, gather, x / first, by.late, run);
  else if (x < ready) mixInTurn(out, gather, a.coil, (x - first) / (ready - first), by.late, by.coil);
  else mix(out, a.coil, a.tight, by.creep * ((x - ready) / (1 - ready)));
}

export function strikeAt(out: Pose, began: Pose, a: Attack, steps: number, t: Times): void {
  mixInTurn(out, began, a.blow, Math.min(1, (steps + 1) / Math.max(1, t.active)), WHIP, strike);
}

export function recoverFrom(out: Pose, a: Attack, idle: Pose, steps: number, t: Times, by: Tempo): void {
  const x = Math.min(1, steps / Math.max(1, t.recover));
  if (x < RUNS_OUT) mixInTurn(out, a.blow, a.after, x / RUNS_OUT, WHIP, run);
  else if (x < by.stays) out.set(a.after);
  else mixInTurn(out, a.after, idle, (x - by.stays) / (1 - by.stays), BACK, by.back);
}
