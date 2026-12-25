/**
 * One-shot SFX for the finale's four Silence beats (`openspec/specs/finale-stage/spec.md`):
 *   0   chimes_stutter  - warning chimes stutter and drift down in pitch
 *   240 radio_ping      - a thin VHF radio carrier ping and squelch breath
 *   360 emitter_off     - the last emitter whine snaps off with a breaker click
 *   480 water_still     - rain settles flat with a single resonant drop
 * Pure data, merged into `SOUNDS` and `EVENT_SOUNDS`.
 */
import type { SilenceBeat } from '../../../shared/worldVocab';
import { bp, hp, lp, n, type SectorSoundDef, z } from '../soundSetKit';

export const FINALE_SILENCE_SOUNDS = {
  silence_chimes: {
    layers: [
      // Warning chime pair stuttering and drooping in pitch as timing slips
      z(
        {
          freq: 880,
          attack: 0.004,
          sustain: 0.14,
          release: 0.24,
          shape: 0,
          slide: -1.1,
          repeatTime: 0.09,
          volume: 0.9,
        },
        0,
        0.95,
      ),
      z(
        {
          freq: 622,
          attack: 0.006,
          sustain: 0.16,
          release: 0.36,
          shape: 1,
          slide: -1.8,
          bitCrush: 0.04,
          volume: 0.85,
        },
        0.18,
        0.85,
      ),
      z(
        {
          freq: 466,
          attack: 0.008,
          sustain: 0.12,
          release: 0.52,
          shape: 0,
          slide: -2.6,
          tremolo: 0.25,
          volume: 0.75,
        },
        0.4,
        0.7,
      ),
      n('white', 0.07, bp(3100, 4), { attack: 0.002, sweep: 0.65, gain: 0.35 }),
      n('pink', 0.35, bp(920, 3.5), { at: 0.16, attack: 0.02, sweep: 0.5, gain: 0.32 }),
    ],
    gain: 0.72,
    pitchVar: 0,
    reverb: 0.82,
    delay: 0.5,
    maxPerFrame: 1,
  },
  silence_radio_ping: {
    layers: [
      // Squelch click open, thin carrier ping, brief channel breath, squelch click shut
      n('white', 0.03, bp(2600, 3), { attack: 0.001, gain: 0.45 }),
      z(
        {
          freq: 1860,
          attack: 0.004,
          sustain: 0.18,
          release: 0.34,
          shape: 0,
          filter: 600,
          volume: 0.95,
        },
        0.02,
        1,
      ),
      n('pink', 0.42, bp(1900, 5), { at: 0.03, attack: 0.04, gain: 0.34 }),
      n('white', 0.024, bp(2200, 3.5), { at: 0.46, attack: 0.001, gain: 0.38 }),
    ],
    gain: 0.58,
    pitchVar: 0,
    reverb: 0.72,
    delay: 0.48,
    maxPerFrame: 1,
  },
  silence_emitter_off: {
    layers: [
      // Breaker snap + high-voltage whine dropping to nothing + cabinet thump
      n('white', 0.035, hp(2800, 1.4), { attack: 0.001, gain: 0.72 }),
      z(
        {
          freq: 2480,
          attack: 0.002,
          sustain: 0.08,
          release: 0.48,
          shape: 2,
          slide: -9,
          deltaSlide: -1.5,
          filter: -3600,
          volume: 0.9,
        },
        0.01,
        0.9,
      ),
      z(
        {
          freq: 420,
          attack: 0.005,
          sustain: 0.08,
          release: 0.54,
          shape: 1,
          slide: -3.2,
          volume: 0.85,
        },
        0.02,
        0.78,
      ),
      n('brown', 0.38, lp(240), { at: 0.01, attack: 0.004, sweep: 0.45, gain: 0.82 }),
    ],
    gain: 0.74,
    pitchVar: 0,
    reverb: 0.78,
    delay: 0.35,
    maxPerFrame: 1,
  },
  silence_water_still: {
    layers: [
      // Indoor rain hush settling flat + single clear droplet + glass-flat hall settle
      n('pink', 0.65, bp(1400, 1.2), { attack: 0.04, sweep: 0.25, gain: 0.5 }),
      z(
        {
          freq: 1120,
          attack: 0.002,
          sustain: 0.05,
          release: 0.56,
          shape: 0,
          slide: 1.4,
          volume: 0.9,
        },
        0.26,
        0.85,
      ),
      z(
        {
          freq: 560,
          attack: 0.03,
          sustain: 0.14,
          release: 0.82,
          shape: 0,
          volume: 0.6,
        },
        0.28,
        0.58,
      ),
      n('brown', 0.88, lp(180), { at: 0.05, attack: 0.12, sweep: 0.5, gain: 0.62 }),
    ],
    gain: 0.64,
    pitchVar: 0,
    reverb: 0.9,
    delay: 0.55,
    maxPerFrame: 1,
  },
} satisfies Record<string, SectorSoundDef>;

export const FINALE_SILENCE_EVENT_SOUNDS: Record<
  `finaleBeat:${SilenceBeat}`,
  keyof typeof FINALE_SILENCE_SOUNDS
> = {
  'finaleBeat:chimes_stutter': 'silence_chimes',
  'finaleBeat:radio_ping': 'silence_radio_ping',
  'finaleBeat:emitter_off': 'silence_emitter_off',
  'finaleBeat:water_still': 'silence_water_still',
};
