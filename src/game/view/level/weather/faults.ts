import { viewRng } from '../rng';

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
  segments: 18,
  /** Large bends of a discharge, and the share of the small jags on each segment. */
  bends: 5,
  jag: 0.35,
  /** Metres: length along the wall, height above the floor, sideways throw of the kinks. */
  span: 1.7,
  height: 1.55,
  kink: 0.6,
  width: 0.06,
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

/** Which shower of a place runs at time `t`, and its age in seconds. `own` is the number of the place, 0..1. */
export function showerAt(t: number, own: number): { shower: number; age: number } {
  const every = own * FAULTS.showerSpread + FAULTS.showerEvery;
  const turn = t / every + own;
  const shower = Math.floor(turn);
  return { shower, age: (turn - shower) * every };
}

/** The random numbers of each place: one for its rhythm, four for every spark. */
export function sparkThrows(count: number, seed: number): { own: number; grains: number[] }[] {
  const rng = viewRng(seed ^ 0x5bab);
  return Array.from({ length: count }, () => ({
    own: rng(),
    grains: Array.from({ length: FAULTS.sparksPerPlace * 4 }, rng),
  }));
}
