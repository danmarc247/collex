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

/** Brightness factor 0..1 of light `index` at `tick` (60 ticks per second). */
export function flickerLevel(kind: Flicker, index: number, tick: number): number {
  switch (kind) {
    case 'steady':
      return 1;
    case 'buzz': {
      // Mostly on, with fast shallow jitter and a rare one-frame dip.
      // Space possible dips twenty ticks apart, staggered across lights.
      const j = (tick + index) % 20 === 0 ? hash(index * 7919 + tick) : 1;
      return j < 0.4 ? 0.45 : 0.92 + 0.08 * hash(index * 31 + (tick >> 1));
    }
    case 'dying': {
      // Bursts: windows of ~0.4 s are either dark, stuttering or lit.
      // Keep large changes at least twelve ticks apart, including window edges.
      const halfWindow = Math.floor(tick / 12);
      const window = hash(index * 131 + Math.floor(halfWindow / 2));
      if (window < 0.35) return 0.04;
      if (window < 0.6) return hash(index * 17 + halfWindow) < 0.5 ? 0.1 : 1;
      return 0.85 + 0.15 * hash(index + tick);
    }
    case 'strobe':
      return Math.floor((tick + index * 7) / 10) % 2 === 0 ? 1 : 0.02;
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
