/**
 * Procedural sound definitions and event routing table for Sector 1 enemies,
 * the Ochre Sovereign boss, and Sector 1 Rare Elite affixes.
 * Pure data only — merged into `SOUNDS` and `EVENT_SOUNDS` in `./sounds`.
 */
import type { FilterDef } from './layers';

interface ZzfxSpecLocal {
  volume?: number;
  freq?: number;
  attack?: number;
  sustain?: number;
  release?: number;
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
  filter?: number;
}

interface NoiseSpecLocal {
  color: 'white' | 'pink' | 'brown';
  dur: number;
  attack: number;
  release: number;
  filter: FilterDef;
  sweep?: number;
  tremolo?: number;
}

type SoundLayerLocal =
  { zzfx: ZzfxSpecLocal; at?: number; gain?: number } | { noise: NoiseSpecLocal; at?: number; gain?: number };

export interface Sector1SoundDef {
  layers: SoundLayerLocal[];
  gain: number;
  pitchVar: number;
  reverb: number;
  delay: number;
  maxPerFrame?: number;
  minGapTicks?: number;
  maxDist?: number;
}

const z = (zzfx: ZzfxSpecLocal, at = 0, gain = 1): SoundLayerLocal => ({ zzfx, at, gain });
const n = (noise: NoiseSpecLocal, at = 0, gain = 1): SoundLayerLocal => ({ noise, at, gain });
const bp = (freq: number, q = 1): FilterDef => ({ type: 'bandpass', freq, q });
const lp = (freq: number, q = 0.7): FilterDef => ({ type: 'lowpass', freq, q });
const hp = (freq: number, q = 0.7): FilterDef => ({ type: 'highpass', freq, q });

export const SECTOR1_BASE_ENEMY_KINDS = ['standin', 'runner', 'drone', 'enforcer', 'heretic'] as const;
export type Sector1BaseEnemyKind = (typeof SECTOR1_BASE_ENEMY_KINDS)[number];

export const SECTOR1_RARE_AFFIX_IDS = [
  'thermal_slag',
  'arc_conductor',
  'corrosive_leak',
  'armored_bulwark',
  'pack_commander',
  'volatile_sump',
] as const;
export type Sector1RareAffixId = (typeof SECTOR1_RARE_AFFIX_IDS)[number];

