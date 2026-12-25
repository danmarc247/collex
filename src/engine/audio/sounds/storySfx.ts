/**
 * Diegetic story one-shot SFX for Ink `#sfx:` tags and mood types for `#mood:` ambience ducking.
 * Pure data, merged into `SOUNDS` (never added to `EVENT_SOUNDS`).
 */
import { bp, hp, lp, n, type SectorSoundDef, z } from '../soundSetKit';

export type { StoryMood } from '../api';

export const STORY_SFX_SOUNDS = {
  story_slate: {
    layers: [
      // Clapperboard wood/acrylic clap: crisp dry snap + sharp hollow knock
      n('white', 0.045, bp(2600, 1.8), { attack: 0.001, gain: 0.9 }),
      z(
        {
          freq: 740,
          attack: 0.001,
          sustain: 0.015,
          release: 0.065,
          shape: 1,
          slide: -5.5,
          volume: 0.95,
        },
        0,
        0.95,
      ),
      z(
        {
          freq: 310,
          attack: 0.001,
          sustain: 0.01,
          release: 0.055,
          shape: 0,
          slide: -2.4,
          volume: 0.8,
        },
        0.004,
        0.8,
      ),
    ],
    gain: 0.72,
    pitchVar: 0.04,
    reverb: 0.45,
    delay: 0.15,
    maxPerFrame: 2,
  },
  story_clank: {
    layers: [
      // Heavy brass breaker / metal canister clank: clangorous overtones + damped thud
      z(
        {
          freq: 520,
          attack: 0.002,
          sustain: 0.03,
          release: 0.19,
          shape: 2,
          slide: -1.8,
          modulation: 28,
          volume: 0.9,
        },
        0,
        0.9,
      ),
      z(
        {
          freq: 1180,
          attack: 0.001,
          sustain: 0.02,
          release: 0.14,
          shape: 1,
          slide: -2.2,
          volume: 0.75,
        },
        0.003,
        0.72,
      ),
      n('brown', 0.09, bp(420, 2.2), { attack: 0.002, gain: 0.78 }),
    ],
    gain: 0.74,
    pitchVar: 0.05,
    reverb: 0.55,
    delay: 0.2,
    maxPerFrame: 2,
  },
  story_stamp: {
    layers: [
      // Inked desk stamp: heavy rubber thump + crisp paper slap
      z(
        {
          freq: 145,
          attack: 0.002,
          sustain: 0.02,
          release: 0.09,
          shape: 0,
          slide: -4.2,
          volume: 1,
        },
        0,
        1,
      ),
      n('pink', 0.055, bp(1450, 1.5), { attack: 0.002, sweep: 0.5, gain: 0.72 }),
      n('brown', 0.08, lp(260), { at: 0.004, attack: 0.002, gain: 0.82 }),
    ],
    gain: 0.76,
    pitchVar: 0.04,
    reverb: 0.35,
    delay: 0.1,
    maxPerFrame: 2,
  },
  story_click: {
    layers: [
      // Brass toggle switch / board pin: tight mechanical detent snap
      n('white', 0.024, hp(2600, 1.4), { attack: 0.001, gain: 0.85 }),
      z(
        {
          freq: 1640,
          attack: 0.001,
          sustain: 0.008,
          release: 0.032,
          shape: 5,
          slide: -6,
          volume: 0.85,
        },
        0,
        0.85,
      ),
      z(
        {
          freq: 620,
          attack: 0.001,
          sustain: 0.006,
          release: 0.028,
          shape: 1,
          volume: 0.7,
        },
        0.012,
        0.68,
      ),
    ],
    gain: 0.68,
    pitchVar: 0.05,
    reverb: 0.32,
    delay: 0.08,
    maxPerFrame: 2,
  },
  story_crack: {
    layers: [
      // Sharp glass/clipboard crack: transient whip + splintering upper hiss
      n('white', 0.06, bp(3400, 1.4), { attack: 0.001, sweep: 0.45, gain: 0.95 }),
      z(
        {
          freq: 980,
          attack: 0.001,
          sustain: 0.012,
          release: 0.08,
          shape: 2,
          slide: -8,
          bitCrush: 0.12,
          volume: 0.9,
        },
        0,
        0.9,
      ),
      n('pink', 0.12, hp(1800, 1.2), { at: 0.018, attack: 0.002, sweep: 0.6, gain: 0.62 }),
    ],
    gain: 0.78,
    pitchVar: 0.06,
    reverb: 0.58,
    delay: 0.22,
    maxPerFrame: 2,
  },
  story_rain_hush: {
    layers: [
      // Sudden rain drop-off / damp hush settling over plating
      n('pink', 0.48, bp(1350, 1.1), { attack: 0.03, sweep: 0.32, gain: 0.8 }),
      n('brown', 0.56, lp(320), { at: 0.02, attack: 0.06, sweep: 0.5, gain: 0.72 }),
    ],
    gain: 0.62,
    pitchVar: 0.03,
    reverb: 0.75,
    delay: 0.25,
    maxPerFrame: 1,
  },
  story_static: {
    layers: [
      // VHF telemetry / recording static burst with squelch edges
      n('white', 0.22, bp(2200, 2.2), { attack: 0.006, tremolo: 14, gain: 0.85 }),
      n('pink', 0.26, bp(980, 1.6), { at: 0.01, attack: 0.01, gain: 0.65 }),
      z(
        {
          freq: 1480,
          attack: 0.002,
          sustain: 0.04,
          release: 0.08,
          shape: 0,
          filter: 700,
          volume: 0.55,
        },
        0,
        0.5,
      ),
    ],
    gain: 0.64,
    pitchVar: 0.04,
    reverb: 0.48,
    delay: 0.28,
    maxPerFrame: 1,
  },
  story_pen: {
    layers: [
      // Quick nib scratch across dry ledger paper
      n('white', 0.085, bp(3900, 2.8), { attack: 0.008, sweep: 1.25, gain: 0.82 }),
      n('pink', 0.06, bp(2100, 2.4), { at: 0.035, attack: 0.006, sweep: 0.85, gain: 0.68 }),
    ],
    gain: 0.6,
    pitchVar: 0.06,
    reverb: 0.24,
    delay: 0.06,
    maxPerFrame: 2,
  },
  story_flood: {
    layers: [
      // Dark water surge / flooded grate slosh
      n('brown', 0.55, lp(290), { attack: 0.06, sweep: 0.65, gain: 0.9 }),
      n('pink', 0.48, bp(760, 1.3), { at: 0.04, attack: 0.05, sweep: 0.48, gain: 0.72 }),
      z(
        {
          freq: 110,
          attack: 0.04,
          sustain: 0.14,
          release: 0.28,
          shape: 0,
          slide: -0.9,
          volume: 0.7,
        },
        0.02,
        0.65,
      ),
    ],
    gain: 0.7,
    pitchVar: 0.04,
    reverb: 0.72,
    delay: 0.3,
    maxPerFrame: 1,
  },
  story_glass: {
    layers: [
      // Prisms and bulbs spilling and shattering across concrete
      n('white', 0.14, hp(3200, 1.3), { attack: 0.002, sweep: 0.65, gain: 0.88 }),
      z(
        {
          freq: 2640,
          attack: 0.001,
          sustain: 0.02,
          release: 0.16,
          shape: 0,
          slide: -2.5,
          volume: 0.85,
        },
        0,
        0.85,
      ),
      z(
        {
          freq: 3420,
          attack: 0.001,
          sustain: 0.015,
          release: 0.18,
          shape: 1,
          slide: -1.8,
          volume: 0.75,
        },
        0.045,
        0.78,
      ),
      z(
        {
          freq: 2180,
          attack: 0.002,
          sustain: 0.015,
          release: 0.22,
          shape: 0,
          slide: -1.2,
          volume: 0.7,
        },
        0.1,
        0.72,
      ),
      n('pink', 0.24, bp(4400, 1.8), { at: 0.05, attack: 0.005, sweep: 0.55, gain: 0.68 }),
    ],
    gain: 0.74,
    pitchVar: 0.05,
    reverb: 0.68,
    delay: 0.32,
    maxPerFrame: 1,
  },
  story_swing: {
    layers: [
      // Baton / heavy arm sweep through air
      n('pink', 0.17, bp(640, 1.5), { attack: 0.025, sweep: 1.65, gain: 0.92 }),
      z(
        {
          freq: 210,
          attack: 0.02,
          sustain: 0.03,
          release: 0.11,
          shape: 0,
          slide: -2.8,
          volume: 0.75,
        },
        0.015,
        0.72,
      ),
    ],
    gain: 0.7,
    pitchVar: 0.06,
    reverb: 0.38,
    delay: 0.12,
    maxPerFrame: 2,
  },
} satisfies Record<string, SectorSoundDef>;

export const STORY_SFX: Readonly<Record<string, keyof typeof STORY_SFX_SOUNDS>> = {
  slate: 'story_slate',
  clank: 'story_clank',
  stamp: 'story_stamp',
  click: 'story_click',
  crack: 'story_crack',
  rain_hush: 'story_rain_hush',
  static: 'story_static',
  pen: 'story_pen',
  flood: 'story_flood',
  glass: 'story_glass',
  swing: 'story_swing',
};
