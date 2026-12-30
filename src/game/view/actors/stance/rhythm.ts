/** The timing of the menace: long stillness, sudden moves. Pure functions of time and seed. */

const fract = (x: number) => x - Math.floor(x);
/** 0 to 1 for a whole number and a seed. */
const roll = (i: number, seed: number) => fract(Math.sin(i * 127.1 + seed * 311.7) * 43758.5453);

const place = (n: number, seed: number, still: number) =>
  roll(n, seed + 0.37) < still ? 0 : roll(n, seed) * 2 - 1;

export interface Twitch {
  /** Seconds between two moments at which it may move. */
  readonly every: number;
  /** Seconds a move takes. */
  readonly takes: number;
  /** Share of the moments that pass without a move away from rest. */
  readonly still: number;
}

/** Where a twitching part stands, -1 to 1: it holds a place, then is at the next one within `takes`. */
export function twitch(t: number, seed: number, every: number, takes: number, still: number): number {
  const at = t / every + seed * 17;
  const i = Math.floor(at);
  const k = Math.min(1, ((at - i) * every) / takes);
  const from = place(i - 1, seed, still);
  return from + (place(i, seed, still) - from) * k * (2 - k);
}

/** A swing that lingers at both ends and is through the middle in a blink. `p` is -1 to 1. */
export const snap = (p: number, hard: number): number => {
  const a = Math.min(1, Math.abs(p));
  return Math.sign(p) * (a + (1 - (1 - a) ** 4 - a) * hard);
};

/** Reached in the first `share` of the time and then held: 0 to 1. */
export function strikeInto(x: number, share: number): number {
  const k = Math.min(1, Math.max(0, x / share));
  return 1 - (1 - k) ** 3;
}

/** Seconds between two breaks of a part, and how long it stays out of place. */
const BREAKS = [1.3, 0.075] as const;
/** -1 or 1 for a blink now and then, else 0. */
export function glitch(t: number, seed: number): number {
  const at = t / BREAKS[0] + seed * 23;
  const i = Math.floor(at);
  if ((at - i) * BREAKS[0] > BREAKS[1] || roll(i, seed) < 0.4) return 0;
  return roll(i, seed + 0.2) < 0.5 ? -1 : 1;
}

/** Which of two guards it holds: it changes at moments that are never evenly apart. */
export function guard(t: number, seed: number, every: number): boolean {
  const at = t / every + seed * 13;
  const i = Math.floor(at);
  // Some moments pass without a change.
  let n = 0;
  for (let k = i - 3; k <= i; k++) if (roll(k, seed + 0.11) > 0.3) n = k;
  return Math.abs(n) % 2 === 1;
}
