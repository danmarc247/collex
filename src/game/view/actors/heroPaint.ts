import type { Paint } from './hero-geo';

/** Hero palette (GAME.md paint colours: cyan accent, crimson as the one warm note). */
export const PAINT = {
  shell: { color: 0xf1f2f4, rough: 0.16, metal: 0.04, coat: 1 },
  visor: { color: 0x040507, rough: 0.04, metal: 0.7, coat: 1 },
  suit: { color: 0x121318, rough: 0.62, metal: 0.08 },
  carapace: { color: 0x262931, rough: 0.34, metal: 0.45, coat: 0.3 },
  bronze: { color: 0x9a7a52, rough: 0.3, metal: 0.9 },
  alloy: { color: 0xa3aab4, rough: 0.28, metal: 0.88 },
  crimson: { color: 0xa50f27, rough: 0.2, metal: 0.25, coat: 1, glow: 0.35 },
  lining: { color: 0x7d0c1f, rough: 0.58, metal: 0.05 },
  coat: { color: 0x1b1d23, rough: 0.5, metal: 0.1, coat: 0.15 },
  greave: { color: 0xe4e6ea, rough: 0.22, metal: 0.1, coat: 0.8 },
  boot: { color: 0x0d0e11, rough: 0.4, metal: 0.3 },
  sole: { color: 0x2a2c31, rough: 0.7, metal: 0.2 },
  glove: { color: 0x0b0c0f, rough: 0.48, metal: 0.15 },
  cyan: { color: 0x37e6ff, rough: 0.3, metal: 0, glow: 2.6 },
} as const satisfies Record<string, Paint>;
