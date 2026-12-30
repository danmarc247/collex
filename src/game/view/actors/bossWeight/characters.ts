/**
 * What tells the six main bosses apart when they move: how they stand, walk and strike, and one habit that no other has.
 * The smaller bosses that wear the same bodies: smaller.ts.
 * A habit is a function of the time alone, so it needs no memory and stays the same at every frame rate.
 */
import type { BossArchetypeId } from '../bossSpecs';
import type { Homes } from './blows';
import { add, type Pose, type PoseSpec, poseOf } from './pose';

export interface Character {
  readonly rest: Pose;
  readonly stands: Homes;
  /** While it walks: metres of leg the pelvis goes over the carrying foot, degrees it tips, chest turns against it, sag at a footfall. */
  readonly tread: readonly [number, number, number, number];
  /** Seconds in which it goes from one leg to the other. */
  readonly shifts: number;
  /** How fast chest and head follow a turn (1/s): low is heavy. */
  readonly follows: readonly [number, number];
  /** Added to the pose: `t` seconds, `calm` 0 to 1 is how much it stands, `coil` how far it has wound up. */
  habit(p: Pose, t: number, calm: number, coil: number): void;
  /** Its own way into the three attacks, laid over them: how it winds up, and how it ends. */
  readonly accent: Accent;
}
export interface Accent {
  readonly coil: PoseSpec;
  readonly blow: PoseSpec;
  /** Steps by which chest and arms arrive later than the pelvis, after the hit: a whip has many, a block none. */
  readonly whip: number;
}

const TAU = Math.PI * 2;
const fract = (x: number) => x - Math.floor(x);
/** 0, then up within `up` and back by `end`, all shares of a round. */
const bump = (x: number, up: number, end: number) =>
  x < up
    ? (1 - Math.cos((x / up) * Math.PI)) / 2
    : x < end
      ? (1 + Math.cos(((x - up) / (end - up)) * Math.PI)) / 2
      : 0;
/** A swing that rests in notches and jumps between them. */
const notched = (x: number, notches: number) => {
  const at = x * notches;
  const whole = Math.floor(at);
  return (whole + Math.min(1, (at - whole) * 7)) / notches;
};

