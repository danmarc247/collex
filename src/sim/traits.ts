import { trait } from 'koota';

/** World-level clock and seed. One per world. */
export const Clock = trait({ seed: 0, tick: 0 });

/** Current transform, written only by the simulation. */
export const Position = trait({ x: 0, y: 0, z: 0 });
/** Transform at the previous step, kept for render interpolation. */
export const PrevPosition = trait({ x: 0, y: 0, z: 0 });

/** Rotation about the Y axis, in radians. */
export const Yaw = trait({ angle: 0, prev: 0 });
/** Constant turn rate in radians per second. */
export const Spin = trait({ rate: 0 });

/** Marks the placeholder cube of the scaffold scene. */
export const IsCube = trait();
