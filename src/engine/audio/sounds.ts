/**
 * One-shot sound table: pure data and pure functions, importable in Node tests.
 * Each sound is rendered once into a buffer (zzfx layers plus filtered-noise layers), peak
 * normalized, and played at `gain` relative to the reference sound `hit` (gain 1).
 */
import type { SimEvent } from '../../shared/protocol';
import type { BossPhase, LevelLight, TensionBand } from '../../shared/worldVocab';
import { Surface, WEAPON_CLASSES } from '../../shared/worldVocab';
import type { FilterDef } from './layers';
import { SECTOR1_BOSS_EVENT_SOUNDS, SECTOR1_BOSS_SOUNDS } from './sector1BossSounds';
import { SECTOR1_ENEMY_EVENT_SOUNDS, SECTOR1_ENEMY_SOUNDS } from './sector1EnemySounds';
import { SECTOR2_EVENT_SOUNDS, SECTOR2_SOUNDS } from './sector2SoundSets';
import { SECTOR3_EVENT_SOUNDS, SECTOR3_SOUNDS } from './sector3SoundSets';
import { SECTOR4_EVENT_SOUNDS, SECTOR4_SOUNDS } from './sector4SoundSets';
import { SECTOR5_EVENT_SOUNDS, SECTOR5_SOUNDS } from './sector5SoundSets';

/** Named zzfx parameters; `zzfxArray` turns them into the positional array zzfx expects. */
export interface ZzfxSpec {
  volume?: number;
  freq?: number;
  attack?: number;
  sustain?: number;
  release?: number;
  /** 0 sine, 1 triangle, 2 saw, 3 tan, 4 noise, 5 square. */
  shape?: number;
  shapeCurve?: number;
  slide?: number;
  deltaSlide?: number;
  pitchJump?: number;
  pitchJumpTime?: number;
  repeatTime?: number;
  noise?: number;
  modulation?: number;
  bitCrush?: number;
  delay?: number;
  sustainVolume?: number;
  decay?: number;
  tremolo?: number;
  /** Hz; positive is high-pass, negative low-pass. */
  filter?: number;
}

/** zzfx 1.4.0 parameter order. Randomness is always 0: pitch variation is applied at playback. */
export function zzfxArray(s: ZzfxSpec): number[] {
  return [
    s.volume ?? 1,
    0,
    s.freq ?? 220,
    s.attack ?? 0,
    s.sustain ?? 0,
    s.release ?? 0.1,
    s.shape ?? 0,
    s.shapeCurve ?? 1,
    s.slide ?? 0,
    s.deltaSlide ?? 0,
    s.pitchJump ?? 0,
    s.pitchJumpTime ?? 0,
    s.repeatTime ?? 0,
    s.noise ?? 0,
    s.modulation ?? 0,
    s.bitCrush ?? 0,
    s.delay ?? 0,
    s.sustainVolume ?? 1,
    s.decay ?? 0,
    s.tremolo ?? 0,
    s.filter ?? 0,
  ];
}

export interface NoiseSpec {
  color: 'white' | 'pink' | 'brown';
  dur: number;
  attack: number;
  release: number;
  filter: FilterDef;
  /** End frequency multiplier of the filter. */
  sweep?: number;
  /** Amplitude tremolo in Hz (rattles, fizz). */
  tremolo?: number;
}

export type SoundLayer =
  { zzfx: ZzfxSpec; at?: number; gain?: number } | { noise: NoiseSpec; at?: number; gain?: number };

export interface SoundDef {
  layers: SoundLayer[];
  /** Loudness relative to the reference sound `hit` (1). */
  gain: number;
  /** Random playback-rate variation, +- fraction. */
  pitchVar: number;
  reverb: number;
  delay: number;
  /** Most plays of this sound in one handle() call. */
  maxPerFrame?: number;
  /** Fewest simulation ticks between two plays of this sound. */
  minGapTicks?: number;
  /** Audible radius in metres (default AUDIO_TUNING.maxDistance). */
  maxDist?: number;
}

const z = (zzfx: ZzfxSpec, at = 0, gain = 1): SoundLayer => ({ zzfx, at, gain });
const n = (noise: NoiseSpec, at = 0, gain = 1): SoundLayer => ({ noise, at, gain });
const bp = (freq: number, q = 1): FilterDef => ({ type: 'bandpass', freq, q });
const lp = (freq: number, q = 0.7): FilterDef => ({ type: 'lowpass', freq, q });
const hp = (freq: number, q = 0.7): FilterDef => ({ type: 'highpass', freq, q });

