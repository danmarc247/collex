/**
 * Timing of the electrical faults. Pure numbers, shared by the shaders and the tests.
 *
 * Discharges take turns: one slot, one place. However many broken places a Zone has, it never flashes more
 * often than once per slot, which stays under the limit of three flashes a second.
 */
export const FAULTS = {
  /** Seconds between two discharges anywhere in the Zone. */
  slot: 0.8,
  /** Seconds a discharge takes to appear and to be gone again. */
  rise: 0.03,
  decay: 0.42,
  segments: 9,
  /** Metres: length along the wall, height above the floor, sideways throw of the kinks. */
  span: 1.2,
  height: 1.55,
  kink: 0.42,
  width: 0.05,
  arcGain: 3.2,
  haloSize: 1.7,
  haloGain: 0.22,
  sparksPerPlace: 14,
  /** Seconds between two showers at one place: least, and spread on top. */
  showerEvery: 3.5,
  showerSpread: 3,
  sparkLife: 0.85,
  sparkFall: 6,
  sparkGain: 2.6,
} as const;

/** Which place discharges at time `t`, and how bright it is, 0..1. */
export function dischargeAt(t: number, places: number): { place: number; level: number } {
  const slot = Math.floor(t / FAULTS.slot);
  const age = t - slot * FAULTS.slot;
  const fade = Math.max(0, 1 - age / FAULTS.decay);
  return { place: slot % places, level: Math.min(1, age / FAULTS.rise) * fade * fade };
}