export const SECTOR1_ENEMY_SOUNDS: Record<string, Sector1SoundDef> = {
  // --- Proxy Frame (standin) -------------------------------------------------------------------------------
  aggro_standin: {
    layers: [
      z({
        freq: 95,
        attack: 0.06,
        sustain: 0.14,
        release: 0.22,
        shape: 2,
        slide: -0.6,
        filter: -520,
        volume: 0.85,
      }),
      n({ color: 'brown', dur: 0.34, attack: 0.04, release: 0.28, filter: bp(320, 2.4), sweep: 1.6 }, 0, 0.7),
    ],
    gain: 0.35,
    pitchVar: 0.04,
    reverb: 0.25,
    delay: 0.05,
    maxPerFrame: 3,
  },
  attack_standin: {
    layers: [
      z({ freq: 115, release: 0.14, shape: 1, slide: -5, volume: 0.9 }),
      n({ color: 'brown', dur: 0.12, attack: 0.002, release: 0.11, filter: lp(650) }, 0, 0.75),
    ],
    gain: 0.5,
    pitchVar: 0.05,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 3,
  },
  hurt_standin: {
    layers: [
      n({ color: 'pink', dur: 0.11, attack: 0.002, release: 0.1, filter: bp(1100, 1.8), sweep: 0.55 }),
      z({ freq: 190, release: 0.08, shape: 2, slide: -8, filter: -1200 }, 0, 0.55),
    ],
    gain: 0.4,
    pitchVar: 0.08,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 3,
  },
  move_standin: {
    layers: [
      n({ color: 'brown', dur: 0.075, attack: 0.004, release: 0.068, filter: bp(420, 1.4), sweep: 0.8 }),
    ],
    gain: 0.18,
    pitchVar: 0.1,
    reverb: 0.1,
    delay: 0,
    maxPerFrame: 4,
    minGapTicks: 6,
    maxDist: 16,
  },

  // --- Runner ---------------------------------------------------------------------------------
  aggro_runner: {
    layers: [
      z({ freq: 920, attack: 0.01, release: 0.14, shape: 1, slide: 28, volume: 0.85 }),
      n(
        { color: 'white', dur: 0.09, attack: 0.005, release: 0.08, filter: bp(2800, 3), sweep: 1.5 },
        0.01,
        0.4,
      ),
    ],
    gain: 0.3,
    pitchVar: 0.06,
    reverb: 0.2,
    delay: 0.05,
    maxPerFrame: 3,
  },
  attack_runner: {
    layers: [
      n({ color: 'white', dur: 0.12, attack: 0.002, release: 0.11, filter: hp(2600), sweep: 0.65 }),
      z({ freq: 1450, release: 0.07, shape: 2, slide: -55, filter: -4200 }, 0, 0.5),
    ],
    gain: 0.45,
    pitchVar: 0.07,
    reverb: 0.2,
    delay: 0.05,
    maxPerFrame: 3,
  },
  hurt_runner: {
    layers: [
      z({ freq: 1650, release: 0.06, shape: 1, slide: -45, volume: 0.8 }),
      n({ color: 'white', dur: 0.055, attack: 0.001, release: 0.05, filter: bp(3400, 2.5) }, 0, 0.55),
    ],
    gain: 0.35,
    pitchVar: 0.1,
    reverb: 0.18,
    delay: 0,
    maxPerFrame: 3,
  },
  move_runner: {
    layers: [n({ color: 'pink', dur: 0.045, attack: 0.001, release: 0.04, filter: bp(1800, 1.8) })],
    gain: 0.15,
    pitchVar: 0.12,
    reverb: 0.1,
    delay: 0,
    maxPerFrame: 4,
    minGapTicks: 4,
    maxDist: 14,
  },

  // --- Drone ----------------------------------------------------------------------------------
  aggro_drone: {
    layers: [
      z({
        freq: 780,
        attack: 0.04,
        sustain: 0.12,
        release: 0.14,
        shape: 0,
        slide: 6,
        tremolo: 0.45,
        repeatTime: 0.035,
      }),
      n(
        { color: 'white', dur: 0.24, attack: 0.03, release: 0.2, filter: bp(3200, 4.5), tremolo: 26 },
        0,
        0.35,
      ),
    ],
    gain: 0.3,
    pitchVar: 0.02,
    reverb: 0.25,
    delay: 0.12,
    maxPerFrame: 3,
  },
  attack_drone: {
    layers: [
      z({ freq: 1580, release: 0.11, shape: 5, slide: -38, bitCrush: 0.25, filter: -4500 }),
      n({ color: 'white', dur: 0.05, attack: 0.001, release: 0.045, filter: hp(3800) }, 0, 0.45),
    ],
    gain: 0.4,
    pitchVar: 0.03,
    reverb: 0.25,
    delay: 0.15,
    maxPerFrame: 3,
  },
  hurt_drone: {
    layers: [
      n({ color: 'white', dur: 0.13, attack: 0.001, release: 0.12, filter: bp(2900, 2.2), tremolo: 38 }),
      z({ freq: 1120, release: 0.09, shape: 5, slide: -40, bitCrush: 0.55 }, 0, 0.6),
    ],
    gain: 0.35,
    pitchVar: 0.06,
    reverb: 0.25,
    delay: 0.1,
    maxPerFrame: 3,
  },
  move_drone: {
    layers: [
      z({
        freq: 185,
        attack: 0.03,
        sustain: 0.12,
        release: 0.08,
        shape: 1,
        tremolo: 0.35,
        repeatTime: 0.04,
        filter: -900,
      }),
      n(
        { color: 'pink', dur: 0.22, attack: 0.03, release: 0.18, filter: bp(620, 2.8), tremolo: 22 },
        0,
        0.45,
      ),
    ],
    gain: 0.2,
    pitchVar: 0.03,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 10,
    maxDist: 18,
  },

  // --- Enforcer -------------------------------------------------------------------------------
  aggro_enforcer: {
    layers: [
      z({ freq: 62, attack: 0.05, sustain: 0.18, release: 0.28, shape: 2, slide: -0.8, filter: -360 }),
      z({ freq: 240, release: 0.32, shape: 0, modulation: 2.8, volume: 0.65 }, 0.04, 0.6),
      n({ color: 'brown', dur: 0.42, attack: 0.02, release: 0.38, filter: lp(380) }, 0, 0.8),
    ],
    gain: 0.55,
    pitchVar: 0.02,
    reverb: 0.35,
    delay: 0.1,
    maxPerFrame: 2,
  },
  attack_enforcer: {
    layers: [
      z({ freq: 54, release: 0.34, shape: 0, slide: -2.2, volume: 1 }),
      n({ color: 'brown', dur: 0.32, attack: 0.002, release: 0.3, filter: lp(450) }, 0, 0.9),
      n({ color: 'pink', dur: 0.14, attack: 0.002, release: 0.13, filter: bp(1400, 2.5) }, 0.01, 0.45),
    ],
    gain: 0.65,
    pitchVar: 0.03,
    reverb: 0.4,
    delay: 0.12,
    maxPerFrame: 2,
  },
  hurt_enforcer: {
    layers: [
      z({
        freq: 118,
        attack: 0.01,
        sustain: 0.08,
        release: 0.24,
        shape: 2,
        slide: -2.5,
        modulation: 1.9,
        filter: -900,
      }),
      n(
        { color: 'brown', dur: 0.24, attack: 0.005, release: 0.22, filter: bp(480, 3.2), sweep: 0.65 },
        0,
        0.65,
      ),
    ],
    gain: 0.5,
    pitchVar: 0.04,
    reverb: 0.3,
    delay: 0.08,
    maxPerFrame: 2,
  },
  move_enforcer: {
    layers: [
      z({ freq: 65, release: 0.14, shape: 0, slide: -2.5 }),
      n({ color: 'brown', dur: 0.14, attack: 0.002, release: 0.13, filter: lp(320) }, 0, 0.8),
    ],
    gain: 0.35,
    pitchVar: 0.04,
    reverb: 0.25,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 10,
    maxDist: 22,
  },

  // --- Heretic --------------------------------------------------------------------------------
  aggro_heretic: {
    layers: [
      n({ color: 'pink', dur: 0.42, attack: 0.08, release: 0.32, filter: bp(640, 4.5), sweep: 2.3 }),
      z(
        { freq: 310, attack: 0.06, release: 0.28, shape: 0, slide: 4, tremolo: 0.3, repeatTime: 0.05 },
        0.02,
        0.5,
      ),
    ],
    gain: 0.4,
    pitchVar: 0.05,
    reverb: 0.5,
    delay: 0.25,
    maxPerFrame: 3,
  },
  attack_heretic: {
    layers: [
      z({ freq: 620, attack: 0.01, release: 0.24, shape: 2, slide: -18, modulation: 2.2, filter: -2600 }),
      n(
        { color: 'pink', dur: 0.26, attack: 0.004, release: 0.24, filter: bp(1800, 3.2), sweep: 0.5 },
        0,
        0.7,
      ),
    ],
    gain: 0.5,
    pitchVar: 0.04,
    reverb: 0.5,
    delay: 0.3,
    maxPerFrame: 3,
  },
  hurt_heretic: {
    layers: [
      z({ freq: 880, release: 0.14, shape: 5, slide: 22, bitCrush: 0.45, filter: -3200 }),
      n({ color: 'pink', dur: 0.14, attack: 0.002, release: 0.13, filter: bp(2200, 4) }, 0, 0.5),
    ],
    gain: 0.4,
    pitchVar: 0.07,
    reverb: 0.4,
    delay: 0.2,
    maxPerFrame: 3,
  },
  move_heretic: {
    layers: [n({ color: 'pink', dur: 0.15, attack: 0.03, release: 0.11, filter: bp(1600, 2.2), sweep: 1.3 })],
    gain: 0.2,
    pitchVar: 0.08,
    reverb: 0.25,
    delay: 0.05,
    maxPerFrame: 3,
    minGapTicks: 8,
    maxDist: 16,
  },

  // --- Sector 1 Boss: Ochre Sovereign ---------------------------------------------------------
  telegraph_ochre_sovereign: {
    layers: [
      z({
        freq: 58,
        attack: 0.32,
        sustain: 0.18,
        release: 0.16,
        shape: 0,
        slide: 1.8,
        tremolo: 0.4,
        repeatTime: 0.06,
      }),
      z({ freq: 175, attack: 0.3, release: 0.14, shape: 2, slide: 6, filter: -1400 }, 0.02, 0.55),
      n(
        { color: 'brown', dur: 0.65, attack: 0.35, release: 0.25, filter: bp(260, 2.8), sweep: 2.2 },
        0,
        0.65,
      ),
    ],
    gain: 0.6,
    pitchVar: 0.02,
    reverb: 0.6,
    delay: 0.3,
    maxPerFrame: 1,
  },
  attack_ochre_sovereign: {
    layers: [
      z({ freq: 48, release: 0.55, shape: 0, slide: -1.4, volume: 1 }),
      z({ freq: 140, release: 0.38, shape: 2, slide: -6, filter: -900, volume: 0.8 }, 0.005, 0.75),
      n(
        { color: 'white', dur: 0.42, attack: 0.002, release: 0.4, filter: bp(1900, 1.4), sweep: 0.35 },
        0,
        0.8,
      ),
      n({ color: 'brown', dur: 0.65, attack: 0.002, release: 0.62, filter: lp(380) }, 0, 0.9),
    ],
    gain: 0.85,
    pitchVar: 0.02,
    reverb: 0.5,
    delay: 0.35,
    maxPerFrame: 1,
  },
  phase_ochre_sovereign: {
    layers: [
      // Vacuum inhale -> massive D1 sub-drop + dark D4/Ab4 overdrive phase roar
      n({ color: 'pink', dur: 0.24, attack: 0.2, release: 0.04, filter: bp(900, 2.5), sweep: 3.2 }, 0, 0.65),
      z({ freq: 36.7, attack: 0.015, sustain: 0.45, release: 1.1, shape: 0, slide: -0.5, volume: 1 }, 0.18),
      z(
        {
          freq: 293.7,
          attack: 0.04,
          sustain: 0.36,
          release: 0.85,
          shape: 2,
          slide: 10,
          modulation: 2.4,
          filter: -3200,
        },
        0.18,
        0.85,
      ),
      z(
        { freq: 415.3, attack: 0.06, sustain: 0.3, release: 0.8, shape: 5, slide: -4, filter: -2400 },
        0.21,
        0.65,
      ),
      n(
        { color: 'pink', dur: 1.15, attack: 0.06, release: 1.0, filter: bp(1400, 3.4), sweep: 2.2 },
        0.2,
        0.65,
      ),
    ],
    gain: 0.95,
    pitchVar: 0.01,
    reverb: 0.82,
    delay: 0.58,
    maxPerFrame: 1,
  },
  death_ochre_sovereign: {
    layers: [
      // 3-Stage Boss Collapse: (1) D1 core rupture, (2) chassis implosion, (3) D3-A3-D4 resonant victory toll
      z({ freq: 36.7, attack: 0.01, sustain: 0.55, release: 1.7, shape: 0, slide: -0.55, volume: 1 }),
      n({ color: 'brown', dur: 2.1, attack: 0.01, release: 1.95, filter: lp(640), sweep: 0.12 }, 0, 0.98),
      n(
        { color: 'pink', dur: 1.25, attack: 0.03, release: 1.15, filter: bp(1500, 2.2), sweep: 0.22 },
        0.32,
        0.68,
      ),
      z({ freq: 146.8, attack: 0.02, release: 1.5, shape: 0, volume: 0.6 }, 0.78),
      z({ freq: 220, attack: 0.03, release: 1.55, shape: 0, volume: 0.55 }, 0.86),
      z({ freq: 293.7, attack: 0.04, release: 1.65, shape: 0, volume: 0.5 }, 0.94),
      n(
        { color: 'white', dur: 0.85, attack: 0.02, release: 0.8, filter: bp(2800, 3), sweep: 0.28 },
        0.48,
        0.4,
      ),
    ],
    gain: 1.1,
    pitchVar: 0,
    reverb: 0.9,
    delay: 0.75,
    maxPerFrame: 1,
  },

  // --- Sector 1 Rare Elite Affixes ------------------------------------------------------------
  affix_thermal_slag: {
    layers: [
      n({ color: 'white', dur: 0.36, attack: 0.01, release: 0.33, filter: hp(3200), tremolo: 42 }),
      z({ freq: 180, release: 0.18, shape: 4, noise: 0.6, filter: -1400 }, 0, 0.55),
    ],
    gain: 0.45,
    pitchVar: 0.06,
    reverb: 0.25,
    delay: 0.1,
    maxPerFrame: 2,
  },
  affix_arc_conductor: {
    layers: [
      z({ freq: 2100, release: 0.12, shape: 5, slide: -65, bitCrush: 0.5, tremolo: 0.6, repeatTime: 0.02 }),
      n({ color: 'white', dur: 0.14, attack: 0.001, release: 0.13, filter: hp(4200), tremolo: 55 }, 0, 0.75),
    ],
    gain: 0.5,
    pitchVar: 0.06,
    reverb: 0.3,
    delay: 0.2,
    maxPerFrame: 2,
  },
  affix_corrosive_leak: {
    layers: [
      n({ color: 'pink', dur: 0.34, attack: 0.015, release: 0.3, filter: bp(2400, 3.2), tremolo: 24 }),
      z({ freq: 640, release: 0.07, shape: 0, slide: 18 }, 0.06, 0.5),
    ],
    gain: 0.4,
    pitchVar: 0.08,
    reverb: 0.25,
    delay: 0.1,
    maxPerFrame: 2,
  },
  affix_armored_bulwark: {
    layers: [
      z({ freq: 380, release: 0.35, shape: 0, modulation: 3.4 }),
      n({ color: 'white', dur: 0.22, attack: 0.001, release: 0.2, filter: bp(2600, 6.5) }, 0, 0.65),
    ],
    gain: 0.55,
    pitchVar: 0.04,
    reverb: 0.4,
    delay: 0.15,
    maxPerFrame: 2,
  },
  affix_pack_commander: {
    layers: [
      z({ freq: 294, attack: 0.03, sustain: 0.18, release: 0.25, shape: 2, filter: -1800 }),
      z({ freq: 440, attack: 0.04, sustain: 0.16, release: 0.26, shape: 2, filter: -2200 }, 0.02, 0.65),
    ],
    gain: 0.6,
    pitchVar: 0.02,
    reverb: 0.45,
    delay: 0.25,
    maxPerFrame: 2,
  },
  affix_volatile_sump: {
    layers: [
      z({ freq: 68, attack: 0.16, release: 0.28, shape: 2, slide: 4, filter: -500 }),
      n({ color: 'brown', dur: 0.44, attack: 0.14, release: 0.28, filter: bp(340, 2), sweep: 2.6 }, 0, 0.85),
      n({ color: 'white', dur: 0.12, attack: 0.002, release: 0.11, filter: hp(2000) }, 0.24, 0.65),
    ],
    gain: 0.7,
    pitchVar: 0.04,
    reverb: 0.45,
    delay: 0.25,
    maxPerFrame: 2,
  },
};

