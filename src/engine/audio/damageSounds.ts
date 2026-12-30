/**
 * What a hit sounds like per damage type, and the breath a dodge at the last moment gives back. Pure data,
 * merged into `SOUNDS`. A plain hit keeps the thud of `hit`; these four each lack its low body, so two
 * types never blur into one. A crowd plays at most two of a kind in one frame.
 */
import { bp, hp, lp, n, type SectorSoundDef, z } from './soundSetKit';

const CROWD = { reverb: 0.2, delay: 0.04, maxPerFrame: 2, minGapTicks: 3 } as const;

export const DAMAGE_SOUNDS: Record<string, SectorSoundDef> = {
  // Heat: a soft whoof that opens upward, with a few embers.
  hit_burn: {
    layers: [
      n('brown', 0.2, lp(1100), { attack: 0.004, gain: 1 }),
      n('pink', 0.16, bp(2300, 0.9), { attack: 0.012, tremolo: 26, gain: 0.4 }),
      z({ freq: 128, attack: 0.002, release: 0.13, shape: 1, slide: -1.4, volume: 0.6 }),
    ],
    gain: 0.85,
    pitchVar: 0.07,
    ...CROWD,
  },
  // Poison: a wet pop and a bubble that rises after it.
  hit_poison: {
    layers: [
      z({ freq: 210, attack: 0.003, release: 0.1, shape: 0, slide: 4, volume: 0.8 }),
      z({ freq: 320, attack: 0.003, release: 0.08, shape: 0, slide: 6, volume: 0.45 }, 0.07),
      n('pink', 0.12, bp(620, 2.4), { attack: 0.004, gain: 0.7 }),
    ],
    gain: 0.8,
    pitchVar: 0.09,
    ...CROWD,
  },
  // Shock: a dry snap with a buzz.
  hit_shock: {
    layers: [
      n('white', 0.035, hp(3600), { attack: 0.001, gain: 0.8 }),
      z({ freq: 118, attack: 0.001, sustain: 0.02, release: 0.09, shape: 2, slide: -1, volume: 0.5 }),
      n('white', 0.12, bp(4300, 3), { attack: 0.001, tremolo: 72, gain: 0.45 }),
    ],
    gain: 0.75,
    pitchVar: 0.06,
    ...CROWD,
  },
  // Cryo: a hard tick on glass and two small splinters.
  hit_cryo: {
    layers: [
      z({ freq: 1720, attack: 0.001, release: 0.1, shape: 1, volume: 0.5 }),
      z({ freq: 2580, attack: 0.001, release: 0.12, shape: 0, volume: 0.3 }, 0.03),
      n('white', 0.05, bp(5600, 1.4), { attack: 0.001, gain: 0.5 }),
    ],
    gain: 0.7,
    pitchVar: 0.05,
    ...CROWD,
  },
  // Energy back: a short breath in and two clean tones upward.
  precise_dodge: {
    layers: [
      n('pink', 0.16, hp(2200), { attack: 0.09, gain: 0.4 }),
      z({ freq: 523, attack: 0.004, release: 0.12, shape: 0, volume: 0.6 }, 0.05),
      z({ freq: 784, attack: 0.004, release: 0.2, shape: 0, volume: 0.6 }, 0.11),
    ],
    gain: 0.6,
    pitchVar: 0,
    reverb: 0.2,
    delay: 0.05,
    maxPerFrame: 1,
  },
};

export const DAMAGE_EVENT_SOUNDS: Record<string, string> = {
  'hit:burn': 'hit_burn',
  'hit:poison': 'hit_poison',
  'hit:shock': 'hit_shock',
  'hit:cryo': 'hit_cryo',
  preciseDodge: 'precise_dodge',
};
