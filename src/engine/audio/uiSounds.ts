import { bp, noiseLayer as n, type SectorSoundDef as SoundDef, z } from './soundSetKit';
export const UI_SOUND_DEFS = {
  // --- UI ---------------------------------------------------------------------------------------
  ui_typing: {
    layers: [n({ color: 'pink', dur: 0.012, attack: 0.001, release: 0.009, filter: bp(1550, 1.4) })],
    gain: 0.042,
    pitchVar: 0.12,
    reverb: 0,
    delay: 0,
    maxPerFrame: 1,
  },
  /** One word of a text over the game: a round, low "boop" below the menu clicks. */
  ui_word: {
    layers: [z({ freq: 410, attack: 0.004, sustain: 0.01, release: 0.05, shape: 0 })],
    gain: 0.09,
    pitchVar: 0.03,
    reverb: 0,
    delay: 0,
    maxPerFrame: 1,
  },
  ui_hover: {
    layers: [z({ freq: 1080, release: 0.018, shape: 0 })],
    gain: 0.055,
    pitchVar: 0.02,
    reverb: 0,
    delay: 0,
    maxPerFrame: 1,
  },
  ui_click: {
    layers: [z({ freq: 900, release: 0.03, shape: 5, filter: -4000 })],
    gain: 0.22,
    pitchVar: 0.02,
    reverb: 0.05,
    delay: 0,
    maxPerFrame: 1,
  },
  ui_open: {
    layers: [
      n({ color: 'pink', dur: 0.15, attack: 0.1, release: 0.04, filter: bp(1200, 2), sweep: 2.5 }),
      z({ freq: 1400, release: 0.03, shape: 1 }, 0.12, 0.5),
    ],
    gain: 0.25,
    pitchVar: 0,
    reverb: 0.05,
    delay: 0,
    maxPerFrame: 1,
  },
  ui_close: {
    layers: [
      n({ color: 'pink', dur: 0.15, attack: 0.01, release: 0.13, filter: bp(2400, 2), sweep: 0.4 }),
      z({ freq: 700, release: 0.03, shape: 1 }, 0.1, 0.5),
    ],
    gain: 0.25,
    pitchVar: 0,
    reverb: 0.05,
    delay: 0,
    maxPerFrame: 1,
  },
  ui_deny: {
    layers: [z({ freq: 140, sustain: 0.1, release: 0.05, shape: 5, filter: -900 })],
    gain: 0.3,
    pitchVar: 0,
    reverb: 0,
    delay: 0,
    maxPerFrame: 1,
  },
  ui_equip: {
    layers: [
      z({ freq: 260, release: 0.05, shape: 1 }),
      n({ color: 'white', dur: 0.03, attack: 0.001, release: 0.025, filter: bp(2600, 2) }, 0, 0.6),
    ],
    gain: 0.3,
    pitchVar: 0.02,
    reverb: 0.05,
    delay: 0,
    maxPerFrame: 1,
  },
  ui_tab: {
    layers: [z({ freq: 1300, release: 0.025, shape: 1 })],
    gain: 0.18,
    pitchVar: 0.02,
    reverb: 0,
    delay: 0,
    maxPerFrame: 1,
  },
  /** Health fell below the warning limit: two falling buzzer tones, low enough to sit under combat. */
  ui_low_health: {
    layers: [
      z({ freq: 330, attack: 0.005, sustain: 0.09, release: 0.06, shape: 2, filter: -1800 }),
      z({ freq: 220, attack: 0.005, sustain: 0.14, release: 0.16, shape: 2, filter: -1400 }, 0.17),
    ],
    gain: 0.4,
    pitchVar: 0,
    reverb: 0.1,
    delay: 0,
    maxPerFrame: 1,
  },
} satisfies Record<string, SoundDef>;