export const SECTOR1_ENEMY_EVENT_SOUNDS: Record<string, string> = {
  // Base archetypes
  'aggro:standin': 'aggro_standin',
  'attack:standin': 'attack_standin',
  'hurt:standin': 'hurt_standin',
  'move:standin': 'move_standin',
  'aggro:runner': 'aggro_runner',
  'attack:runner': 'attack_runner',
  'hurt:runner': 'hurt_runner',
  'move:runner': 'move_runner',
  'aggro:drone': 'aggro_drone',
  'attack:drone': 'attack_drone',
  'hurt:drone': 'hurt_drone',
  'move:drone': 'move_drone',
  'aggro:enforcer': 'aggro_enforcer',
  'attack:enforcer': 'attack_enforcer',
  'hurt:enforcer': 'hurt_enforcer',
  'move:enforcer': 'move_enforcer',
  'aggro:heretic': 'aggro_heretic',
  'attack:heretic': 'attack_heretic',
  'hurt:heretic': 'hurt_heretic',
  'move:heretic': 'move_heretic',
  // Sector 1 Boss: Ochre Sovereign
  'telegraph:ochre_sovereign': 'telegraph_ochre_sovereign',
  'attack:ochre_sovereign': 'attack_ochre_sovereign',
  'phase:ochre_sovereign': 'phase_ochre_sovereign',
  'death:ochre_sovereign': 'death_ochre_sovereign',
  'boss:telegraph:ochre_sovereign': 'telegraph_ochre_sovereign',
  'boss:attack:ochre_sovereign': 'attack_ochre_sovereign',
  'boss:phase:ochre_sovereign': 'phase_ochre_sovereign',
  'boss:death:ochre_sovereign': 'death_ochre_sovereign',
  // Sector 1 Rare Elite Affixes
  'affix:thermal_slag': 'affix_thermal_slag',
  'affix:arc_conductor': 'affix_arc_conductor',
  'affix:corrosive_leak': 'affix_corrosive_leak',
  'affix:armored_bulwark': 'affix_armored_bulwark',
  'affix:pack_commander': 'affix_pack_commander',
  'affix:volatile_sump': 'affix_volatile_sump',
};
