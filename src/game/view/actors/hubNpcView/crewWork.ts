/**
 * What the walking crew does while it stands, as plain numbers over time. Every loop starts at rest at 0, so that it
 * can be faded in at any moment. Metres and radians in the space of the figure: +x its left, +y up, +z ahead.
 */
import type { HubCrewId } from '../../../../sim/npc/crewCast';

export interface CrewPose {
  /** Bend forward and turn of everything above the hips. */
  bend: number;
  twist: number;
  /** Head down and to its left. */
  nod: number;
  look: number;
  /** Height the gear is lifted by. */
  lift: number;
  /** Shift of each hand from where the figure holds it. */
  readonly left: { x: number; y: number; z: number };
  readonly right: { x: number; y: number; z: number };
}

export const createCrewPose = (): CrewPose => ({
  bend: 0,
  twist: 0,
  nod: 0,
  look: 0,
  lift: 0,
  left: { x: 0, y: 0, z: 0 },
  right: { x: 0, y: 0, z: 0 },
});

const TAU = Math.PI * 2;
const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
/** Rises from `a` to `b`, holds, and falls from `c` to `d`. */
const hold = (t: number, a: number, b: number, c: number, d: number) =>
  ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));

function still(out: CrewPose): void {
  out.bend = 0;
  out.twist = 0;
  out.nod = 0;
  out.look = 0;
  out.lift = 0;
  for (const hand of [out.left, out.right]) {
    hand.x = 0;
    hand.y = 0;
    hand.z = 0;
  }
}

const WORK: Readonly<Record<HubCrewId, (t: number, out: CrewPose) => void>> = {
  sump_sweeper(t, out) {
    // Long strokes with the whole trunk. The mouth of the lance is pushed out at the turn and drawn in between.
    const begin = ease(t / 0.8);
    const stroke = Math.sin((t * TAU) / 2.9);
    out.bend = 0.13 * begin;
    out.twist = 0.32 * stroke;
    out.nod = 0.16 * begin;
    out.look = 0.12 * stroke;
    out.right.x = 0.1 * stroke;
    out.right.z = 0.07 * begin * (0.5 - 0.5 * Math.cos((2 * t * TAU) / 2.9));
    out.left.z = 0.05 * begin;
  },
  crate_courier(t, out) {
    // Sinks a little, heaves the load up against the chest, lets it settle, waits.
    const at = t % 4.6;
    const sink = hold(at, 0.3, 0.75, 0.8, 1.15);
    const up = hold(at, 0.8, 1.2, 1.9, 3.1);
    out.bend = 0.14 * sink - 0.09 * up;
    out.twist = 0.1 * hold(at, 0.9, 1.4, 2.2, 3.2);
    out.nod = 0.2 * sink;
    out.lift = -0.03 * sink + 0.075 * up;
  },
  offshift_runner(t, out) {
    // The left wrist comes up in front of the chest and is read; a glance around before the next time.
    const at = t % 5.6;
    const up = hold(at, 0.2, 0.9, 2.9, 3.6);
    const around = hold(at, 3.7, 4.2, 4.6, 5.3);
    out.bend = 0.05 * up;
    out.twist = -0.12 * up;
    out.left.x = -0.14 * up;
    out.left.y = (0.29 + 0.012 * Math.sin(t * 5)) * up;
    out.left.z = 0.25 * up;
    out.nod = 0.34 * up;
    out.look = 0.3 * up - 0.5 * around;
  },
  pell(t, out) {
    // Looks over the shoulder at the vessels, then takes the weight of the harness off with one hand.
    const at = t % 6.4;
    const back = hold(at, 0.3, 1, 2.2, 2.9);
    const tug = hold(at, 3, 3.6, 4.4, 5.1);
    out.twist = -0.2 * back;
    out.look = -0.75 * back;
    out.nod = -0.12 * back + 0.18 * tug;
    out.bend = 0.06 * tug;
    out.left.x = -0.09 * tug;
    out.left.y = 0.25 * tug;
    out.left.z = 0.13 * tug;
  },
  solis(t, out) {
    // Holds still under the lens and reads upwards, one hand near its ring.
    const at = t % 6.8;
    const up = hold(at, 0.3, 1.1, 3.8, 4.7);
    out.bend = -0.06 * up;
    out.nod = -0.3 * up;
    out.look = 0.16 * up * Math.sin(t * 1.3);
    out.left.y = 0.27 * up;
    out.left.z = 0.16 * up;
    out.twist = 0.08 * up;
  },
  kroll(t, out) {
    // Turns the ears slowly from side to side in stops, and sets the sounding rod down once in each round.
    const at = t % 7.2;
    const one = hold(at, 0.3, 1.2, 2.4, 3.2);
    const two = hold(at, 3.4, 4.3, 5.6, 6.6);
    out.look = 0.62 * one - 0.62 * two;
    out.twist = 0.12 * one - 0.12 * two;
    out.nod = 0.1 * (one + two);
    out.right.y = 0.07 * hold(at, 1.5, 1.9, 2, 2.2);
    out.right.z = 0.05 * (one + two);
  },
};

/** Writes what `id` does `time` seconds after it began into `out`. */
export function crewWork(id: HubCrewId, time: number, out: CrewPose): CrewPose {
  still(out);
  WORK[id](Math.max(0, time), out);
  return out;
}
