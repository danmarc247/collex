/** Colour, size and life of the rings that run outward on the floor, per cause. */
import { AILMENT_COLOR } from './ailments/colors.data';
import { PAL } from './fx-tuning';

export const SHOCK = {
  explosion: { color: PAL.amber, radius: 1.3, life: 0.45, gain: 3 },
  static: { color: PAL.blue, radius: 1.1, life: 0.35, gain: 3.5 },
  slam: { color: 0xffd9a0, radius: 1.0, life: 0.35, gain: 2 },
  /** An elite or a boss went down. White: crimson on the ground belongs to enemy danger. */
  elite: { color: PAL.white, radius: 2.2, life: 0.5, gain: 1 },
  /** Bad news from the enemy: the hero fell, or a boss changed its phase. */
  threat: { color: PAL.crimson, radius: 2.2, life: 0.5, gain: 3 },
  exit: { color: PAL.cyan, radius: 3.0, life: 1.0, gain: 2.5 },
  dodge: { color: 0x9ab4c8, radius: 0.9, life: 0.3, gain: 1.2 },
  /** A dodge at the last moment gave energy back. */
  precise: { color: PAL.cyan, radius: 1.7, life: 0.4, gain: 2.6 },
  /** The bench raised the calibration of an item. */
  calibrate: { color: PAL.amber, radius: 1.6, life: 0.6, gain: 2.2 },
  levelUp: { color: PAL.amber, radius: 2.4, life: 1.1, gain: 2.4 },
  /** Evade Phase turned a projectile away: small, cold and fast. */
  deflect: { color: 0x9ab4c8, radius: 1.3, life: 0.35, gain: 2 },
  /** Emergency Capacitor held the hero at a killing hit. */
  lastStand: { color: PAL.amber, radius: 3, life: 0.8, gain: 2.6 },
  /** Reach of the pole-cannon's full-circle hit: the ring ends there. */
  sonic: { color: PAL.cyan, radius: 1.02, life: 0.45, gain: 3, rest: 1 },
  /** Area of a rail bolt that just struck. */
  railStrike: { color: PAL.cyan, radius: 1.02, life: 0.4, gain: 3.5, rest: 1 },
  /**
   * Combos on enemies: the ring ends where the damage ends. `rest`: also when it only fades.
   */
  overload: { color: PAL.blue, radius: 1, life: 0.4, gain: 3, rest: 1 },
  volatileSlag: { color: AILMENT_COLOR.slag, radius: 1, life: 0.5, gain: 1.6, rest: 1 },
  thermalShock: { color: 0xf0d8c0, radius: 1, life: 0.55, gain: 1.6, rest: 1 },
  corrosiveMelt: { color: AILMENT_COLOR.poison, radius: 1, life: 0.6, gain: 1.6, rest: 1 },
  shatter: { color: AILMENT_COLOR.cryo, radius: 1, life: 0.3, gain: 2.4, rest: 1 },
} as const;
