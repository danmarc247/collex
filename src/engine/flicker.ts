/**
 * Light misbehaviour shared by the renderer and the audio engine, so a flickering tube is seen
 * and heard in step. Pure function of the light index and the simulation tick: deterministic.
 */
export type Flicker = 'steady' | 'buzz' | 'dying' | 'strobe' | 'pulse';

function hash(n: number): number {
  let h = (n | 0) * 0x9e3779b1;
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 0x100000000;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * Ticks of one flicker window. Each kind may leave its lit level at most once per window, at a nearly fixed
 * place in it, so no 60 ticks ever hold more than 3 flashes (photosensitive safety, WCAG 2.3.1).
 * Changes that stay above 80 % brightness do not count as flashes.
 */
const WINDOW = { buzz: 24, dying: 30, strobe: 24 } as const;
const STROBE_LIT_TICKS = 10;
const DROPOUT = { from: 12, ticks: 4 } as const;

/** Brightness factor 0..1 of light `index` at `tick` (60 ticks per second). */
export function flickerLevel(kind: Flicker, index: number, tick: number): number {
  switch (kind) {
    case 'steady':
      return 1;
    case 'buzz': {
      // Mostly on, with fast shallow jitter; in every second window or so a one-tick dip.
      const seed = index * 7919 + Math.floor(tick / WINDOW.buzz);
      const dip = hash(seed) < 0.48 && mod(tick, WINDOW.buzz) === Math.floor(hash(seed + 0x5bd1) * 4);
      return dip ? 0.45 : 0.92 + 0.08 * hash(index * 31 + (tick >> 1));
    }
    case 'dying': {
      // Windows of half a second are dark, lit, or lit with one short dropout.
      const state = hash(index * 131 + Math.floor(tick / WINDOW.dying));
      if (state < 0.35) return 0.04;
      const at = mod(tick, WINDOW.dying) - DROPOUT.from;
      if (state < 0.7 && at >= 0 && at < DROPOUT.ticks) return 0.1;
      return 0.85 + 0.15 * hash(index + tick);
    }
    case 'strobe':
      return mod(tick + index * 7, WINDOW.strobe) < STROBE_LIT_TICKS ? 1 : 0.02;
    case 'pulse':
      return 0.55 + 0.45 * Math.sin((tick + index * 37) * 0.045);
  }
}

/**
 * The same light with *Reduce flashing* on: a slow dimming between 65 % and full brightness that changes by
 * less than 10 % of full brightness per second and never strikes.
 */
export function calmFlickerLevel(kind: Flicker, index: number, tick: number): number {
  if (kind === 'steady') return 1;
  return 0.825 + 0.175 * Math.sin((tick + index * 97) * 0.009);
}

/** True on the tick a light snaps from dark to lit: the moment a ballast "tink" is heard. */
export function flickerStruck(kind: Flicker, index: number, tick: number): boolean {
  if (kind === 'steady' || kind === 'pulse') return false;
  return flickerLevel(kind, index, tick) > 0.6 && flickerLevel(kind, index, tick - 1) <= 0.6;
}
