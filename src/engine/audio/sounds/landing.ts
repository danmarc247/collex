/** Broken furniture that comes down, by material and weight. Quiet: the break itself is the loud part. */
import { bp, hp, lp, n, type SectorSoundDef, z } from '../soundSetKit';

const near = { reverb: 0.3, delay: 0, maxPerFrame: 2, maxDist: 16 } as const;

export const LANDING_SOUNDS: Readonly<Record<string, SectorSoundDef>> = {
  /** Thin metal that claps flat and rattles. */
  land_sheet: {
    layers: [
      z({ freq: 410, release: 0.2, shape: 0, modulation: 2.7, volume: 0.6 }),
      n('white', 0.22, bp(2600, 4), { attack: 0.001, tremolo: 34, gain: 0.55 }),
    ],
    ...near,
    gain: 0.34,
    pitchVar: 0.14,
  },
  land_block: {
    layers: [
      z({ freq: 130, release: 0.13, shape: 0, slide: -2 }),
      n('pink', 0.12, bp(900, 1.4), { attack: 0.001, gain: 0.7 }),
    ],
    ...near,
    gain: 0.4,
    pitchVar: 0.1,
  },
  land_heavy: {
    layers: [
      z({ freq: 62, release: 0.26, shape: 0, slide: -1.6 }),
      n('brown', 0.3, lp(420), { attack: 0.002, gain: 0.9 }),
      n('white', 0.16, bp(1700, 3), { attack: 0.001, tremolo: 26, gain: 0.3 }),
    ],
    ...near,
    gain: 0.55,
    pitchVar: 0.07,
  },
  land_glass: {
    layers: [
      n('white', 0.16, hp(5200), { attack: 0.0005, tremolo: 52, gain: 0.7 }),
      z({ freq: 4100, release: 0.06, shape: 0, slide: -22, volume: 0.35 }),
    ],
    ...near,
    gain: 0.3,
    pitchVar: 0.12,
  },
};
