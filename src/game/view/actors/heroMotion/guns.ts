/**
 * K-04 with a gun: the stock behind the right hand, the left one under the fore-grip. It is on the target when the shot
 * leaves, is thrown back by it and comes down again. Numbers as in table.ts.
 */
import { WEAPON_GRIP } from '../weapons';
import { courseOf, type Feet } from './course';
import { type Pose, type PoseSpec, poseOf } from './pose';
import type { Style } from './style';
import { DASH, HURT } from './table';

const apart = (weapon: 'rifle' | 'shotgun') => WEAPON_GRIP[weapon]?.dist ?? 0.25;

/** Bladed towards the target, left foot ahead, the muzzle low. */
const low: PoseSpec = {
  sink: 0.085,
  hipsP: 5,
  hipsY: -16,
  spineP: 9,
  spineY: -20,
  chestP: 13,
  chestY: -26,
  chestR: 2,
  headP: 5,
  headY: 0,
  gripY: 6,
  gripD: 0.44,
  gripH: 1.0,
  shaftY: 26,
  shaftP: -26,
  shaftR: 0,
  holds: 1,
};
const GUN_STANDS: Feet = [-0.17, -0.2, 0.15, 0.2];
const BRACED: Feet = [-0.18, -0.28, 0.15, 0.26];
const RIFLE_IDLE = poseOf(low);
/** Heavier, across the body, the muzzle up over the left shoulder. */
const SHOTGUN_IDLE = poseOf(
  { sink: 0.1, gripY: 24, gripD: 0.36, gripH: 1.14, shaftY: 52, shaftP: 34, shaftR: 8 },
  RIFLE_IDLE,
);
const gunRun = (idle: Pose, spec: PoseSpec) =>
  poseOf(
    {
      sink: 0.1,
      ahead: 0.05,
      hipsP: 14,
      hipsY: -4,
      spineP: 20,
      spineY: -8,
      chestP: 27,
      chestY: -12,
      headP: 6,
      ...spec,
    },
    idle,
  );
const gunDash = (gripH: number) =>
  poseOf({ gripY: 40, gripD: 0.42, gripH, shaftY: 78, shaftP: 8, shaftR: 0, holds: 1 }, DASH);
const gunHurt = poseOf(
  {
    gripY: 22,
    gripD: 0.34,
    gripH: 1.12,
    shaftY: 60,
    shaftP: 46,
    shaftR: 0,
    holds: 1,
    chestY: -30,
    spineY: -16,
  },
  HURT,
);

/** Up to the shoulder, one hard shove, and back on the target. */
const shot = courseOf(RIFLE_IDLE, [
  {
    at: 0.62,
    pose: {
      sink: 0.12,
      ahead: 0.05,
      hipsP: 8,
      hipsY: -24,
      spineP: 13,
      spineY: -32,
      chestP: 16,
      chestY: -40,
      chestR: 5,
      headP: 8,
      headY: -4,
      headR: 9,
      gripY: -11,
      gripD: 0.56,
      gripH: 1.3,
      shaftY: 0,
      shaftP: 1,
    },
    feet: BRACED,
  },
  { at: 1, pose: { shaftP: 0 } },
  { at: 2, pose: { ahead: 0, chestP: 8, spineP: 9, chestY: -46, gripD: 0.47, gripH: 1.33, shaftP: 9 } },
  {
    at: 2.35,
    pose: { ahead: 0.05, chestP: 16, spineP: 13, chestY: -40, gripD: 0.56, gripH: 1.29, shaftP: -2 },
  },
  { at: 3, pose: { gripH: 1.27, shaftP: -5, shaftY: 4 } },
]);
/** Braced at the hip. It throws the muzzle up; on the way down the action is worked. */
const blast = courseOf(SHOTGUN_IDLE, [
  {
    at: 0.7,
    pose: {
      sink: 0.18,
      ahead: 0.07,
      hipsP: 11,
      hipsY: -28,
      spineP: 18,
      spineY: -36,
      chestP: 23,
      chestY: -44,
      chestR: 4,
      headP: 6,
      headY: -2,
      gripY: -12,
      gripD: 0.56,
      gripH: 1.12,
      shaftY: 0,
      shaftP: 0,
      shaftR: 0,
    },
    feet: [-0.19, -0.34, 0.16, 0.32],
  },
  { at: 1, pose: { ahead: 0.09 } },
  {
    at: 2,
    pose: {
      sink: 0.15,
      ahead: -0.04,
      chestP: 4,
      spineP: 7,
      chestY: -56,
      gripD: 0.42,
      gripH: 1.24,
      shaftP: 30,
    },
  },
  {
    at: 2.24,
    pose: { sink: 0.2, ahead: 0.02, chestP: 18, spineP: 14, gripD: 0.46, gripH: 1.12, shaftP: 12 },
  },
  // Pulled back and shoved ahead again.
  {
    at: 2.42,
    pose: { gripY: 2, gripD: 0.36, gripH: 1.06, shaftY: 14, shaftP: 20, shaftR: -24, chestY: -52 },
  },
  { at: 2.58, pose: { gripY: -6, gripD: 0.52, shaftY: 6, shaftP: 8, shaftR: -14, chestY: -40 } },
  {
    at: 3,
    pose: {
      sink: 0.14,
      ahead: 0.02,
      chestY: -34,
      gripY: 2,
      gripD: 0.46,
      gripH: 1.06,
      shaftY: 16,
      shaftP: 4,
      shaftR: 0,
    },
  },
]);

export const RIFLE: Style = {
  hold: { gun: true, apart: apart('rifle') },
  idle: RIFLE_IDLE,
  run: gunRun(RIFLE_IDLE, { gripY: 26, gripD: 0.42, gripH: 0.98, shaftY: 58, shaftP: -16 }),
  dash: gunDash(0.72),
  hurt: gunHurt,
  stands: GUN_STANDS,
  blows: [shot, shot, shot],
};
export const SHOTGUN: Style = {
  hold: { gun: true, apart: apart('shotgun') },
  idle: SHOTGUN_IDLE,
  run: gunRun(SHOTGUN_IDLE, { gripY: 34, gripD: 0.38, gripH: 1.08, shaftY: 66, shaftP: 26 }),
  dash: gunDash(0.76),
  hurt: gunHurt,
  stands: GUN_STANDS,
  blows: [blast, blast, blast],
};
