/**
 * How K-04 stands, runs, dashes and swings the hammer. Only looks: the simulation decides when.
 * It carries the hammer on the left: the left hand leads on the fore-grip, the right one holds the butt.
 * What the numbers mean: pose.ts. A change here is a change of feel: look at it with scripts/motion-strip.mjs.
 */
import { type Course, courseOf, type Feet } from './course';
import { type Pose, type PoseSpec, poseOf } from './pose';

/** Left foot behind, right foot ahead, both a little out. */
export const STANDS: Feet = [-0.15, 0.16, 0.17, -0.2];

const guard: PoseSpec = {
  sink: 0.075,
  ahead: 0,
  hipsP: 4,
  hipsY: 20,
  hipsR: 0,
  spineP: 8,
  spineY: 26,
  chestP: 12,
  chestY: 34,
  chestR: -3,
  headP: 6,
  headY: 4,
  headR: 0,
  gripY: 36,
  gripD: 0.33,
  gripH: 1.12,
  shaftY: 152,
  shaftP: 44,
  shaftR: 160,
  holds: 1,
};
export const IDLE: Pose = poseOf(guard);

/** Low and long, the hammer level at the left hip and out to the side: from the camera of play its head lies against the
 * floor at every heading, never against the dark body. */
export const RUN: Pose = poseOf(
  {
    sink: 0.1,
    ahead: 0.05,
    hipsP: 14,
    hipsY: 6,
    spineP: 20,
    spineY: 10,
    chestP: 27,
    chestY: 16,
    chestR: -2,
    headP: 6,
    headY: 0,
    gripY: 80,
    gripD: 0.4,
    gripH: 0.82,
    shaftY: 112,
    shaftP: 0,
    shaftR: 160,
  },
  IDLE,
);

/** A lunge just over the floor: one long line from the hammer to the front knee. */
export const DASH: Pose = poseOf(
  {
    sink: 0.34,
    ahead: 0.1,
    hipsP: 34,
    hipsY: 24,
    spineP: 46,
    spineY: 34,
    chestP: 56,
    chestY: 44,
    chestR: -8,
    headP: 14,
    headY: 0,
    gripY: 72,
    gripD: 0.42,
    gripH: 0.74,
    shaftY: 172,
    shaftP: 2,
  },
  IDLE,
);
/** The feet in it, over the floor, the front one all but on it: right x, y, z, turn, then left. */
export const DASH_FEET = [-0.11, 0.015, 0.5, -6, 0.1, 0.24, -0.68, 62] as const;

/** Thrown back by a hit that counts. */
export const HURT: Pose = poseOf(
  {
    sink: 0.14,
    ahead: -0.13,
    hipsP: -4,
    spineP: 14,
    chestP: 34,
    chestY: 52,
    chestR: -14,
    headP: 30,
    headY: 26,
    headR: -16,
    gripY: 50,
    gripD: 0.28,
    gripH: 1.0,
    shaftP: 62,
  },
  IDLE,
);

/** From the left all the way across, as its trail runs. */
const sweep = courseOf(IDLE, [
  {
    at: 0.42,
    pose: {
      sink: 0.17,
      ahead: -0.1,
      aside: 0.05,
      hipsP: 6,
      hipsY: 46,
      spineP: 12,
      spineY: 62,
      chestP: 16,
      chestY: 82,
      chestR: -8,
      headP: 8,
      headY: 12,
      gripY: 86,
      gripD: 0.4,
      gripH: 1.16,
      shaftY: 168,
      shaftP: 16,
      shaftR: 180,
    },
  },
  // It hangs back for a moment while the weight goes on down.
  {
    at: 0.66,
    pose: { sink: 0.2, chestY: 88, shaftY: 174, shaftP: 10, gripY: 90 },
    feet: [-0.17, 0.46, 0.17, -0.24],
  },
  {
    at: 1,
    pose: {
      sink: 0.2,
      ahead: 0.16,
      aside: -0.03,
      hipsP: 14,
      hipsY: -14,
      spineP: 24,
      spineY: -10,
      chestP: 30,
      chestY: -2,
      chestR: 6,
      headP: 6,
      headY: 0,
      gripY: 8,
      gripD: 0.5,
      gripH: 1.02,
      shaftY: -4,
      shaftP: -6,
    },
  },
  {
    at: 2,
    pose: {
      ahead: 0.2,
      hipsY: -34,
      spineY: -42,
      chestY: -58,
      chestR: 10,
      headY: -8,
      gripY: -44,
      gripD: 0.44,
      shaftY: -104,
      shaftP: -4,
    },
  },
  {
    at: 2.32,
    pose: {
      sink: 0.23,
      hipsY: -40,
      spineY: -54,
      chestP: 34,
      chestY: -74,
      headY: -14,
      gripY: -60,
      gripD: 0.38,
      gripH: 0.98,
      shaftY: -142,
      shaftP: 6,
    },
  },
  {
    at: 3,
    pose: {
      sink: 0.16,
      ahead: 0.1,
      hipsY: -26,
      spineY: -36,
      chestP: 26,
      chestY: -50,
      headY: -4,
      gripY: -46,
      gripH: 0.96,
      shaftY: -134,
      shaftP: -10,
    },
    feet: [-0.17, 0.4, 0.15, -0.14],
  },
]);

