/**
 * How the named bodies without legs hang in the air, each by its build (their makers: scripts/blender/figures_drones.py).
 * A body turns about the point it hangs from, so weight below that point swings. Only looks: the simulation says when.
 * What happens to them after a hit and in death: ../reactions/feel.ts.
 */
import type { DroneTilt } from './droneTilt';

/** A pose of such a body. Radians: nose down, tipped to its right, turned to its left; metres; `open` 0 to 1 and past it. */
export type Hung = Required<Pick<DroneTilt, 'pitch' | 'roll' | 'lift' | 'yaw' | 'open'>>;

export interface Flier {
  /** Waiting and on its way: `t` seconds, `goes` 0 to 1 is its speed. */
  hang(out: Hung, t: number, seed: number, goes: number): void;
  /** Metres above its middle of the point it turns about. */
  readonly pivot: number;
  /** Against the usual lean into its way: ahead, to a side. */
  readonly leans: readonly [number, number];
  /** Drawn back, the blow, and where it runs out. It takes them in turn. */
  readonly attacks: readonly { readonly coil: Hung; readonly blow: Hung; readonly after: Hung }[];
  readonly hurt: Hung;
  /** What a loose part does as the body opens: metres or radians along its own axis. */
  limb(axisY: number, speed: number, open: number): number;
}

