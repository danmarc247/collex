/**
 * Timing of the electrical faults. Pure numbers, shared by the shaders and the tests.
 *
 * Discharges take turns, and places that can share the screen never share a turn. However many broken places
 * a Zone has, the screen never flashes more often than once per slot, under the limit of three a second.
 */
export const FAULTS = {
  /** Seconds between two discharges on one screen. */
  slot: 0.8,
  /** Seconds a discharge takes to appear and to be gone again. */
  rise: 0.03,
  decay: 0.42,
  /** Metres: two places closer than this can be on one screen. */
  reach: 34,
  segments: 9,
  /** Metres: length along the wall, height above the floor, sideways throw of the kinks. */
  span: 1.7,
  height: 1.55,
  kink: 0.6,
  width: 0.075,
  arcGain: 5,
  haloSize: 2.6,
  haloGain: 0.42,
  sparksPerPlace: 20,
  /** Seconds between two showers at one place: least, and spread on top. */
  showerEvery: 1.8,
  showerSpread: 1.8,
  sparkLife: 0.85,
  sparkFall: 6,
  sparkWidth: 0.05,
  sparkLength: 0.28,
  sparkGain: 4,
} as const;

/** Whose turn it is at time `t`, and how bright the discharge is, 0..1. */
export function dischargeAt(t: number, turns: number): { turn: number; level: number } {
  const slot = Math.floor(t / FAULTS.slot);
  const age = t - slot * FAULTS.slot;
  const fade = Math.max(0, 1 - age / FAULTS.decay);
  return { turn: slot % turns, level: Math.min(1, age / FAULTS.rise) * fade * fade };
}