/** Up over the shoulder and down into the floor. Told ahead and past upright, so that the head goes over the top. */
const chop = courseOf(IDLE, [
  {
    at: 0.5,
    pose: {
      sink: 0.02,
      ahead: -0.08,
      hipsP: -8,
      hipsY: 14,
      spineP: -12,
      spineY: 20,
      chestP: -14,
      chestY: 28,
      chestR: -6,
      headP: -2,
      headY: 0,
      gripY: 26,
      gripD: 0.2,
      gripH: 1.62,
      shaftY: -10,
      shaftP: 132,
      shaftR: 90,
    },
  },
  { at: 0.7, pose: { ahead: -0.1, chestP: -18, shaftP: 146, gripH: 1.66 }, feet: [-0.17, 0.4, 0.16, 0] },
  {
    at: 1,
    pose: {
      sink: 0.2,
      ahead: 0.16,
      hipsP: 20,
      hipsY: -6,
      spineP: 36,
      spineY: -4,
      chestP: 48,
      chestY: -4,
      chestR: 0,
      headP: 16,
      gripY: 4,
      gripD: 0.56,
      gripH: 1.0,
      shaftY: -2,
      shaftP: -4,
    },
  },
  {
    at: 1.7,
    pose: {
      sink: 0.32,
      ahead: 0.2,
      hipsP: 28,
      spineP: 50,
      chestP: 66,
      headP: 24,
      gripD: 0.54,
      gripH: 0.62,
      shaftP: -30,
    },
  },
  // The floor throws it back a little, then it lies there.
  { at: 2.12, pose: { sink: 0.3, shaftP: -22, gripH: 0.66, chestP: 62 } },
  { at: 2.4, pose: { sink: 0.31, shaftP: -30, gripH: 0.62, chestP: 64 } },
  {
    at: 3,
    pose: {
      sink: 0.18,
      ahead: 0.1,
      hipsP: 14,
      hipsY: 10,
      spineP: 26,
      spineY: 14,
      chestP: 34,
      chestY: 20,
      headP: 10,
      gripY: 20,
      gripD: 0.44,
      gripH: 0.82,
      shaftY: 14,
      shaftP: -24,
      shaftR: 120,
    },
    feet: [-0.16, 0.34, 0.16, -0.1],
  },
]);

/** A full turn with the hammer at arm's length. The body turns with it, on the ball of one foot. */
const whirl = courseOf(IDLE, [
  {
    at: 0.45,
    pose: {
      sink: 0.24,
      ahead: -0.04,
      hipsP: 10,
      hipsY: 40,
      spineP: 18,
      spineY: 62,
      chestP: 24,
      chestY: 90,
      chestR: -10,
      headP: 8,
      headY: 20,
      gripY: 92,
      gripD: 0.4,
      gripH: 0.94,
      shaftY: 150,
      shaftP: -8,
      shaftR: 180,
      spin: 14,
    },
  },
  {
    at: 0.66,
    pose: { sink: 0.28, chestY: 96, shaftY: 156, shaftP: -12, spin: 20 },
    feet: [-0.13, 0.2, 0.13, -0.16],
  },
  {
    at: 1,
    pose: {
      sink: 0.14,
      ahead: 0.05,
      hipsY: -2,
      spineP: 14,
      spineY: 4,
      chestP: 16,
      chestY: 14,
      chestR: 8,
      headY: 0,
      gripY: 14,
      gripD: 0.55,
      gripH: 1.08,
      shaftY: 8,
      shaftP: 0,
      spin: -10,
    },
  },
  { at: 2, pose: { sink: 0.08, ahead: 0, spin: -300, shaftY: 4 }, feet: [-0.15, 0.24, 0.14, -0.2] },
  {
    at: 2.25,
    pose: {
      sink: 0.18,
      ahead: 0.06,
      spin: -352,
      chestP: 22,
      chestY: -24,
      spineY: -16,
      gripY: -24,
      shaftY: -40,
      shaftP: -6,
      headY: -6,
    },
  },
  {
    at: 2.5,
    pose: {
      sink: 0.24,
      spin: -360,
      chestP: 28,
      chestY: -52,
      spineY: -34,
      gripY: -46,
      gripD: 0.42,
      gripH: 0.96,
      shaftY: -96,
      shaftP: -12,
    },
  },
  {
    at: 3,
    pose: { sink: 0.16, chestP: 22, chestY: -40, spineY: -26, shaftY: -108, shaftP: -16, gripH: 0.92 },
  },
]);

/** The three blows of the hammer, by their place in the combination. */
export const HAMMER: readonly [Course, Course, Course] = [sweep, chop, whirl];
/** The feet in the whirl, before the turn: it goes round over the right one. */
export const WHIRL_FEET = [-0.07, 0, 0.06, 14, 0.2, 0.17, -0.3, 34] as const;
