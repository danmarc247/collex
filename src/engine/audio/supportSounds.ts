/**
 * The support enemies: shield, repair, call and turret. Pure data, merged into `SOUNDS`. Falling and
 * rising pitches tell a stopped action from a running one, so nobody needs the colour of the marks.
 */
import { bp, hp, lp, n, type SectorSoundDef, z } from './soundSetKit';

const ONE = { pitchVar: 0.04, reverb: 0.15, delay: 0, maxPerFrame: 1, minGapTicks: 5 } as const;

export const SUPPORT_SOUNDS: Record<string, SectorSoundDef> = {
  // A shot on a heavy plate: dull, no ring of a hit.
  support_shield_block: {
    layers: [
      z({ freq: 210, attack: 0.001, sustain: 0.01, release: 0.09, shape: 1, slide: -1, volume: 0.7 }),
      n('white', 0.05, bp(2100, 2), { attack: 0.001, gain: 0.5 }),
    ],
    gain: 0.5,
    ...ONE,
  },
  // The plate falls on the floor.
  support_shield_drop: {
    layers: [
      z({ freq: 92, attack: 0.002, sustain: 0.03, release: 0.3, shape: 1, slide: -0.7, volume: 0.9 }),
      n('white', 0.12, bp(1500, 1.2), { attack: 0.001, gain: 0.5 }),
      n('white', 0.08, bp(1900, 1.4), { attack: 0.001, at: 0.16, gain: 0.3 }),
    ],
    gain: 0.6,
    ...ONE,
  },
  // It is lifted and locks.
  support_shield_raise: {
    layers: [
      z({ freq: 130, attack: 0.03, sustain: 0.06, release: 0.08, shape: 0, slide: 1.6, volume: 0.6 }),
      n('white', 0.04, hp(2400), { attack: 0.001, at: 0.16, gain: 0.5 }),
    ],
    gain: 0.5,
    ...ONE,
  },
  // Two soft rising tones over a hum.
  support_mend: {
    layers: [
      z({ freq: 330, attack: 0.02, sustain: 0.08, release: 0.14, shape: 0, volume: 0.5 }),
      z({ freq: 495, attack: 0.02, sustain: 0.08, release: 0.22, shape: 0, volume: 0.5 }, 0.13),
      n('brown', 0.45, lp(500), { attack: 0.08, tremolo: 14, gain: 0.4 }),
    ],
    gain: 0.45,
    ...ONE,
  },
  // The same tones the other way round, cut short.
  support_mend_cut: {
    layers: [
      z({ freq: 495, attack: 0.002, sustain: 0.03, release: 0.05, shape: 0, volume: 0.5 }),
      z({ freq: 290, attack: 0.002, sustain: 0.03, release: 0.12, shape: 0, slide: -2, volume: 0.5 }, 0.07),
    ],
    gain: 0.45,
    ...ONE,
  },
  // A horn, two notes; long enough to turn round.
  support_call: {
    layers: [
      z({ freq: 175, attack: 0.05, sustain: 0.28, release: 0.12, shape: 2, volume: 0.55 }),
      z({ freq: 233, attack: 0.05, sustain: 0.4, release: 0.25, shape: 2, volume: 0.55 }, 0.4),
      n('pink', 0.9, bp(700, 1), { attack: 0.1, gain: 0.25 }),
    ],
    gain: 0.6,
    ...ONE,
  },
  // The horn chokes.
  support_call_cut: {
    layers: [
      z({ freq: 233, attack: 0.004, sustain: 0.05, release: 0.16, shape: 2, slide: -3, volume: 0.6 }),
      n('pink', 0.12, bp(600, 1.2), { attack: 0.004, gain: 0.4 }),
    ],
    gain: 0.5,
    ...ONE,
  },
  // Two bodies land.
  support_arrive: {
    layers: [
      z({ freq: 78, attack: 0.002, sustain: 0.03, release: 0.18, shape: 0, slide: -0.8, volume: 0.9 }),
      z({ freq: 84, attack: 0.002, sustain: 0.03, release: 0.18, shape: 0, slide: -0.8, volume: 0.8 }, 0.09),
      n('brown', 0.3, lp(900), { attack: 0.004, gain: 0.6 }),
    ],
    gain: 0.6,
    ...ONE,
  },
  // A servo and three ticks: three shots will follow.
  support_turret_aim: {
    layers: [
      z({ freq: 260, attack: 0.03, sustain: 0.18, release: 0.08, shape: 1, slide: 0.8, volume: 0.35 }),
      n('white', 0.025, hp(3200), { attack: 0.001, at: 0.3, gain: 0.5 }),
      n('white', 0.025, hp(3200), { attack: 0.001, at: 0.42, gain: 0.5 }),
      n('white', 0.025, hp(3200), { attack: 0.001, at: 0.54, gain: 0.5 }),
    ],
    gain: 0.45,
    ...ONE,
  },
  support_turret_fire: {
    layers: [
      z({ freq: 420, attack: 0.001, sustain: 0.01, release: 0.08, shape: 2, slide: -4, volume: 0.6 }),
      n('white', 0.06, bp(1700, 1), { attack: 0.001, gain: 0.5 }),
    ],
    gain: 0.45,
    ...ONE,
  },
};

export const SUPPORT_EVENT_SOUNDS: Record<string, string> = {
  'support:carrier:block': 'support_shield_block',
  'support:carrier:drop': 'support_shield_drop',
  'support:carrier:raise': 'support_shield_raise',
  'support:repairer:mend': 'support_mend',
  'support:repairer:cut': 'support_mend_cut',
  'support:caller:call': 'support_call',
  'support:caller:cut': 'support_call_cut',
  'support:caller:arrive': 'support_arrive',
  'support:turret:aim': 'support_turret_aim',
  'support:turret:fire': 'support_turret_fire',
};