export const CHARACTERS: Readonly<Record<BossArchetypeId, Character>> = {
  // Hauls: the slab on its right arm is too heavy. It sags to that side and heaves it up again.
  boss_01_ochre_sovereign: {
    rest: poseOf({
      sink: 0.02,
      hipsP: 4,
      spineP: 5,
      chestP: 7,
      chestR: 7,
      headP: -6,
      headR: -5,
      rightP: 6,
      leftP: -10,
      leftElbow: -14,
    }),
    stands: [0.21, 0.13, -0.23, -0.14],
    tread: [0.075, 6, 9, 0.035],
    shifts: 2.6,
    follows: [7, 12],
    // Everything hangs on the slab: it drops back with it and is dragged after it.
    accent: { coil: { rightRise: 10, chestR: 5 }, blow: { chestR: -4 }, whip: 0 },
    habit(p, t, calm, coil) {
      const round = fract(t / 3.6);
      const sags = Math.min(1, round / 0.7);
      const heaves = bump(Math.max(0, round - 0.7) / 0.3, 0.45, 1);
      const much = 0.35 + 0.65 * calm;
      add(p, 'chestR', much * (7 * sags - 15 * heaves));
      add(p, 'spineR', much * (4 * sags - 7 * heaves));
      add(p, 'rightRise', much * 15 * heaves);
      add(p, 'rightElbow', much * -24 * heaves);
      add(p, 'headR', much * (-7 * sags + 9 * heaves));
      add(p, 'chestR', 9 * coil);
    },
  },
  // Undulates: one wave runs from the pelvis to the head without end.
  boss_02_cobalt_leviathan: {
    rest: poseOf({
      sink: 0.07,
      hipsP: 9,
      spineP: 12,
      chestP: 6,
      headP: -20,
      rightRise: 10,
      leftRise: 10,
      rightElbow: -18,
      leftElbow: -18,
    }),
    stands: [0.24, 0.1, -0.24, -0.12],
    tread: [0.05, 4, 12, 0.02],
    shifts: 3.4,
    follows: [5, 7],
    // A whip: folded back in one bow, and the head arrives last.
    accent: {
      coil: { hipsP: 10, spineP: -10, chestP: -9, headP: -14, sink: 0.05 },
      blow: { hipsP: -6, spineP: 5, chestP: 9, headP: 13, aside: 0.06, spineR: -9, chestR: -9 },
      whip: 4,
    },
    habit(p, t, calm, coil) {
      const much = (0.55 + 0.45 * calm) * (1 + 0.5 * coil);
      const wave = (behind: number) => much * Math.sin((t / 2.9) * TAU - behind);
      add(p, 'aside', 0.035 * wave(0));
      add(p, 'hipsR', 5 * wave(0.3));
      add(p, 'spineR', -8 * wave(1.2));
      add(p, 'spineP', 5 * wave(1.6));
      add(p, 'chestR', 9 * wave(2.3));
      add(p, 'chestY', 7 * wave(2.7));
      add(p, 'headR', -12 * wave(3.5));
      add(p, 'headP', 7 * wave(3.9));
      add(p, 'rightRise', 8 * wave(4.1));
      add(p, 'leftRise', -8 * wave(4.1));
    },
  },
  // Ratchets: turret and pistons. It turns from notch to notch and stands dead still in each.
  boss_03_chrome_dreadnought: {
    rest: poseOf({
      sink: 0.01,
      hipsP: 2,
      spineP: 3,
      chestP: 4,
      headP: 2,
      rightRise: 8,
      leftRise: 8,
      rightElbow: -22,
      leftElbow: -22,
    }),
    stands: [0.27, 0.1, -0.27, -0.12],
    tread: [0.05, 3, 4, 0.05],
    shifts: 4,
    follows: [16, 22],
    // A press: the legs drive it, the turret hardly bends, all of it stops at once.
    accent: {
      coil: { sink: 0.12, hipsP: 9, spineP: 5, chestP: 6, rightElbow: -26, leftElbow: -26 },
      blow: { hipsP: -6, spineP: -5, chestP: -6, sink: 0.03, headP: 14 },
      whip: -2,
    },
    habit(p, t, calm, coil) {
      const round = fract(t / 6.4);
      const there = notched(round < 0.5 ? round * 2 : 2 - round * 2, 4);
      add(p, 'chestY', calm * 34 * (there - 0.5));
      add(
        p,
        'headY',
        calm *
          -22 *
          (notched(
            fract(t / 6.4 + 0.12) < 0.5 ? fract(t / 6.4 + 0.12) * 2 : 2 - fract(t / 6.4 + 0.12) * 2,
            3,
          ) -
            0.5),
      );
      add(p, 'sink', 0.045 * calm * notched(Math.abs(2 * fract(t / 3.2) - 1), 2));
      // It winds up in three clicks.
      add(p, 'chestY', -9 * (notched(coil, 3) - coil));
      add(p, 'spineP', -6 * (notched(coil, 3) - coil));
    },
  },
  // Topples: a block that leans until it falls, and catches itself.
  boss_04_ink_colossus: {
    rest: poseOf({ sink: 0, hipsP: 1, spineP: 2, chestP: 3, headP: 6, rightRise: 4, leftRise: 4 }),
    stands: [0.2, 0.08, -0.2, -0.1],
    tread: [0.1, 9, 3, 0.045],
    shifts: 5,
    follows: [9, 9],
    // A falling block: it leans back stiff and goes over in one piece.
    accent: {
      coil: { hipsP: -9, spineP: 5, chestP: 7, aside: 0.05, hipsR: -6 },
      blow: { sink: -0.08, hipsP: 20, spineP: -11, chestP: -12, ahead: 0.08, hipsR: 4 },
      whip: -1,
    },
    habit(p, t, calm, coil) {
      const round = t / 4.4;
      const side = Math.floor(round) % 2 ? -1 : 1;
      const x = fract(round);
      // Slowly, faster, over the edge; then back within a blink, a little too far.
      const falls = x < 0.8 ? (x / 0.8) ** 2.6 : Math.exp(-(x - 0.8) * 26) * Math.cos((x - 0.8) * 60);
      const much = side * falls * (0.25 + 0.75 * calm);
      add(p, 'aside', -0.1 * much);
      add(p, 'hipsR', 7 * much);
      add(p, 'spineR', 6 * much);
      add(p, 'chestR', 5 * much);
      add(p, 'headR', 8 * much);
      add(p, 'leftRise', -14 * much);
      add(p, 'rightRise', 14 * much);
      add(p, 'chestR', 5 * coil);
    },
  },
  // Unpicked: the head stays where it is while the body under it slips aside, and it shivers.
  boss_05_masked_wraith: {
    rest: poseOf({
      sink: 0.07,
      ahead: 0.03,
      hipsP: 12,
      spineP: 13,
      chestP: 12,
      headP: -30,
      rightRise: 12,
      leftRise: 12,
      rightP: 14,
      leftP: 14,
    }),
    stands: [0.13, 0.2, -0.13, -0.18],
    tread: [0.02, 2, 16, 0.005],
    shifts: 1.9,
    follows: [4.5, 40],
    // It crouches under its own head, then is thrown through the target.
    accent: {
      coil: { sink: 0.1, hipsP: 11, spineP: 8, headP: -16, leftRise: 14, rightRise: 14 },
      blow: { sink: -0.05, ahead: 0.13, aside: -0.07, spineR: 11, chestR: 11, headR: -20 },
      whip: 3,
    },
    habit(p, t, calm, coil) {
      const drift = Math.sin((t / 3.1) * TAU) + 0.5 * Math.sin((t / 1.7) * TAU + 1);
      add(p, 'aside', 0.05 * drift * (0.4 + 0.6 * calm));
      add(p, 'spineR', 9 * drift);
      add(p, 'spineY', 7 * drift);
      add(p, 'chestR', 5 * drift);
      add(p, 'headR', -14 * drift);
      add(p, 'headY', -7 * drift);
      const x = fract(t / 2.3);
      const shivers = x < 0.14 ? Math.sin(x * 260) * (1 - x / 0.14) : 0;
      add(p, 'chestY', 7 * shivers);
      add(p, 'leftRise', 12 * shivers + 9 * coil);
      add(p, 'rightRise', -12 * shivers);
    },
  },
  // Too still: it only grows taller, and tips its head until it snaps back.
  boss_06_pale_sovereign: {
    rest: poseOf({ sink: 0, hipsP: -2, spineP: -3, chestP: -4, headP: 12, rightRise: 5, leftRise: 5 }),
    stands: [0.13, 0.05, -0.13, -0.07],
    tread: [0.025, 2, 5, 0.01],
    shifts: 7,
    follows: [3.5, 18],
    // It grows while it winds up. The blow is only the arm; the head never moves.
    accent: {
      coil: { sink: -0.05, hipsP: 5, spineP: 3, chestP: 3, headP: -8, leftRise: 10 },
      blow: { sink: -0.09, hipsP: -9, spineP: -6, chestP: -8, headP: 18, ahead: -0.04 },
      whip: 1,
    },
    habit(p, t, calm, coil) {
      const x = fract(t / 5.2);
      const rises = x < 0.86 ? x / 0.86 : 1 - Math.min(1, (x - 0.86) / 0.03);
      const side = Math.floor(t / 5.2) % 2 ? -1 : 1;
      add(p, 'headR', side * 26 * rises * (0.3 + 0.7 * calm));
      add(p, 'headY', side * -8 * rises * calm);
      add(p, 'sink', -0.02 * rises);
      add(p, 'chestP', -4 * rises * calm);
      add(p, 'leftRise', 7 * rises * calm);
      add(p, 'rightRise', 7 * rises * calm);
      add(p, 'chestP', -8 * coil);
    },
  },
};
