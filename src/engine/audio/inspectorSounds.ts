/** The rogue inspectors: a stamp and two falling notes before contact, a closing stamp at the end. */
import { bp, hp, lp, n, type SectorSoundDef, z } from './soundSetKit';

const ONCE = { pitchVar: 0, reverb: 0.3, delay: 0, maxPerFrame: 1, minGapTicks: 30 } as const;
const stamp = (at: number) => [
  z({ freq: 96, attack: 0.001, sustain: 0.02, release: 0.12, shape: 1, slide: -1, volume: 0.9 }, at),
  n('white', 0.05, bp(1700, 1.4), { attack: 0.001, at, gain: 0.6 }),
];

export const INSPECTOR_SOUNDS: Record<string, SectorSoundDef> = {
  // Two stamps on a desk, then a tone that falls: somebody has noticed you.
  inspector_warn: {
    layers: [
      ...stamp(0),
      ...stamp(0.17),
      z({ freq: 392, attack: 0.02, sustain: 0.16, release: 0.2, shape: 2, volume: 0.42 }, 0.36),
      z({ freq: 294, attack: 0.02, sustain: 0.24, release: 0.4, shape: 2, volume: 0.42 }, 0.62),
    ],
    gain: 0.62,
    ...ONCE,
  },
  // One stamp and the folder closes.
  inspector_beaten: {
    layers: [...stamp(0), n('brown', 0.2, lp(700), { attack: 0.004, at: 0.12, gain: 0.7 })],
    gain: 0.55,
    ...ONCE,
  },
  // The same with a rising answer.
  inspector_met: {
    layers: [
      ...stamp(0),
      z({ freq: 294, attack: 0.01, sustain: 0.08, release: 0.16, shape: 0, volume: 0.45 }, 0.16),
      z({ freq: 440, attack: 0.01, sustain: 0.12, release: 0.35, shape: 0, volume: 0.45 }, 0.3),
      n('white', 0.03, hp(3000), { attack: 0.001, at: 0.3, gain: 0.3 }),
    ],
    gain: 0.55,
    ...ONCE,
  },
};

export const INSPECTOR_EVENT_SOUNDS: Record<string, string> = {
  'inspector:warn': 'inspector_warn',
  'inspector:beaten': 'inspector_beaten',
  'inspector:met': 'inspector_met',
};