export const SOUNDS: Record<string, SoundDef> = {
  // --- reference ---------------------------------------------------------------------------
  hit: {
    layers: [
      n({ color: 'pink', dur: 0.1, attack: 0.001, release: 0.09, filter: bp(1400, 0.7), sweep: 0.5 }),
      z({ freq: 85, release: 0.18, shape: 0, slide: -4, volume: 0.9 }),
      n({ color: 'white', dur: 0.05, attack: 0.001, release: 0.045, filter: hp(3000) }, 0.005, 0.35),
    ],
    gain: 1,
    pitchVar: 0.08,
    reverb: 0.25,
    delay: 0.05,
    maxPerFrame: 6,
  },
  hit_crit: {
    layers: [
      n({ color: 'pink', dur: 0.12, attack: 0.001, release: 0.11, filter: bp(1800, 0.7), sweep: 0.5 }),
      z({ freq: 95, release: 0.2, slide: -4 }),
      z({ freq: 980, release: 0.16, shape: 1, slide: -10 }, 0.004, 0.45),
      n({ color: 'white', dur: 0.08, attack: 0.001, release: 0.07, filter: hp(4500) }, 0, 0.5),
    ],
    gain: 1.1,
    pitchVar: 0.06,
    reverb: 0.3,
    delay: 0.12,
    maxPerFrame: 4,
  },
  hit_player: {
    layers: [
      z({ freq: 140, release: 0.2, shape: 2, slide: -3, filter: -900 }),
      n({ color: 'brown', dur: 0.16, attack: 0.002, release: 0.15, filter: lp(600) }, 0, 0.8),
    ],
    gain: 0.95,
    pitchVar: 0.07,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 2,
  },
  // --- swings and shots ----------------------------------------------------------------------
  swing_halberd: {
    layers: [
      n({ color: 'pink', dur: 0.34, attack: 0.13, release: 0.2, filter: bp(320, 1.4), sweep: 2.8 }),
      z({ freq: 70, attack: 0.08, release: 0.16, shape: 2, filter: -400 }, 0, 0.5),
    ],
    gain: 0.7,
    pitchVar: 0.08,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 3,
  },
  swing_baton: {
    layers: [
      z({ freq: 1300, release: 0.09, shape: 2, slide: -40, bitCrush: 0.3, noise: 0.4 }),
      n({ color: 'white', dur: 0.04, attack: 0.001, release: 0.035, filter: hp(3500) }, 0.06, 0.9),
    ],
    gain: 0.6,
    pitchVar: 0.1,
    reverb: 0.25,
    delay: 0.1,
    maxPerFrame: 3,
  },
  swing_proptool: {
    layers: [
      n({ color: 'brown', dur: 0.16, attack: 0.04, release: 0.11, filter: lp(900) }),
      z({ freq: 180, release: 0.07, shape: 1 }, 0.1, 0.6),
    ],
    gain: 0.55,
    pitchVar: 0.12,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 3,
  },
  swing: {
    layers: [n({ color: 'pink', dur: 0.22, attack: 0.08, release: 0.13, filter: bp(600, 1.2), sweep: 2.6 })],
    gain: 0.55,
    pitchVar: 0.12,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 4,
  },
  shot_shotgun: {
    layers: [
      z({ freq: 60, release: 0.45, shape: 4, shapeCurve: 2, slide: -2, noise: 0.6 }),
      n({ color: 'brown', dur: 0.4, attack: 0.001, release: 0.38, filter: lp(1300) }, 0, 0.9),
      n({ color: 'white', dur: 0.05, attack: 0.001, release: 0.045, filter: hp(2200) }, 0, 0.6),
      n({ color: 'pink', dur: 0.12, attack: 0.002, release: 0.1, filter: bp(2200, 2) }, 0.32, 0.25),
    ],
    gain: 1.15,
    pitchVar: 0.05,
    reverb: 0.5,
    delay: 0.4,
    maxPerFrame: 2,
  },
  shot_rifle: {
    layers: [
      n({ color: 'white', dur: 0.05, attack: 0.0005, release: 0.045, filter: hp(1800) }),
      z({ freq: 1700, release: 0.12, shape: 2, slide: -60, noise: 0.8 }, 0, 0.6),
      n(
        { color: 'pink', dur: 0.9, attack: 0.01, release: 0.85, filter: bp(900, 0.6), sweep: 0.4 },
        0.02,
        0.35,
      ),
    ],
    gain: 1.05,
    pitchVar: 0.04,
    reverb: 0.8,
    delay: 0.6,
    maxPerFrame: 2,
  },
  shot: {
    layers: [
      n({ color: 'white', dur: 0.06, attack: 0.0005, release: 0.055, filter: hp(1400) }),
      z({ freq: 900, release: 0.1, shape: 2, slide: -30, noise: 0.5 }, 0, 0.5),
    ],
    gain: 0.85,
    pitchVar: 0.06,
    reverb: 0.5,
    delay: 0.3,
    maxPerFrame: 3,
  },
  // --- telegraphs (quiet, rising) ------------------------------------------------------------
  telegraph: {
    layers: [z({ freq: 320, attack: 0.15, release: 0.05, shape: 1, slide: 6 })],
    gain: 0.3,
    pitchVar: 0.03,
    reverb: 0.3,
    delay: 0.1,
    maxPerFrame: 3,
  },
  telegraph_standin: {
    layers: [n({ color: 'brown', dur: 0.3, attack: 0.25, release: 0.05, filter: bp(500, 3), sweep: 1.8 })],
    gain: 0.35,
    pitchVar: 0.05,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 3,
  },
  telegraph_drone: {
    layers: [
      z({ freq: 900, attack: 0.18, release: 0.03, shape: 0, slide: 25, tremolo: 0.4, repeatTime: 0.03 }),
    ],
    gain: 0.3,
    pitchVar: 0.02,
    reverb: 0.3,
    delay: 0.2,
    maxPerFrame: 3,
  },
  telegraph_enforcer: {
    layers: [
      z({ freq: 110, attack: 0.3, release: 0.06, shape: 2, slide: 3, filter: -1200 }),
      n({ color: 'pink', dur: 0.36, attack: 0.3, release: 0.05, filter: bp(1500, 4), sweep: 1.6 }, 0, 0.4),
    ],
    gain: 0.4,
    pitchVar: 0.03,
    reverb: 0.3,
    delay: 0,
    maxPerFrame: 2,
  },
  telegraph_heretic: {
    layers: [n({ color: 'pink', dur: 0.4, attack: 0.34, release: 0.06, filter: bp(700, 3), sweep: 2.4 })],
    gain: 0.35,
    pitchVar: 0.05,
    reverb: 0.5,
    delay: 0.2,
    maxPerFrame: 3,
  },
  telegraph_runner: {
    layers: [z({ freq: 1400, attack: 0.08, release: 0.03, shape: 1, slide: 20 })],
    gain: 0.25,
    pitchVar: 0.05,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 3,
  },
  telegraph_understudy: {
    layers: [
      n({ color: 'white', dur: 0.35, attack: 0.3, release: 0.05, filter: bp(2400, 5), sweep: 0.5 }),
      z(
        { freq: 200, attack: 0.3, release: 0.05, shape: 0, slide: 4, tremolo: 0.5, repeatTime: 0.05 },
        0,
        0.4,
      ),
    ],
    gain: 0.35,
    pitchVar: 0.03,
    reverb: 0.5,
    delay: 0.3,
    maxPerFrame: 2,
  },
  // --- deaths --------------------------------------------------------------------------------
  death: {
    layers: [
      n({ color: 'pink', dur: 0.3, attack: 0.002, release: 0.28, filter: bp(800, 0.8), sweep: 0.4 }),
      z({ freq: 70, release: 0.3, slide: -2 }, 0.02, 0.8),
    ],
    gain: 1,
    pitchVar: 0.08,
    reverb: 0.4,
    delay: 0.2,
    maxPerFrame: 4,
  },
  death_standin: {
    layers: [
      n({ color: 'brown', dur: 0.45, attack: 0.005, release: 0.4, filter: lp(700) }),
      z({ freq: 160, release: 0.08, shape: 1 }, 0.18, 0.7),
      z({ freq: 130, release: 0.08, shape: 1 }, 0.29, 0.5),
    ],
    gain: 0.85,
    pitchVar: 0.08,
    reverb: 0.35,
    delay: 0.15,
    maxPerFrame: 4,
  },
  death_drone: {
    layers: [
      z({ freq: 1900, release: 0.18, shape: 5, slide: -80, bitCrush: 0.5 }),
      n({ color: 'white', dur: 0.25, attack: 0.001, release: 0.24, filter: hp(3500) }, 0, 0.8),
      n({ color: 'white', dur: 0.6, attack: 0.05, release: 0.5, filter: hp(6000), tremolo: 30 }, 0.1, 0.4),
    ],
    gain: 0.95,
    pitchVar: 0.06,
    reverb: 0.4,
    delay: 0.4,
    maxPerFrame: 3,
  },
  death_enforcer: {
    layers: [
      z({ freq: 55, release: 0.5, slide: -1, shape: 0 }),
      n(
        { color: 'white', dur: 0.4, attack: 0.002, release: 0.38, filter: bp(2600, 3), tremolo: 22 },
        0.04,
        0.7,
      ),
      n({ color: 'brown', dur: 0.3, attack: 0.002, release: 0.28, filter: lp(400) }, 0.25, 0.8),
    ],
    gain: 1.15,
    pitchVar: 0.05,
    reverb: 0.5,
    delay: 0.3,
    maxPerFrame: 2,
  },
  death_heretic: {
    layers: [
      n({ color: 'pink', dur: 0.25, attack: 0.002, release: 0.23, filter: bp(600, 1), sweep: 0.5 }),
      n({ color: 'pink', dur: 0.7, attack: 0.05, release: 0.6, filter: bp(1100, 2), sweep: 0.6 }, 0.12, 0.4),
    ],
    gain: 0.9,
    pitchVar: 0.08,
    reverb: 0.5,
    delay: 0.3,
    maxPerFrame: 3,
  },
  death_runner: {
    layers: [
      n({ color: 'pink', dur: 0.14, attack: 0.001, release: 0.13, filter: bp(1200, 1), sweep: 0.4 }),
      z({ freq: 600, release: 0.1, shape: 1, slide: -30 }, 0, 0.4),
    ],
    gain: 0.8,
    pitchVar: 0.1,
    reverb: 0.3,
    delay: 0.15,
    maxPerFrame: 4,
  },
  death_understudy: {
    layers: [
      z({ freq: 420, sustain: 0.2, release: 0.5, shape: 2, slide: -8, bitCrush: 0.8, filter: -2000 }),
      n({ color: 'white', dur: 0.6, attack: 0.01, release: 0.55, filter: bp(1800, 2), sweep: 0.2 }, 0, 0.5),
    ],
    gain: 0.95,
    pitchVar: 0.04,
    reverb: 0.6,
    delay: 0.5,
    maxPerFrame: 2,
  },
  playerDeath: {
    layers: [
      z({ freq: 120, sustain: 0.3, release: 1.6, slide: -1.2, shape: 0 }),
      n({ color: 'brown', dur: 2.2, attack: 0.01, release: 2.1, filter: lp(2400), sweep: 0.05 }, 0, 0.9),
      n({ color: 'white', dur: 0.08, attack: 0.001, release: 0.07, filter: hp(2500) }, 0, 0.5),
    ],
    gain: 1.2,
    pitchVar: 0,
    reverb: 0.8,
    delay: 0.6,
    maxPerFrame: 1,
  },
  // --- movement --------------------------------------------------------------------------------
  dodge: {
    layers: [
      n({ color: 'pink', dur: 0.22, attack: 0.03, release: 0.18, filter: bp(1800, 1.2), sweep: 0.4 }),
      n({ color: 'brown', dur: 0.3, attack: 0.05, release: 0.22, filter: lp(500) }, 0.06, 0.7),
    ],
    gain: 0.55,
    pitchVar: 0.08,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
  },
  step_asphalt: {
    layers: [
      n({ color: 'pink', dur: 0.06, attack: 0.002, release: 0.055, filter: bp(1100, 1.2) }),
      n({ color: 'white', dur: 0.08, attack: 0.004, release: 0.07, filter: hp(3200) }, 0.01, 0.5),
    ],
    gain: 0.3,
    pitchVar: 0.12,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 4,
    maxDist: 16,
  },
  step_concrete: {
    layers: [
      n({ color: 'brown', dur: 0.055, attack: 0.001, release: 0.05, filter: lp(280) }, 0, 0.7),
      n({ color: 'pink', dur: 0.045, attack: 0.001, release: 0.04, filter: bp(900, 1.4) }),
    ],
    gain: 0.28,
    pitchVar: 0.12,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 4,
    maxDist: 16,
  },
  step_wet: {
    layers: [
      n({ color: 'pink', dur: 0.07, attack: 0.002, release: 0.065, filter: bp(1000, 1.2) }),
      n({ color: 'white', dur: 0.12, attack: 0.01, release: 0.1, filter: bp(4200, 1.5) }, 0.012, 0.6),
    ],
    gain: 0.32,
    pitchVar: 0.12,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 4,
    maxDist: 16,
  },
  step_grate: {
    layers: [
      n({ color: 'brown', dur: 0.05, attack: 0.001, release: 0.045, filter: bp(340, 2.2) }, 0, 0.55),
      n({ color: 'white', dur: 0.11, attack: 0.001, release: 0.1, filter: bp(2600, 5.5) }, 0, 0.75),
    ],
    gain: 0.32,
    pitchVar: 0.1,
    reverb: 0.35,
    delay: 0.05,
    maxPerFrame: 2,
    minGapTicks: 4,
    maxDist: 16,
  },
  step_linoleum: {
    layers: [
      n({ color: 'brown', dur: 0.04, attack: 0.001, release: 0.035, filter: lp(320) }, 0, 0.5),
      n({ color: 'pink', dur: 0.04, attack: 0.001, release: 0.035, filter: bp(1400, 1.2) }),
    ],
    gain: 0.26,
    pitchVar: 0.12,
    reverb: 0.05,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 4,
    maxDist: 16,
  },
  step_flooded: {
    layers: [
      n({ color: 'brown', dur: 0.26, attack: 0.02, release: 0.22, filter: lp(800), sweep: 2 }),
      n({ color: 'white', dur: 0.18, attack: 0.03, release: 0.14, filter: bp(2600, 1.5) }, 0.04, 0.5),
    ],
    gain: 0.4,
    pitchVar: 0.12,
    reverb: 0.3,
    delay: 0.05,
    maxPerFrame: 2,
    minGapTicks: 4,
    maxDist: 16,
  },
  step_plywood: {
    layers: [
      n({ color: 'brown', dur: 0.075, attack: 0.001, release: 0.07, filter: bp(190, 2.4) }, 0, 0.8),
      n({ color: 'pink', dur: 0.065, attack: 0.001, release: 0.06, filter: bp(460, 2.5) }, 0, 0.7),
    ],
    gain: 0.32,
    pitchVar: 0.12,
    reverb: 0.25,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 4,
    maxDist: 16,
  },
  // --- paint and props ---------------------------------------------------------------------------
  splat: {
    layers: [
      n({ color: 'pink', dur: 0.18, attack: 0.002, release: 0.17, filter: bp(900, 1), sweep: 0.45 }),
      n({ color: 'brown', dur: 0.1, attack: 0.002, release: 0.09, filter: lp(300) }, 0, 0.6),
    ],
    gain: 0.55,
    pitchVar: 0.12,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 4,
  },
  foam: {
    layers: [n({ color: 'white', dur: 0.7, attack: 0.02, release: 0.6, filter: hp(3500), tremolo: 40 })],
    gain: 0.4,
    pitchVar: 0.1,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 2,
  },
  propBreak_wood: {
    layers: [
      n({ color: 'pink', dur: 0.12, attack: 0.001, release: 0.11, filter: bp(1600, 1.2) }),
      z({ freq: 140, release: 0.12, shape: 1, slide: -3 }, 0, 0.7),
      n({ color: 'white', dur: 0.05, attack: 0.001, release: 0.045, filter: bp(3000, 3) }, 0.07, 0.4),
      n({ color: 'white', dur: 0.04, attack: 0.001, release: 0.035, filter: bp(2400, 3) }, 0.15, 0.3),
    ],
    gain: 0.85,
    pitchVar: 0.08,
    reverb: 0.3,
    delay: 0.1,
    maxPerFrame: 4,
  },
  propBreak_barrel: {
    layers: [
      z({ freq: 220, release: 0.6, shape: 0, modulation: 3.3 }),
      n({ color: 'white', dur: 0.5, attack: 0.001, release: 0.48, filter: bp(2000, 6) }, 0, 0.6),
    ],
    gain: 0.85,
    pitchVar: 0.06,
    reverb: 0.5,
    delay: 0.2,
    maxPerFrame: 4,
  },
  propBreak_electronic: {
    layers: [
      z({ freq: 1500, release: 0.15, shape: 5, bitCrush: 0.6, slide: -30 }),
      n({ color: 'white', dur: 0.4, attack: 0.001, release: 0.38, filter: hp(5000), tremolo: 25 }, 0.02, 0.7),
    ],
    gain: 0.8,
    pitchVar: 0.06,
    reverb: 0.4,
    delay: 0.2,
    maxPerFrame: 2,
  },
  furniture_break_wood: {
    layers: [
      n({ color: 'pink', dur: 0.13, attack: 0.001, release: 0.12, filter: bp(1450, 1.4), sweep: 0.6 }),
      z({ freq: 155, release: 0.11, shape: 1, slide: -4 }, 0, 0.72),
      n({ color: 'white', dur: 0.055, attack: 0.001, release: 0.05, filter: bp(2900, 2.8) }, 0.055, 0.45),
    ],
    gain: 0.78,
    pitchVar: 0.08,
    reverb: 0.28,
    delay: 0.08,
    maxPerFrame: 3,
  },
  furniture_break_metal: {
    layers: [
      z({ freq: 260, release: 0.42, shape: 0, modulation: 3.1 }),
      n(
        { color: 'white', dur: 0.32, attack: 0.001, release: 0.3, filter: bp(2400, 5.5), tremolo: 28 },
        0.01,
        0.62,
      ),
    ],
    gain: 0.82,
    pitchVar: 0.06,
    reverb: 0.42,
    delay: 0.15,
    maxPerFrame: 3,
  },
  furniture_break_electronic: {
    layers: [
      z({ freq: 1620, release: 0.11, shape: 5, bitCrush: 0.55, slide: -38 }),
      n(
        { color: 'white', dur: 0.28, attack: 0.001, release: 0.26, filter: hp(4800), tremolo: 34 },
        0.015,
        0.68,
      ),
      z({ freq: 110, release: 0.12, shape: 1, slide: -3 }, 0, 0.55),
    ],
    gain: 0.76,
    pitchVar: 0.07,
    reverb: 0.35,
    delay: 0.18,
    maxPerFrame: 3,
  },
  furniture_break_glass: {
    layers: [
      n({ color: 'white', dur: 0.24, attack: 0.0005, release: 0.23, filter: hp(5200), tremolo: 48 }),
      z({ freq: 3800, release: 0.08, shape: 0, slide: -25 }, 0, 0.5),
      z({ freq: 4700, release: 0.07, shape: 0, slide: -30 }, 0.045, 0.4),
    ],
    gain: 0.74,
    pitchVar: 0.08,
    reverb: 0.45,
    delay: 0.2,
    maxPerFrame: 3,
  },
  furniture_break_concrete: {
    layers: [
      z({ freq: 72, release: 0.24, shape: 0, slide: -2.2 }),
      n({ color: 'brown', dur: 0.36, attack: 0.002, release: 0.34, filter: lp(480), sweep: 0.45 }, 0, 0.9),
      n(
        { color: 'pink', dur: 0.26, attack: 0.02, release: 0.23, filter: bp(1600, 1.8), tremolo: 22 },
        0.06,
        0.45,
      ),
    ],
    gain: 0.86,
    pitchVar: 0.06,
    reverb: 0.38,
    delay: 0.12,
    maxPerFrame: 3,
  },
  explosion: {
    layers: [
      z({ freq: 333, attack: 0.01, release: 0.9, shape: 4, shapeCurve: 1.9, noise: 0.5, bitCrush: 0.6 }),
      n({ color: 'brown', dur: 1.4, attack: 0.002, release: 1.35, filter: lp(420) }, 0, 1),
      n({ color: 'white', dur: 0.07, attack: 0.001, release: 0.06, filter: hp(2000) }, 0, 0.5),
    ],
    gain: 1.4,
    pitchVar: 0.06,
    reverb: 0.8,
    delay: 0.5,
    maxPerFrame: 2,
  },
  static: {
    layers: [
      n({ color: 'white', dur: 0.35, attack: 0.001, release: 0.33, filter: hp(3000), tremolo: 45 }),
      z({ freq: 2600, release: 0.2, shape: 5, bitCrush: 0.4, tremolo: 0.7, repeatTime: 0.02 }, 0, 0.4),
    ],
    gain: 0.8,
    pitchVar: 0.08,
    reverb: 0.4,
    delay: 0.3,
    maxPerFrame: 3,
  },
  wake: {
    layers: [
      z({ freq: 1800, release: 0.05, shape: 5, bitCrush: 0.3, filter: -3500 }),
      z({ freq: 2350, release: 0.07, shape: 5, bitCrush: 0.3, filter: -3500 }, 0.08),
      n({ color: 'white', dur: 0.2, attack: 0.005, release: 0.18, filter: bp(2000, 2) }, 0, 0.4),
    ],
    gain: 0.35,
    pitchVar: 0.03,
    reverb: 0.6,
    delay: 0.8,
    maxPerFrame: 1,
  },
  // --- loot -------------------------------------------------------------------------------------
  drop_t1: {
    layers: [
      n({ color: 'brown', dur: 0.07, attack: 0.002, release: 0.065, filter: lp(450) }, 0, 0.9),
      z({ freq: 150, release: 0.065, shape: 0, filter: -450 }, 0, 0.45),
    ],
    gain: 0.2,
    pitchVar: 0.06,
    reverb: 0.12,
    delay: 0,
    maxPerFrame: 3,
  },
  drop_t2: {
    layers: [
      z({ freq: 587.3, release: 0.24, shape: 0, volume: 0.8 }),
      z({ freq: 146.8, release: 0.07, shape: 1 }, 0, 0.5),
      n({ color: 'white', dur: 0.03, attack: 0.001, release: 0.025, filter: bp(3200, 3) }, 0, 0.32),
    ],
    gain: 0.34,
    pitchVar: 0.04,
    reverb: 0.25,
    delay: 0.15,
    maxPerFrame: 3,
  },
  drop_t3: {
    layers: [
      z({ freq: 587.3, release: 0.45, shape: 0, volume: 0.75 }),
      z({ freq: 880, release: 0.54, shape: 0, volume: 0.55 }, 0.05),
      n({ color: 'white', dur: 0.28, attack: 0.02, release: 0.24, filter: hp(6500) }, 0.01, 0.28),
    ],
    gain: 0.48,
    pitchVar: 0.02,
    reverb: 0.38,
    delay: 0.3,
    maxPerFrame: 2,
  },
  drop_t4: {
    layers: [
      z({ freq: 73.4, release: 0.38, shape: 0, slide: -0.9, volume: 0.78 }),
      z({ freq: 293.7, release: 0.95, shape: 0, volume: 0.68 }, 0.01),
      z({ freq: 440, release: 0.9, shape: 0, volume: 0.54, modulation: 1.2 }, 0.04),
      z({ freq: 587.3, release: 0.85, shape: 0, volume: 0.48 }, 0.085),
    ],
    gain: 0.64,
    pitchVar: 0.01,
    reverb: 0.55,
    delay: 0.44,
    maxPerFrame: 2,
  },
  drop_t5: {
    layers: [
      z({ freq: 55, attack: 0.005, sustain: 0.12, release: 0.88, shape: 0, slide: -0.6, volume: 0.95 }),
      z({ freq: 587.3, attack: 0.01, release: 1.25, shape: 0, volume: 0.65 }, 0.015),
      z({ freq: 880, attack: 0.02, release: 1.35, shape: 0, volume: 0.55 }, 0.055),
      z(
        {
          freq: 1174.7,
          attack: 0.03,
          release: 1.45,
          shape: 0,
          volume: 0.48,
          tremolo: 0.25,
          repeatTime: 0.11,
        },
        0.095,
      ),
      n(
        { color: 'pink', dur: 1.15, attack: 0.14, release: 0.95, filter: bp(3200, 2.2), sweep: 1.8 },
        0,
        0.34,
      ),
    ],
    gain: 0.82,
    pitchVar: 0,
    reverb: 0.72,
    delay: 0.58,
    maxPerFrame: 1,
  },
  drop_t6: {
    layers: [
      // Monumental Artifact beat: D1 sub-boom + D5-A5-D6-A6 shimmering harmonic fanfare + chromatic sweep
      z({ freq: 36.7, attack: 0.004, sustain: 0.34, release: 1.6, shape: 0, slide: -0.35, volume: 1 }),
      z(
        { freq: 73.4, attack: 0.006, sustain: 0.22, release: 1.2, shape: 0, slide: -0.5, volume: 0.85 },
        0.01,
      ),
      z({ freq: 587.3, attack: 0.015, release: 1.55, shape: 0, volume: 0.68 }, 0.025),
      z({ freq: 880, attack: 0.025, release: 1.65, shape: 0, volume: 0.6 }, 0.075),
      z(
        {
          freq: 1174.7,
          attack: 0.04,
          sustain: 0.28,
          release: 1.75,
          shape: 0,
          tremolo: 0.32,
          repeatTime: 0.09,
          volume: 0.58,
        },
        0.13,
      ),
      z(
        {
          freq: 1760,
          attack: 0.06,
          sustain: 0.24,
          release: 1.85,
          shape: 1,
          tremolo: 0.45,
          repeatTime: 0.07,
          volume: 0.45,
        },
        0.19,
      ),
      n(
        { color: 'white', dur: 2.15, attack: 0.2, release: 1.85, filter: bp(2000, 3.0), sweep: 4.8 },
        0,
        0.55,
      ),
    ],
    gain: 1.0,
    pitchVar: 0,
    reverb: 0.9,
    delay: 0.78,
    maxPerFrame: 1,
  },
  drop_scrip: {
    layers: [
      z({ freq: 2900, release: 0.045, shape: 1 }),
      n({ color: 'white', dur: 0.06, attack: 0.001, release: 0.055, filter: hp(4800) }, 0, 0.5),
    ],
    gain: 0.16,
    pitchVar: 0.08,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
  },
  drop_tape: {
    layers: [
      n({ color: 'white', dur: 0.075, attack: 0.001, release: 0.07, filter: bp(2600, 3) }),
      z({ freq: 620, release: 0.04, shape: 5, filter: -2200 }, 0.03, 0.45),
    ],
    gain: 0.17,
    pitchVar: 0.08,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
  },
  drop_stim: {
    layers: [
      z({ freq: 880, release: 0.055, shape: 1 }),
      n({ color: 'pink', dur: 0.08, attack: 0.001, release: 0.075, filter: bp(1400, 2.5) }, 0, 0.45),
    ],
    gain: 0.18,
    pitchVar: 0.06,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
  },
  drop_redaction: {
    layers: [
      n({ color: 'pink', dur: 0.11, attack: 0.012, release: 0.095, filter: bp(2500, 1.8), tremolo: 18 }),
    ],
    gain: 0.19,
    pitchVar: 0.08,
    reverb: 0.18,
    delay: 0,
    maxPerFrame: 2,
  },
  drop_augment: {
    layers: [
      z({ freq: 3400, release: 0.065, shape: 0 }),
      n({ color: 'white', dur: 0.09, attack: 0.001, release: 0.085, filter: hp(5600) }, 0.01, 0.4),
    ],
    gain: 0.2,
    pitchVar: 0.06,
    reverb: 0.2,
    delay: 0.05,
    maxPerFrame: 2,
  },
  pickup_scrip: {
    layers: [
      z({ freq: 3100, release: 0.06, shape: 1 }),
      z({ freq: 4200, release: 0.08, shape: 1 }, 0.04, 0.7),
    ],
    gain: 0.4,
    pitchVar: 0.05,
    reverb: 0.15,
    delay: 0.05,
    maxPerFrame: 3,
  },
  pickup_item: {
    layers: [
      z({ freq: 140, release: 0.12, slide: -2 }),
      n({ color: 'brown', dur: 0.09, attack: 0.001, release: 0.08, filter: lp(900) }, 0, 0.7),
    ],
    gain: 0.6,
    pitchVar: 0.05,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
  },
  pickup_stim: {
    layers: [
      z({ freq: 1200, release: 0.07, shape: 1 }),
      n({ color: 'white', dur: 0.08, attack: 0.001, release: 0.07, filter: bp(4000, 2) }, 0.03, 0.6),
    ],
    gain: 0.45,
    pitchVar: 0.05,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
  },
  pickup_tape: {
    layers: [
      n({ color: 'white', dur: 0.025, attack: 0.001, release: 0.02, filter: bp(3200, 3) }),
      n({ color: 'white', dur: 0.025, attack: 0.001, release: 0.02, filter: bp(2600, 3) }, 0.06),
    ],
    gain: 0.4,
    pitchVar: 0.05,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
  },
  pickup_redaction: {
    layers: [n({ color: 'pink', dur: 0.25, attack: 0.03, release: 0.2, filter: bp(3000, 1.5), sweep: 0.6 })],
    gain: 0.4,
    pitchVar: 0.06,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
  },
  pickup_prop: {
    layers: [
      z({
        freq: 300,
        attack: 0.02,
        sustain: 0.3,
        release: 0.5,
        shape: 2,
        slide: -0.9,
        tremolo: 0.25,
        repeatTime: 0.09,
        filter: -1500,
      }),
    ],
    gain: 0.35,
    pitchVar: 0,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 1,
  },
  // --- self -------------------------------------------------------------------------------------
  stim: {
    layers: [
      n({ color: 'white', dur: 0.03, attack: 0.0005, release: 0.025, filter: hp(2500) }),
      n({ color: 'pink', dur: 0.05, attack: 0.001, release: 0.045, filter: bp(1800, 2) }, 0.01, 0.7),
      n({ color: 'white', dur: 0.9, attack: 0.03, release: 0.8, filter: hp(5000), tremolo: 35 }, 0.05, 0.4),
    ],
    gain: 0.55,
    pitchVar: 0.05,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 1,
  },
  equip: {
    layers: [
      z({ freq: 240, release: 0.06, shape: 1 }),
      n({ color: 'white', dur: 0.04, attack: 0.001, release: 0.035, filter: bp(2000, 2) }, 0, 0.6),
    ],
    gain: 0.45,
    pitchVar: 0.04,
    reverb: 0.1,
    delay: 0,
    maxPerFrame: 1,
  },
  equip_weapon: {
    layers: [
      n({ color: 'white', dur: 0.25, attack: 0.05, release: 0.18, filter: bp(2500, 3), sweep: 1.6 }),
      z({ freq: 700, release: 0.03, shape: 5 }, 0.24, 0.5),
    ],
    gain: 0.5,
    pitchVar: 0.04,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 1,
  },
  // --- vendors ----------------------------------------------------------------------------------
  vendor_buy: {
    layers: [
      z({ freq: 180, release: 0.1, slide: -2 }),
      n({ color: 'pink', dur: 0.08, attack: 0.001, release: 0.07, filter: bp(1200, 2) }, 0, 0.8),
      z({ freq: 2400, release: 0.4, shape: 1, volume: 0.35 }, 0.09),
    ],
    gain: 0.6,
    pitchVar: 0.02,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 1,
  },
  vendor_sell: {
    layers: [
      z({ freq: 2700, release: 0.04, shape: 1 }),
      z({ freq: 3000, release: 0.04, shape: 1 }, 0.06, 0.8),
      z({ freq: 2500, release: 0.04, shape: 1 }, 0.1, 0.7),
      z({ freq: 3200, release: 0.05, shape: 1 }, 0.17, 0.6),
    ],
    gain: 0.4,
    pitchVar: 0.04,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 1,
  },
  vendor_gamble: {
    layers: [
      n({ color: 'pink', dur: 0.12, attack: 0.002, release: 0.11, filter: bp(1500, 3) }),
      z({ freq: 300, release: 0.08, shape: 5, filter: -1500 }, 0, 0.7),
      z({ freq: 120, release: 0.15, shape: 5, filter: -900 }, 0.18, 0.5),
      z({ freq: 90, release: 0.2, slide: -2 }, 0.55, 1),
      n({ color: 'brown', dur: 0.15, attack: 0.002, release: 0.14, filter: lp(700) }, 0.55, 0.9),
    ],
    gain: 0.8,
    pitchVar: 0.02,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 1,
  },
  vendor_scrap: {
    layers: [n({ color: 'white', dur: 0.6, attack: 0.03, release: 0.3, filter: bp(3000, 2), tremolo: 55 })],
    gain: 0.5,
    pitchVar: 0.04,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 1,
  },
  vendor_calibrate: {
    layers: [
      z({ freq: 800, sustain: 0.45, release: 0.05, shape: 4, repeatTime: 0.045, tremolo: 1, filter: 1200 }),
    ],
    gain: 0.45,
    pitchVar: 0.03,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 1,
  },
  vendor_reroll: {
    layers: [
      n({ color: 'pink', dur: 0.5, attack: 0.45, release: 0.04, filter: bp(600, 2), sweep: 5 }),
      z({ freq: 150, attack: 0.45, release: 0.04, shape: 2, slide: 8, filter: -2500 }, 0, 0.4),
      z({ freq: 120, release: 0.1, slide: -3 }, 0.55, 0.9),
      n({ color: 'brown', dur: 0.08, attack: 0.001, release: 0.07, filter: lp(900) }, 0.55, 0.8),
    ],
    gain: 0.6,
    pitchVar: 0.02,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 1,
  },
  vendor_socket: {
    layers: [
      n({ color: 'white', dur: 0.02, attack: 0.001, release: 0.018, filter: bp(3500, 3) }),
      z({ freq: 900, release: 0.04, shape: 5, filter: -3000 }, 0.09, 0.6),
    ],
    gain: 0.45,
    pitchVar: 0.03,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 1,
  },
  vendor_denied: {
    layers: [z({ freq: 110, sustain: 0.22, release: 0.05, shape: 5, filter: -800 })],
    gain: 0.4,
    pitchVar: 0,
    reverb: 0.1,
    delay: 0,
    maxPerFrame: 1,
  },
  // --- run meters -------------------------------------------------------------------------------
  compliance: {
    layers: [z({ freq: 880, attack: 0.03, release: 0.35, shape: 0 })],
    gain: 0.25,
    pitchVar: 0,
    reverb: 0.5,
    delay: 0.3,
    maxPerFrame: 1,
    minGapTicks: 20,
  },
  compliance_down: {
    layers: [z({ freq: 440, attack: 0.02, release: 0.3, shape: 0, slide: -3 })],
    gain: 0.22,
    pitchVar: 0,
    reverb: 0.5,
    delay: 0.2,
    maxPerFrame: 1,
    minGapTicks: 20,
  },
  friction: {
    layers: [
      z({
        freq: 300,
        sustain: 0.1,
        release: 0.3,
        shape: 2,
        slide: -3,
        tremolo: 0.5,
        repeatTime: 0.06,
        filter: -1200,
      }),
      n({ color: 'pink', dur: 0.4, attack: 0.01, release: 0.35, filter: lp(900), sweep: 0.3 }, 0, 0.6),
    ],
    gain: 0.35,
    pitchVar: 0.03,
    reverb: 0.3,
    delay: 0.4,
    maxPerFrame: 1,
    minGapTicks: 20,
  },
  // --- world ------------------------------------------------------------------------------------
  level: {
    layers: [
      // Dramatic Unit Level-Up: D2 sub-surge + ascending D4 -> A4 -> D5 -> A5 harmonic fanfare + turbine air release
      z({ freq: 73.4, attack: 0.01, sustain: 0.18, release: 0.85, shape: 0, slide: -0.35, volume: 0.95 }),
      n({ color: 'brown', dur: 0.7, attack: 0.005, release: 0.65, filter: lp(320) }, 0, 0.85),
      z({ freq: 293.7, attack: 0.015, release: 0.95, shape: 0, volume: 0.62 }, 0.03),
      z({ freq: 440, attack: 0.02, release: 1.05, shape: 0, volume: 0.58 }, 0.11),
      z({ freq: 587.3, attack: 0.025, release: 1.25, shape: 0, volume: 0.55 }, 0.19),
      z(
        { freq: 880, attack: 0.03, release: 1.4, shape: 0, tremolo: 0.2, repeatTime: 0.1, volume: 0.48 },
        0.28,
      ),
      n(
        { color: 'pink', dur: 1.5, attack: 0.12, release: 1.3, filter: bp(2200, 1.4), sweep: 1.6 },
        0.08,
        0.42,
      ),
    ],
    gain: 1.05,
    pitchVar: 0,
    reverb: 0.82,
    delay: 0.55,
    maxPerFrame: 1,
  },
  exitOpen: {
    layers: [
      // Dramatic Blast-Door Unseal + D4 -> A4 Zone Clearance Beacon
      n({ color: 'white', dur: 0.035, attack: 0.0005, release: 0.03, filter: hp(1500) }),
      n({ color: 'white', dur: 0.035, attack: 0.0005, release: 0.03, filter: hp(1200) }, 0.08, 0.85),
      z({ freq: 73.4, attack: 0.02, sustain: 0.35, release: 0.8, shape: 0, slide: -0.4, volume: 0.95 }, 0.14),
      n({ color: 'brown', dur: 0.95, attack: 0.04, release: 0.85, filter: lp(420), sweep: 0.4 }, 0.14, 0.85),
      z({ freq: 293.7, attack: 0.02, sustain: 0.28, release: 0.9, shape: 0, volume: 0.6 }, 0.3),
      z({ freq: 440, attack: 0.03, sustain: 0.32, release: 1.15, shape: 0, volume: 0.55 }, 0.42),
    ],
    gain: 0.95,
    pitchVar: 0,
    reverb: 0.74,
    delay: 0.56,
    maxPerFrame: 1,
    maxDist: 60,
  },
  bark: {
    layers: [
      z({
        freq: 600,
        sustain: 0.25,
        release: 0.08,
        shape: 4,
        bitCrush: 0.5,
        tremolo: 0.7,
        repeatTime: 0.05,
        filter: 900,
      }),
      n({ color: 'white', dur: 0.35, attack: 0.01, release: 0.1, filter: bp(1600, 3), tremolo: 11 }, 0, 0.8),
    ],
    gain: 0.45,
    pitchVar: 0.05,
    reverb: 0.4,
    delay: 0.6,
    maxPerFrame: 1,
    minGapTicks: 30,
  },
  ballast_tink: {
    layers: [
      z({ freq: 3400, release: 0.05, shape: 1 }),
      n({ color: 'white', dur: 0.015, attack: 0.0005, release: 0.014, filter: hp(5000) }, 0, 0.6),
    ],
    gain: 0.2,
    pitchVar: 0.08,
    reverb: 0.3,
    delay: 0.2,
    maxPerFrame: 2,
    maxDist: 14,
  },
  // --- zone tension & boss climax ---------------------------------------------------------------
  tensionEscalate: {
    layers: [
      // Low metallic generator hum + relay pulse stepping up a tension band.
      z({
        freq: 72,
        attack: 0.04,
        sustain: 0.22,
        release: 0.36,
        shape: 2,
        slide: 0.8,
        filter: -380,
        volume: 0.85,
      }),
      z(
        {
          freq: 460,
          attack: 0.005,
          sustain: 0.05,
          release: 0.14,
          shape: 5,
          bitCrush: 0.25,
          filter: -2200,
          volume: 0.55,
        },
        0.03,
        0.55,
      ),
      n(
        { color: 'brown', dur: 0.45, attack: 0.015, release: 0.4, filter: bp(220, 2.2), sweep: 0.65 },
        0,
        0.7,
      ),
      n(
        { color: 'pink', dur: 0.32, attack: 0.06, release: 0.24, filter: bp(1650, 4.5), sweep: 1.35 },
        0.05,
        0.35,
      ),
    ],
    gain: 0.65,
    pitchVar: 0.03,
    reverb: 0.55,
    delay: 0.35,
    maxPerFrame: 1,
    minGapTicks: 20 * 60,
  },
  bossArrivalKlaxon: {
    layers: [
      // Dark D-tritone (D4/Ab4) industrial warning horn + chest-thumping D1 pressure drop
      z(
        {
          freq: 293.7,
          attack: 0.02,
          sustain: 0.42,
          release: 0.22,
          shape: 2,
          slide: -1.4,
          tremolo: 0.35,
          repeatTime: 0.2,
          filter: -2400,
          volume: 0.95,
        },
        0,
        0.92,
      ),
      z(
        {
          freq: 415.3,
          attack: 0.03,
          sustain: 0.4,
          release: 0.24,
          shape: 5,
          slide: -1.1,
          filter: -1900,
          volume: 0.78,
        },
        0.04,
        0.72,
      ),
      z({ freq: 36.7, attack: 0.14, sustain: 0.68, release: 0.95, shape: 0, slide: -0.45, volume: 1 }, 0, 1),
      n({ color: 'brown', dur: 1.65, attack: 0.12, release: 1.45, filter: lp(320), sweep: 0.35 }, 0, 0.98),
      n(
        { color: 'pink', dur: 0.9, attack: 0.02, release: 0.8, filter: bp(1400, 3.5), tremolo: 14 },
        0.02,
        0.5,
      ),
    ],
    gain: 1.2,
    pitchVar: 0,
    reverb: 0.85,
    delay: 0.65,
    maxPerFrame: 1,
    minGapTicks: 45,
  },
  // --- UI ---------------------------------------------------------------------------------------
  ui_typing: {
    layers: [n({ color: 'pink', dur: 0.012, attack: 0.001, release: 0.009, filter: bp(1550, 1.4) })],
    gain: 0.042,
    pitchVar: 0.12,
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
  // --- Sector 1 enemy, boss & rare affix sound sets --------------------------------------------
  ...SECTOR1_ENEMY_SOUNDS,
  ...SECTOR1_BOSS_SOUNDS,
  // --- Sector 2 Foundry enemy & boss sound sets -----------------------------------------------
  ...SECTOR2_SOUNDS,
  // --- Sector 3 Gallery & Optic enemy & boss sound sets ---------------------------------------
  ...SECTOR3_SOUNDS,
  // --- Sector 4 Bleached Space enemy & boss sound sets ----------------------------------------
  ...SECTOR4_SOUNDS,
  // --- Sector 5 Signal Collapse & finale enemy & boss sound sets ------------------------------
  ...SECTOR5_SOUNDS,
};

/**
 * SimEvent type (optionally with a variant suffix) to sound name. An array lists alternatives;
 * one is chosen per play. `eventKeys` gives the lookup order, most specific first.
 */
export const EVENT_SOUNDS: Record<string, string | string[]> = {
  level: 'level',
  swing: 'swing',
  'swing:halberd': 'swing_halberd',
  'swing:baton': 'swing_baton',
  'swing:proptool': 'swing_proptool',
  shot: 'shot',
  'shot:shotgun': 'shot_shotgun',
  'shot:rifle': 'shot_rifle',
  telegraph: 'telegraph',
  'telegraph:standin': 'telegraph_standin',
  'telegraph:drone': 'telegraph_drone',
  'telegraph:enforcer': 'telegraph_enforcer',
  'telegraph:heretic': 'telegraph_heretic',
  'telegraph:runner': 'telegraph_runner',
  'telegraph:understudy': 'telegraph_understudy',
  hit: 'hit',
  'hit:crit': 'hit_crit',
  'hit:player': 'hit_player',
  death: 'death',
  'death:standin': 'death_standin',
  'death:drone': 'death_drone',
  'death:enforcer': 'death_enforcer',
  'death:heretic': 'death_heretic',
  'death:runner': 'death_runner',
  'death:understudy': 'death_understudy',
  playerDeath: 'playerDeath',
  dodge: 'dodge',
  step: 'step_concrete',
  'step:asphalt': 'step_asphalt',
  'step:asphalt:wet': 'step_wet',
  'step:concrete': 'step_concrete',
  'step:concrete:wet': 'step_wet',
  'step:grate': 'step_grate',
  'step:linoleum': 'step_linoleum',
  'step:flooded': 'step_flooded',
  'step:plywood': 'step_plywood',
  splat: 'splat',
  foam: 'foam',
  wake: 'wake',
  drop: 'drop_t1',
  'drop:t1': 'drop_t1',
  'drop:t2': 'drop_t2',
  'drop:t3': 'drop_t3',
  'drop:t4': 'drop_t4',
  'drop:t5': 'drop_t5',
  'drop:t6': 'drop_t6',
  'drop:scrip': 'drop_scrip',
  'drop:stim': 'drop_stim',
  'drop:tape': 'drop_tape',
  'drop:redaction': 'drop_redaction',
  'drop:augment': 'drop_augment',
  pickup: 'pickup_item',
  'pickup:scrip': 'pickup_scrip',
  'pickup:item': 'pickup_item',
  'pickup:prop': 'pickup_prop',
  'pickup:stim': 'pickup_stim',
  'pickup:tape': 'pickup_tape',
  'pickup:redaction': 'pickup_redaction',
  propBreak: 'propBreak_wood',
  'propBreak:wood': 'propBreak_wood',
  'propBreak:metal': 'propBreak_barrel',
  'propBreak:electronic': 'propBreak_electronic',
  'propBreak:glass': 'furniture_break_glass',
  'propBreak:concrete': 'furniture_break_concrete',
  furniture_break: 'furniture_break_wood',
  'furniture_break:wood': 'furniture_break_wood',
  'furniture_break:metal': 'furniture_break_metal',
  'furniture_break:electronic': 'furniture_break_electronic',
  'furniture_break:glass': 'furniture_break_glass',
  'furniture_break:concrete': 'furniture_break_concrete',
  coverDestroyed: 'furniture_break_concrete',
  'coverDestroyed:wood': 'furniture_break_wood',
  'coverDestroyed:metal': 'furniture_break_metal',
  'coverDestroyed:electronic': 'furniture_break_electronic',
  'coverDestroyed:glass': 'furniture_break_glass',
  'coverDestroyed:concrete': 'furniture_break_concrete',
  propBroken: 'furniture_break_wood',
  'propBroken:wood': 'furniture_break_wood',
  'propBroken:metal': 'furniture_break_metal',
  'propBroken:electronic': 'furniture_break_electronic',
  'propBroken:glass': 'furniture_break_glass',
  'propBroken:concrete': 'furniture_break_concrete',
  explosion: 'explosion',
  static: 'static',
  stim: 'stim',
  equip: 'equip',
  'equip:weapon': 'equip_weapon',
  vendor: 'vendor_buy',
  'vendor:buy': 'vendor_buy',
  'vendor:sell': 'vendor_sell',
  'vendor:gamble': 'vendor_gamble',
  'vendor:scrap': 'vendor_scrap',
  'vendor:calibrate': 'vendor_calibrate',
  'vendor:reroll': 'vendor_reroll',
  'vendor:socket': 'vendor_socket',
  'vendor:denied': 'vendor_denied',
  compliance: 'compliance',
  'compliance:down': 'compliance_down',
  friction: 'friction',
  bark: 'bark',
  exitOpen: 'exitOpen',
  ...SECTOR1_ENEMY_EVENT_SOUNDS,
  ...SECTOR1_BOSS_EVENT_SOUNDS,
  ...SECTOR2_EVENT_SOUNDS,
  ...SECTOR3_EVENT_SOUNDS,
  ...SECTOR4_EVENT_SOUNDS,
  ...SECTOR5_EVENT_SOUNDS,
  // Live ECS boss (`understudy`) aliases for Sector 1 Ochre Sovereign cues
  'attack:understudy': 'attack_ochre_sovereign',
  'phase:understudy': 'phase_ochre_sovereign',
  'boss:telegraph:understudy': 'telegraph_ochre_sovereign',
  'boss:attack:understudy': 'attack_ochre_sovereign',
  'boss:phase:understudy': 'phase_ochre_sovereign',
  'boss:death:understudy': 'death_ochre_sovereign',
  // Live campaign enemy affix ID aliases -> Sector 1 rare affix sound cues
  'affix:arc_capacitor': 'affix_arc_conductor',
  'affix:coolant_leak': 'affix_corrosive_leak',
  'affix:reactive_plating': 'affix_armored_bulwark',
  'affix:shield_projector': 'affix_armored_bulwark',
  'affix:overclocked_servos': 'affix_pack_commander',
  'affix:kinetic_suppressor': 'affix_armored_bulwark',
  'affix:split_volley': 'affix_pack_commander',
  'affix:signal_jammer': 'affix_pack_commander',
  'affix:vampiric_siphon': 'affix_corrosive_leak',
  'affix:phase_flicker': 'affix_arc_conductor',
  'affix:volatile_core': 'affix_volatile_sump',
};

export { UI_SOUNDS } from './uiCues';

export const TENSION_SOUNDS = {
  escalate: 'tensionEscalate',
  boss_klaxon: 'bossArrivalKlaxon',
} as const;

export type TensionCue = keyof typeof TENSION_SOUNDS;

const TENSION_BAND_RANK: Readonly<Record<TensionBand, number>> = {
  extraction_relief: 0,
  recon: 1,
  escalating: 2,
  compressed: 3,
  boss_telegraph: 4,
  boss_climax: 5,
};

/**
 * Resolves which procedural tension foley cue (if any) should fire on a tension band
 * or boss phase transition. Returns null when tension stays flat or drops.
 */
export function tensionCueForTransition(
  prevBand: TensionBand | null,
  nextBand: TensionBand,
  prevBossPhase: BossPhase = 1,
  nextBossPhase: BossPhase = 1,
): TensionCue | null {
  if (nextBand === 'boss_telegraph' && prevBand !== 'boss_telegraph') return 'boss_klaxon';
  if (nextBand === 'boss_climax' && prevBand === 'boss_climax' && nextBossPhase > prevBossPhase) {
    return 'boss_klaxon';
  }
  if (nextBand === 'boss_climax' && prevBand !== 'boss_climax' && prevBand !== 'boss_telegraph') {
    return 'boss_klaxon';
  }
  if (
    prevBand !== null &&
    nextBand !== 'boss_climax' &&
    nextBand !== 'boss_telegraph' &&
    TENSION_BAND_RANK[nextBand] > TENSION_BAND_RANK[prevBand]
  ) {
    return 'escalate';
  }
  return null;
}

const SURFACE_NAMES: Record<number, string> = {
  [Surface.ASPHALT]: 'asphalt',
  [Surface.CONCRETE]: 'concrete',
  [Surface.GRATE]: 'grate',
  [Surface.LINOLEUM]: 'linoleum',
  [Surface.FLOODED]: 'flooded',
  [Surface.PLYWOOD]: 'plywood',
};

/** Weapon class named inside a weapon id ('rebar_halberd' -> 'halberd'), or null. */
export function weaponClassOf(weapon: string): string | null {
  for (const c of WEAPON_CLASSES) if (weapon.includes(c)) return c;
  return null;
}

const PROP_MATERIALS: Readonly<Record<string, 'wood' | 'metal' | 'electronic'>> = {
  crate: 'wood',
  table: 'wood',
  chair: 'wood',
  office_chair: 'wood',
  plywood_flat: 'wood',
  locker: 'metal',
  cart: 'metal',
  cable_spool: 'metal',
  barrel_red: 'metal',
  telescreen: 'electronic',
  terminal: 'electronic',
  floodlight_stand: 'electronic',
  camera_post: 'electronic',
  barrel: 'metal',
  dumpster: 'metal',
  pipe: 'metal',
  scaffold: 'metal',
  ac_unit: 'metal',
  vending: 'electronic',
  booth: 'electronic',
};

export type FurnitureMaterial = 'wood' | 'metal' | 'electronic' | 'glass' | 'concrete';

/** Material of a breakable prop kind for its break sound. */
export function propMaterial(kind: string): 'wood' | 'metal' | 'electronic' {
  const base = kind.split('#')[0] ?? kind;
  const direct = PROP_MATERIALS[base];
  if (direct) return direct;
  if (/barrel|dumpster|pipe|locker|cart|scaffold|ac_unit|cable/.test(base)) return 'metal';
  if (/camera|telescreen|terminal|floodlight|vending|booth/.test(base)) return 'electronic';
  return 'wood';
}

/** Material of destructible furniture or cover for demolition foley routing. */
export function furnitureMaterial(kind: string): FurnitureMaterial {
  const base = kind.split('#')[0] ?? kind;
  if (/glass|window|pane|display|showcase|vitrine/.test(base)) return 'glass';
  if (/concrete|pillar|planter|barrier|wall|block|bunker|jersey/.test(base)) return 'concrete';
  if (/industrial_crate|reinforced_crate|bulkhead|metal|steel|iron/.test(base)) return 'metal';
  return propMaterial(base);
}

/** Extended audio-only event shapes supported by `eventKeys` alongside `SimEvent`. */
export type AudioRoutingEvent =
  | SimEvent
  | { type: 'drop'; what: 'augment'; tier?: number; x?: number; z?: number }
  | { type: 'furniture_break'; material: FurnitureMaterial; x?: number; z?: number }
  | {
      type: 'coverDestroyed';
      material?: FurnitureMaterial;
      kind?: string;
      tier?: string;
      coverId?: string;
      x?: number;
      z?: number;
    }
  | { type: 'propBroken'; material?: FurnitureMaterial; kind?: string; x?: number; z?: number }
  | {
      type: 'aggro' | 'attack' | 'hurt' | 'move' | 'phase';
      kind: string;
      archetype?: string;
      x?: number;
      z?: number;
    }
  | { type: 'telegraph' | 'death'; kind: string; archetype?: string; x?: number; z?: number }
  | {
      type: 'boss';
      action: 'spawn' | 'telegraph' | 'attack' | 'phase' | 'death';
      kind: string;
      archetype?: string;
      x?: number;
      z?: number;
    }
  | { type: 'affix'; affix: string; archetype?: string; x?: number; z?: number };

/** EVENT_SOUNDS keys for an event, most specific first. Empty when the event is silent. */
export function eventKeys(e: AudioRoutingEvent): string[] {
  switch (e.type) {
    case 'swing':
    case 'shot': {
      const c = weaponClassOf(e.weapon);
      return c ? [`${e.type}:${c}`, e.type] : [e.type];
    }
    case 'telegraph':
      return e.archetype
        ? [`telegraph:${e.archetype}`, `telegraph:${e.kind}`, 'telegraph']
        : [`telegraph:${e.kind}`, 'telegraph'];
    case 'hit':
      return e.player ? ['hit:player', 'hit'] : e.crit ? ['hit:crit', 'hit'] : ['hit'];
    case 'death':
      return e.archetype
        ? [`death:${e.archetype}`, `death:${e.kind}`, 'death']
        : [`death:${e.kind}`, 'death'];
    case 'aggro':
    case 'attack':
    case 'hurt':
    case 'move':
      return e.archetype
        ? [`${e.type}:${e.archetype}`, `${e.type}:${e.kind}`, e.type]
        : [`${e.type}:${e.kind}`, e.type];
    case 'phase':
      return e.archetype
        ? [`phase:${e.archetype}`, `boss:phase:${e.archetype}`, `phase:${e.kind}`, `boss:phase:${e.kind}`]
        : [`phase:${e.kind}`, `boss:phase:${e.kind}`];
    case 'boss':
      return e.archetype
        ? [
            `boss:${e.action}:${e.archetype}`,
            `${e.action}:${e.archetype}`,
            `boss:${e.action}:${e.kind}`,
            `${e.action}:${e.kind}`,
            e.action,
          ]
        : [`boss:${e.action}:${e.kind}`, `${e.action}:${e.kind}`, e.action];
    case 'enemy_ability':
      return [
        `enemy_ability:${e.archetype}:${e.action}`,
        `enemy_ability:${e.action}`,
        `enemy_ability:${e.archetype}`,
        `attack:${e.archetype}`,
        'attack',
      ];
    case 'affix':
      return e.archetype
        ? [`affix:${e.affix}:${e.archetype}`, `affix:${e.affix}`, 'affix']
        : [`affix:${e.affix}`, 'affix'];
    case 'step': {
      const s = SURFACE_NAMES[e.surface] ?? 'concrete';
      return e.wet ? [`step:${s}:wet`, `step:${s}`, 'step'] : [`step:${s}`, 'step'];
    }
    case 'drop': {
      if (e.what === 'item') {
        const tier = Math.min(6, Math.max(1, e.tier || 1));
        return [`drop:t${tier}`, 'drop'];
      }
      return [`drop:${e.what}`, 'drop'];
    }
    case 'pickup':
      if (e.what === 'item' && e.item?.kind === 'prop') return ['pickup:prop', 'pickup:item', 'pickup'];
      return [`pickup:${e.what}`, 'pickup'];
    case 'propBreak':
      return [`propBreak:${e.kind}`, `propBreak:${furnitureMaterial(e.kind)}`, 'propBreak'];
    case 'furniture_break':
      return [`furniture_break:${e.material}`, 'furniture_break'];
    case 'coverDestroyed': {
      const mat =
        e.material ?? (e.kind ? furnitureMaterial(e.kind) : e.tier ? furnitureMaterial(e.tier) : 'concrete');
      return [`furniture_break:${mat}`, `coverDestroyed:${mat}`, 'coverDestroyed'];
    }
    case 'propBroken': {
      const mat = e.material ?? (e.kind ? furnitureMaterial(e.kind) : 'wood');
      return [`furniture_break:${mat}`, `propBroken:${mat}`, 'propBroken'];
    }
    case 'equip':
      return e.item.weaponClass ? ['equip:weapon', 'equip'] : ['equip'];
    case 'vendor':
      return [`vendor:${e.action}`, 'vendor'];
    case 'compliance':
      return e.delta < 0 ? ['compliance:down'] : ['compliance'];
    case 'friction':
      return e.delta > 0 ? ['friction'] : [];
    default:
      return [(e as { type: string }).type];
  }
}

/**
 * Resolves the first matching sound id in `SOUNDS` for an event via `eventKeys` and `EVENT_SOUNDS`.
 * Returns `undefined` when the event is silent or unmapped.
 */
export function resolveSound(e: AudioRoutingEvent): string | undefined {
  for (const key of eventKeys(e)) {
    const entry = EVENT_SOUNDS[key];
    if (typeof entry === 'string') return SOUNDS[entry] ? entry : undefined;
    if (Array.isArray(entry)) {
      const first = entry.find((name) => Boolean(SOUNDS[name]));
      if (first) return first;
    }
  }
  return undefined;
}

/** World position of an event, or null for sounds heard at the listener. */
export function eventPosition(e: SimEvent): { x: number; z: number } | null {
  return 'x' in e && 'z' in e && typeof e.x === 'number' && typeof e.z === 'number'
    ? { x: e.x, z: e.z }
    : null;
}

/** Big moments get a delay throw (multiplier on the sound's delay send). */
export function throwFor(e: SimEvent): number {
  if (e.type === 'hit' && e.killed) return 3;
  if (e.type === 'death' && e.elite) return 3;
  if (e.type === 'explosion' || e.type === 'playerDeath') return 2;
  return 1;
}

/** Positional hum/buzz voice of a light kind. Levels are pre-attenuation gains. */
export interface LightHum {
  wave: OscillatorType;
  freq: number;
  /** Second partial (Hz) at half level, 0 for none. */
  partial: number;
  filter: FilterDef;
  level: number;
  /** Arc crackle level on flicker transitions. */
  crackle: number;
  /** Constant crackle (fire). */
  bed: number;
}

export const LIGHT_HUMS: Record<LevelLight['kind'], LightHum> = {
  tube: {
    wave: 'sawtooth',
    freq: 120,
    partial: 240,
    filter: { type: 'bandpass', freq: 1800, q: 0.8 },
    level: 0.06,
    crackle: 0.1,
    bed: 0,
  },
  sign: {
    wave: 'sawtooth',
    freq: 120,
    partial: 360,
    filter: { type: 'bandpass', freq: 3000, q: 0.6 },
    level: 0.07,
    crackle: 0.12,
    bed: 0,
  },
  crt: {
    wave: 'sine',
    freq: 15625,
    partial: 60,
    filter: { type: 'highpass', freq: 40, q: 0.5 },
    level: 0.03,
    crackle: 0.05,
    bed: 0,
  },
  sodium: {
    wave: 'square',
    freq: 100,
    partial: 200,
    filter: { type: 'bandpass', freq: 700, q: 1.2 },
    level: 0.04,
    crackle: 0.08,
    bed: 0,
  },
  flood: {
    wave: 'sawtooth',
    freq: 100,
    partial: 300,
    filter: { type: 'bandpass', freq: 500, q: 1 },
    level: 0.05,
    crackle: 0.08,
    bed: 0,
  },
  emergency: {
    wave: 'square',
    freq: 120,
    partial: 0,
    filter: { type: 'bandpass', freq: 1200, q: 1.5 },
    level: 0.04,
    crackle: 0.06,
    bed: 0,
  },
  barrel_fire: {
    wave: 'sine',
    freq: 40,
    partial: 0,
    filter: { type: 'lowpass', freq: 300, q: 0.7 },
    level: 0.02,
    crackle: 0.05,
    bed: 0.12,
  },
};

/** True if a light gets a positional voice: misbehaving, or a kind that always hums. */
export function lightIsHeard(l: Pick<LevelLight, 'kind' | 'flicker'>): boolean {
  return (
    l.flicker === 'buzz' ||
    l.flicker === 'dying' ||
    l.flicker === 'strobe' ||
    l.kind === 'tube' ||
    l.kind === 'sign' ||
    l.kind === 'crt' ||
    l.kind === 'barrel_fire'
  );
}
