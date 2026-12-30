/**
 * One short sound per combo on enemies, and one for the spark of a melee finisher. Pure data, merged into `SOUNDS`. They sit under the hits, and a
 * crowd never plays more than two of a kind in one frame. The ticks of a slag cloud stay silent.
 */
import { bp, hp, lp, n, type SectorSoundDef, z } from './soundSetKit';

const CROWD = { pitchVar: 0.05, reverb: 0.15, delay: 0, maxPerFrame: 1, minGapTicks: 6 } as const;

export const COMBO_SOUNDS: Record<string, SectorSoundDef> = {
  // A dull discharge with a crackle on top.
  combo_overload: {
    layers: [
      z({ freq: 70, attack: 0.002, sustain: 0.04, release: 0.28, shape: 1, slide: -0.6, volume: 0.9 }),
      n('white', 0.22, bp(3600, 1.4), { attack: 0.001, tremolo: 38, gain: 0.4 }),
    ],
    gain: 0.6,
    ...CROWD,
  },
  // Something thick bursts and keeps hissing for a moment.
  combo_volatile_slag: {
    layers: [
      z({ freq: 110, attack: 0.004, sustain: 0.05, release: 0.2, shape: 0, slide: -1.2, volume: 0.7 }),
      n('brown', 0.35, lp(700), { attack: 0.01, gain: 0.7 }),
      n('pink', 0.65, bp(1800, 0.8), { attack: 0.12, at: 0.08, gain: 0.25 }),
    ],
    gain: 0.55,
    ...CROWD,
  },
  // Water on hot metal.
  combo_thermal_shock: {
    layers: [
      n('white', 0.55, hp(2600), { attack: 0.006, gain: 0.45 }),
      z({ freq: 190, attack: 0.002, release: 0.12, shape: 1, volume: 0.5 }),
    ],
    gain: 0.5,
    ...CROWD,
  },
  // Acid: a low wet sizzle that sinks.
  combo_corrosive_melt: {
    layers: [
      n('pink', 0.5, bp(950, 1.6), { attack: 0.02, tremolo: 17, gain: 0.6 }),
      z({ freq: 240, attack: 0.01, sustain: 0.05, release: 0.3, shape: 0, slide: -1.5, volume: 0.4 }),
    ],
    gain: 0.5,
    ...CROWD,
  },
  // Ice breaks: a hard crack, then small pieces.
  combo_shatter: {
    layers: [
      n('white', 0.05, hp(1800), { attack: 0.001, gain: 0.7 }),
      z({ freq: 2350, attack: 0.001, release: 0.09, shape: 1, volume: 0.4 }, 0.01),
      z({ freq: 3120, attack: 0.001, release: 0.12, shape: 0, volume: 0.3 }, 0.06),
      z({ freq: 2780, attack: 0.001, release: 0.14, shape: 0, volume: 0.22 }, 0.12),
    ],
    gain: 0.5,
    ...CROWD,
  },
  // The spark of a melee finisher: one dry snap and a thread of crackle, lighter than an overload.
  finisher_arc: {
    layers: [
      z({ freq: 1650, attack: 0.001, release: 0.06, shape: 2, slide: -8, volume: 0.45 }),
      n('white', 0.14, bp(5200, 2.2), { attack: 0.001, tremolo: 60, gain: 0.45 }),
    ],
    gain: 0.45,
    ...CROWD,
  },
};

export const COMBO_EVENT_SOUNDS: Record<string, string> = {
  'ailmentCombo:overload': 'combo_overload',
  'ailmentCombo:volatile_slag': 'combo_volatile_slag',
  'ailmentCombo:thermal_shock': 'combo_thermal_shock',
  'ailmentCombo:corrosive_melt': 'combo_corrosive_melt',
  'ailmentCombo:shatter': 'combo_shatter',
  'heroEffect:arc': 'finisher_arc',
};