const TAU = Math.PI * 2;
const fract = (x: number) => x - Math.floor(x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const pose = (pitch: number, roll: number, lift: number, yaw = 0, open = 0): Hung => ({
  pitch,
  roll,
  lift,
  yaw,
  open,
});
/** Loose parts have speeds of their own, about 0.8 to 1.4: the slow ones come late. */
const inTurn = (speed: number, open: number) =>
  open <= 0 ? open : Math.min(open, Math.max(0, open * 1.5 - (1.4 - Math.min(1.4, speed)) * 0.8));

export const FLIERS = {
  // The bent fork: a load on a crane hook. It hangs from its long rail and never quite comes to rest.
  sodium_arc_drone: {
    hang(out, t, seed, goes) {
      const a = (t / 2.9) * TAU + seed * 9;
      // The hook is off the middle, so it swings out farther on one side.
      const swing = Math.sin(a);
      out.roll = 0.05 + (0.15 + 0.05 * goes) * swing * (swing > 0 ? 1 : 0.6);
      out.pitch = (0.07 + 0.09 * goes) * Math.sin(a * 0.73 + 1.3);
      out.lift = -0.035 * swing * swing;
      out.yaw = 0.16 * Math.sin(a * 0.41 + 2);
      out.open = 0;
    },
    pivot: 0.72,
    leans: [1.7, 1.5],
    attacks: [
      // The glass at its foot is drawn back, then swings through.
      { coil: pose(0.72, 0.1, 0.12), blow: pose(-0.52, -0.05, -0.12), after: pose(-0.8, -0.1, 0.02) },
      // Out to the side, then across.
      {
        coil: pose(0.3, 0.85, 0.1, 0.5),
        blow: pose(-0.3, -0.5, -0.12, -0.2),
        after: pose(-0.24, -0.86, 0, -0.45),
      },
    ],
    hurt: pose(-0.3, 0.6, -0.05, 0.5),
    limb: () => 0,
  },
  // The broken pillar: it stands on its point, turns from one face to the next, and rests on each.
  prism_caster: {
    hang(out, t, seed, goes) {
      const round = t / (2.3 - 0.7 * goes) + seed * 3;
      const x = fract(round);
      const face = Math.floor(round) % 3;
      const turned = ((face + smooth(clamp01((x - 0.7) / 0.3))) * TAU) / 3;
      out.yaw = turned - TAU * Math.round(turned / TAU);
      // It lifts to turn and is set down on the next face.
      out.lift = 0.07 * Math.sin(Math.PI * clamp01((x - 0.66) / 0.34)) - 0.01;
      out.pitch = 0;
      out.roll = 0.06 * Math.sin(round * 1.7);
      out.open = 0.12 + 0.3 * Math.sin(Math.PI * clamp01((x - 0.62) / 0.38));
    },
    pivot: -0.55,
    leans: [0.35, 0.35],
    attacks: [
      // Wound up about its axis while the slices rise; unwound it comes down point and slices together.
      {
        coil: pose(-0.24, 0.08, 0.2, -1.9, 1),
        blow: pose(0.46, 0, -0.14, 0, -0.35),
        after: pose(0.62, -0.05, -0.16, 0.35, -0.2),
      },
      {
        coil: pose(-0.1, -0.42, 0.18, 1.7, 1),
        blow: pose(0.3, 0.44, -0.1, -0.15, -0.35),
        after: pose(0.22, 0.66, -0.08, -0.6, -0.2),
      },
    ],
    hurt: pose(-0.2, 0.34, -0.05, 1.2, 0.8),
    limb: (_axisY, speed, open) => 0.24 * inTurn(speed, open),
  },
  // The torn cage: it breathes. All ribs are on one side, so that side hangs, and every breath heaves it up.
  synaptic_weaver: {
    hang(out, t, seed, goes) {
      const x = fract(t / (2.6 - 0.8 * goes) + seed);
      // In slowly, out in a gasp.
      const breath = x < 0.68 ? smooth(x / 0.68) : 1 - smooth(clamp01((x - 0.68) / 0.16));
      out.open = 0.55 * breath - 0.08;
      out.roll = 0.17 - 0.2 * breath;
      out.pitch = 0.1 - 0.2 * breath;
      out.lift = 0.09 * breath - 0.04;
      out.yaw = 0.1 * Math.sin((t / 5.1) * TAU + seed * 5);
    },
    pivot: 0.15,
    leans: [-0.7, 0.8],
    attacks: [
      // The ribs open one after the other, and close at once on what is in front of them.
      {
        coil: pose(-0.42, -0.2, 0.14, -0.55, 1.3),
        blow: pose(0.5, 0.16, -0.1, 0.4, -0.62),
        after: pose(0.66, 0.24, -0.14, 0.62, -0.5),
      },
      {
        coil: pose(-0.2, 0.55, 0.05, -0.85, 1.3),
        blow: pose(0.3, -0.42, 0.04, 0.5, -0.62),
        after: pose(0.36, -0.7, 0.08, 0.85, -0.5),
      },
    ],
    hurt: pose(-0.35, 0.5, -0.08, -0.4, 1.1),
    limb: (axisY, speed, open) => (axisY > 0.5 ? -0.5 * inTurn(speed, open) : 0),
  },
  // The caster on its girder: the far end sinks, the body heaves it up again. The girder goes first in all it does.
  astrolabe_arbiter: {
    hang(out, t, seed, goes) {
      const x = fract(t / 4.4 + seed);
      const sinks = x < 0.74 ? (x / 0.74) ** 1.6 : 0;
      // Up in one heave, a little too far.
      const y = clamp01((x - 0.74) / 0.26);
      const heaves =
        x < 0.74 ? 0 : 1 - smooth(clamp01(y / 0.35)) - 0.3 * Math.sin(Math.PI * clamp01((y - 0.2) / 0.8));
      const falls = x < 0.74 ? sinks : heaves;
      out.roll = 0.15 * falls * (1 - 0.4 * goes);
      out.pitch = 0.035 * Math.sin((t / 3.7) * TAU) + 0.05 * goes;
      out.lift = -0.05 * falls;
      out.yaw = 0;
      out.open = 0.25 * falls;
    },
    pivot: 1.75,
    leans: [1, 1],
    attacks: [
      // Heaved back over the shoulder, then the whole beam comes down in front.
      {
        coil: pose(-0.26, -0.16, 0.12, 0, 1),
        blow: pose(0.27, 0.2, -0.12, 0, -0.2),
        after: pose(0.33, 0.27, -0.14, 0, 0.5),
      },
      // Let down to one side, then flung up across.
      {
        coil: pose(-0.24, 0.3, -0.06, 0, 0.6),
        blow: pose(0.24, -0.22, 0.08, 0, -0.2),
        after: pose(0.2, -0.32, 0.1, 0, 0.7),
      },
    ],
    hurt: pose(-0.14, 0.24, -0.1, 0, 0.9),
    limb: (axisY, speed, open) => (axisY < 0.9 && axisY > 0.1 ? 0.2 * inTurn(speed, open) : 0),
  },
} satisfies Readonly<Record<string, Flier>>;

export const flierOf = (kit: string | null | undefined): Flier | null =>
  (kit && (FLIERS as Readonly<Record<string, Flier>>)[kit]) || null;
