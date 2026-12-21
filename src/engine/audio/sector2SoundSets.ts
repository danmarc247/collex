/**
 * Procedural ZzFX + filtered-noise sound sets and event routing table for Sector 2
 * (Foundry & Ferrofluid) enemies, Zone Bosses, and the Cobalt Leviathan capstone boss.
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

export interface Sector2SoundDef {
  layers: SoundLayerLocal[];
  gain: number;
  pitchVar: number;
  reverb: number;
  delay: number;
  maxPerFrame?: number;
  minGapTicks?: number;
  maxDist?: number;
}

/** 8-slot ZzFX design tuple: [volume, freq, attack, sustain, release, waveShape, pitchBend, freqVar]. */
export type Sector2ZzfxDesignTuple = readonly [
  volume: number,
  freq: number,
  attack: number,
  sustain: number,
  release: number,
  shape: number,
  slide: number,
  pitchVar: number,
];

export const SECTOR2_DESIGN_ZZFX_TUPLES = {
  aggro_foundry_smelter: [0.3, 120, 0.05, 0.4, 0.3, 1, 0, 0.1],
  attack_foundry_smelter: [0.6, 80, 0.02, 0.2, 0.4, 3, -0.2, 0.2],
  telegraph_ferrofluid_hound: [0.25, 440, 0.01, 0.1, 0.15, 0, 0.3, 0.05],
  attack_ferrofluid_hound: [0.5, 320, 0.01, 0.15, 0.2, 1, 0.1, 0.1],
  attack_sodium_arc_drone: [0.45, 1200, 0.005, 0.08, 0.1, 3, 0.5, 0.3],
  attack_slag_brute: [0.8, 55, 0.05, 0.3, 0.6, 2, -0.4, 0.05],
  phase_cobalt_leviathan: [1.0, 40, 0.1, 1.2, 1.5, 2, -0.6, 0.02],
} as const satisfies Record<string, Sector2ZzfxDesignTuple>;

function fromDesignTuple(
  tuple: Sector2ZzfxDesignTuple,
  extra: Omit<ZzfxSpecLocal, 'volume' | 'freq' | 'attack' | 'sustain' | 'release' | 'shape' | 'slide'> = {},
): ZzfxSpecLocal {
  const [volume, freq, attack, sustain, release, shape, slide] = tuple;
  return { volume, freq, attack, sustain, release, shape, slide, ...extra };
}

const z = (zzfx: ZzfxSpecLocal, at = 0, gain = 1): SoundLayerLocal => ({ zzfx, at, gain });
const n = (noise: NoiseSpecLocal, at = 0, gain = 1): SoundLayerLocal => ({ noise, at, gain });
const bp = (freq: number, q = 1): FilterDef => ({ type: 'bandpass', freq, q });
const lp = (freq: number, q = 0.7): FilterDef => ({ type: 'lowpass', freq, q });
const hp = (freq: number, q = 0.7): FilterDef => ({ type: 'highpass', freq, q });

export const SECTOR2_BASE_ENEMY_KINDS = [
  'foundry_smelter',
  'ferrofluid_hound',
  'sodium_arc_drone',
  'slag_brute',
] as const;
export type Sector2BaseEnemyKind = (typeof SECTOR2_BASE_ENEMY_KINDS)[number];

export const SECTOR2_CAPSTONE_BOSS_ID = 'cobalt_leviathan' as const;
export const SECTOR2_ZONE_BOSS_IDS = [
  'monolith_arbiter',
  'copper_oxide_king',
  'copper_oxide_prime',
  'amber_hydra',
  'amber_manifold',
] as const;
export const SECTOR2_ALL_BOSS_IDS = [SECTOR2_CAPSTONE_BOSS_ID, ...SECTOR2_ZONE_BOSS_IDS] as const;

/** 0.8s at 60 Hz fixed simulation rate — synchronized with Cobalt Leviathan phase-shift invulnerability. */
export const COBALT_LEVIATHAN_PHASE_MIN_GAP_TICKS = 48;

export const SECTOR2_SOUNDS: Record<string, Sector2SoundDef> = {
  // --- Foundry Smelter (furnace roar + heavy thermal sizzle) ----------------------------------
  aggro_foundry_smelter: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.aggro_foundry_smelter, { filter: -750 })),
      n(
        { color: 'pink', dur: 0.45, attack: 0.05, release: 0.35, filter: bp(680, 2.2), sweep: 1.8 },
        0.02,
        0.65,
      ),
    ],
    gain: 0.4,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.aggro_foundry_smelter[7],
    reverb: 0.32,
    delay: 0.12,
    maxPerFrame: 3,
  },
  telegraph_foundry_smelter: {
    layers: [
      z({
        freq: 145,
        attack: 0.28,
        sustain: 0.1,
        release: 0.08,
        shape: 2,
        slide: 4,
        filter: -1100,
        volume: 0.7,
      }),
      n({ color: 'pink', dur: 0.42, attack: 0.32, release: 0.08, filter: bp(920, 2.8), sweep: 2.2 }, 0, 0.55),
    ],
    gain: 0.35,
    pitchVar: 0.05,
    reverb: 0.3,
    delay: 0.1,
    maxPerFrame: 3,
  },
  attack_foundry_smelter: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.attack_foundry_smelter, { filter: -980 })),
      n({ color: 'white', dur: 0.36, attack: 0.01, release: 0.32, filter: hp(2600), tremolo: 34 }, 0.01, 0.7),
      n({ color: 'brown', dur: 0.4, attack: 0.005, release: 0.38, filter: lp(480) }, 0, 0.75),
    ],
    gain: 0.7,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.attack_foundry_smelter[7],
    reverb: 0.38,
    delay: 0.18,
    maxPerFrame: 2,
  },
  hurt_foundry_smelter: {
    layers: [
      z({ freq: 210, release: 0.14, shape: 2, slide: -6, modulation: 1.6, filter: -1200, volume: 0.75 }),
      n(
        { color: 'pink', dur: 0.18, attack: 0.002, release: 0.16, filter: bp(1400, 3.2), sweep: 0.6 },
        0,
        0.6,
      ),
    ],
    gain: 0.45,
    pitchVar: 0.07,
    reverb: 0.25,
    delay: 0.08,
    maxPerFrame: 3,
  },
  move_foundry_smelter: {
    layers: [
      z({ freq: 72, release: 0.09, shape: 1, slide: -1.5, volume: 0.65 }),
      n({ color: 'brown', dur: 0.11, attack: 0.003, release: 0.1, filter: lp(380) }, 0, 0.75),
    ],
    gain: 0.22,
    pitchVar: 0.08,
    reverb: 0.18,
    delay: 0,
    maxPerFrame: 3,
    minGapTicks: 8,
    maxDist: 18,
  },
  death_foundry_smelter: {
    layers: [
      z({ freq: 92, sustain: 0.14, release: 0.42, shape: 2, slide: -3, filter: -700, volume: 0.9 }),
      n({ color: 'brown', dur: 0.55, attack: 0.004, release: 0.5, filter: lp(600), sweep: 0.35 }, 0, 0.85),
      n(
        { color: 'white', dur: 0.38, attack: 0.01, release: 0.34, filter: hp(3200), tremolo: 28 },
        0.06,
        0.55,
      ),
    ],
    gain: 0.9,
    pitchVar: 0.06,
    reverb: 0.45,
    delay: 0.25,
    maxPerFrame: 3,
  },

  // --- Ferrofluid Hound (viscous fluid squelch + rapid metallic pitter-patter) ----------------
  aggro_ferrofluid_hound: {
    layers: [
      z({ freq: 520, attack: 0.01, sustain: 0.06, release: 0.14, shape: 1, slide: 14, volume: 0.8 }),
      n(
        { color: 'pink', dur: 0.16, attack: 0.008, release: 0.14, filter: bp(1900, 3.2), sweep: 1.6 },
        0.01,
        0.55,
      ),
    ],
    gain: 0.35,
    pitchVar: 0.06,
    reverb: 0.22,
    delay: 0.06,
    maxPerFrame: 3,
  },
  telegraph_ferrofluid_hound: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.telegraph_ferrofluid_hound)),
      n({ color: 'pink', dur: 0.18, attack: 0.1, release: 0.07, filter: bp(1500, 2.8), sweep: 1.5 }, 0, 0.45),
    ],
    gain: 0.3,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.telegraph_ferrofluid_hound[7],
    reverb: 0.22,
    delay: 0.05,
    maxPerFrame: 4,
  },
  attack_ferrofluid_hound: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.attack_ferrofluid_hound)),
      n(
        { color: 'pink', dur: 0.18, attack: 0.003, release: 0.16, filter: bp(1250, 2.4), sweep: 0.55 },
        0,
        0.65,
      ),
    ],
    gain: 0.6,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.attack_ferrofluid_hound[7],
    reverb: 0.24,
    delay: 0.08,
    maxPerFrame: 3,
  },
  hurt_ferrofluid_hound: {
    layers: [
      z({ freq: 880, release: 0.08, shape: 1, slide: -28, volume: 0.78 }),
      n({ color: 'pink', dur: 0.09, attack: 0.002, release: 0.08, filter: bp(2200, 2.6) }, 0, 0.55),
    ],
    gain: 0.4,
    pitchVar: 0.09,
    reverb: 0.2,
    delay: 0.04,
    maxPerFrame: 3,
  },
  move_ferrofluid_hound: {
    layers: [
      z({ freq: 240, release: 0.045, shape: 1, slide: -4, volume: 0.5 }),
      n({ color: 'pink', dur: 0.055, attack: 0.001, release: 0.05, filter: bp(1450, 2.2) }, 0, 0.6),
    ],
    gain: 0.18,
    pitchVar: 0.12,
    reverb: 0.12,
    delay: 0,
    maxPerFrame: 4,
    minGapTicks: 4,
    maxDist: 14,
  },
  death_ferrofluid_hound: {
    layers: [
      z({ freq: 480, release: 0.18, shape: 1, slide: -22, volume: 0.8 }),
      n(
        { color: 'pink', dur: 0.24, attack: 0.002, release: 0.22, filter: bp(1100, 1.8), sweep: 0.4 },
        0,
        0.75,
      ),
    ],
    gain: 0.8,
    pitchVar: 0.08,
    reverb: 0.3,
    delay: 0.14,
    maxPerFrame: 4,
  },

  // --- Sodium-Arc Drone (electric arc crackle + high-frequency whine) -------------------------
  aggro_sodium_arc_drone: {
    layers: [
      z({
        freq: 980,
        attack: 0.02,
        sustain: 0.08,
        release: 0.12,
        shape: 3,
        slide: 8,
        tremolo: 0.35,
        repeatTime: 0.03,
        volume: 0.7,
      }),
      n({ color: 'white', dur: 0.18, attack: 0.01, release: 0.15, filter: hp(3600), tremolo: 36 }, 0, 0.45),
    ],
    gain: 0.32,
    pitchVar: 0.04,
    reverb: 0.28,
    delay: 0.14,
    maxPerFrame: 3,
  },
  telegraph_sodium_arc_drone: {
    layers: [
      z({
        freq: 1050,
        attack: 0.16,
        release: 0.04,
        shape: 3,
        slide: 18,
        tremolo: 0.4,
        repeatTime: 0.025,
        volume: 0.65,
      }),
      n({ color: 'white', dur: 0.2, attack: 0.14, release: 0.05, filter: bp(3400, 3.8), sweep: 1.4 }, 0, 0.4),
    ],
    gain: 0.32,
    pitchVar: 0.03,
    reverb: 0.28,
    delay: 0.16,
    maxPerFrame: 4,
  },
  attack_sodium_arc_drone: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.attack_sodium_arc_drone, { bitCrush: 0.2 })),
      n({ color: 'white', dur: 0.14, attack: 0.001, release: 0.12, filter: hp(4000), tremolo: 48 }, 0, 0.55),
    ],
    gain: 0.5,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.attack_sodium_arc_drone[7],
    reverb: 0.3,
    delay: 0.18,
    maxPerFrame: 4,
  },
  hurt_sodium_arc_drone: {
    layers: [
      z({ freq: 1340, release: 0.09, shape: 5, slide: -35, bitCrush: 0.5, volume: 0.72 }),
      n(
        { color: 'white', dur: 0.12, attack: 0.001, release: 0.11, filter: bp(3200, 2.4), tremolo: 40 },
        0,
        0.55,
      ),
    ],
    gain: 0.38,
    pitchVar: 0.07,
    reverb: 0.26,
    delay: 0.12,
    maxPerFrame: 3,
  },
  move_sodium_arc_drone: {
    layers: [
      z({
        freq: 220,
        attack: 0.02,
        sustain: 0.1,
        release: 0.08,
        shape: 1,
        tremolo: 0.3,
        repeatTime: 0.035,
        filter: -950,
        volume: 0.55,
      }),
      n({ color: 'pink', dur: 0.18, attack: 0.02, release: 0.15, filter: bp(760, 2.6), tremolo: 24 }, 0, 0.4),
    ],
    gain: 0.2,
    pitchVar: 0.03,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 10,
    maxDist: 18,
  },
  death_sodium_arc_drone: {
    layers: [
      z({ freq: 1750, release: 0.18, shape: 5, slide: -65, bitCrush: 0.45, volume: 0.85 }),
      n({ color: 'white', dur: 0.26, attack: 0.001, release: 0.24, filter: hp(3800), tremolo: 38 }, 0, 0.75),
    ],
    gain: 0.85,
    pitchVar: 0.06,
    reverb: 0.4,
    delay: 0.3,
    maxPerFrame: 3,
  },

  // --- Slag Brute (massive hydraulic impact + low-frequency structural groan) -------------------
  aggro_slag_brute: {
    layers: [
      z({
        freq: 58,
        attack: 0.05,
        sustain: 0.2,
        release: 0.3,
        shape: 2,
        slide: -0.9,
        filter: -380,
        volume: 0.9,
      }),
      n({ color: 'brown', dur: 0.4, attack: 0.02, release: 0.36, filter: lp(400) }, 0, 0.8),
    ],
    gain: 0.55,
    pitchVar: 0.03,
    reverb: 0.35,
    delay: 0.1,
    maxPerFrame: 2,
  },
  telegraph_slag_brute: {
    layers: [
      z({ freq: 86, attack: 0.3, release: 0.08, shape: 2, slide: 2.4, filter: -900, volume: 0.85 }),
      n({ color: 'pink', dur: 0.38, attack: 0.28, release: 0.08, filter: bp(1150, 3.5), sweep: 1.6 }, 0, 0.5),
    ],
    gain: 0.45,
    pitchVar: 0.03,
    reverb: 0.3,
    delay: 0.08,
    maxPerFrame: 2,
  },
  attack_slag_brute: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.attack_slag_brute, { filter: -520 })),
      n({ color: 'brown', dur: 0.45, attack: 0.002, release: 0.42, filter: lp(420) }, 0, 0.9),
      n({ color: 'pink', dur: 0.18, attack: 0.002, release: 0.16, filter: bp(1200, 2.2) }, 0.01, 0.45),
    ],
    gain: 0.9,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.attack_slag_brute[7],
    reverb: 0.42,
    delay: 0.16,
    maxPerFrame: 2,
  },
  hurt_slag_brute: {
    layers: [
      z({
        freq: 108,
        attack: 0.01,
        sustain: 0.08,
        release: 0.22,
        shape: 2,
        slide: -2.2,
        modulation: 1.8,
        filter: -850,
        volume: 0.85,
      }),
      n(
        { color: 'brown', dur: 0.22, attack: 0.004, release: 0.2, filter: bp(460, 2.8), sweep: 0.7 },
        0,
        0.65,
      ),
    ],
    gain: 0.55,
    pitchVar: 0.04,
    reverb: 0.3,
    delay: 0.08,
    maxPerFrame: 2,
  },
  move_slag_brute: {
    layers: [
      z({ freq: 58, release: 0.15, shape: 0, slide: -2.2, volume: 0.85 }),
      n({ color: 'brown', dur: 0.15, attack: 0.002, release: 0.14, filter: lp(300) }, 0, 0.8),
    ],
    gain: 0.35,
    pitchVar: 0.04,
    reverb: 0.25,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 10,
    maxDist: 22,
  },
  death_slag_brute: {
    layers: [
      z({ freq: 48, sustain: 0.16, release: 0.52, shape: 0, slide: -1.4, volume: 0.95 }),
      n({ color: 'brown', dur: 0.55, attack: 0.003, release: 0.5, filter: lp(420) }, 0.04, 0.85),
      n(
        { color: 'white', dur: 0.34, attack: 0.004, release: 0.32, filter: bp(2200, 2.8), tremolo: 20 },
        0.02,
        0.55,
      ),
    ],
    gain: 0.95,
    pitchVar: 0.04,
    reverb: 0.48,
    delay: 0.25,
    maxPerFrame: 2,
  },

  // --- Sector 2 Capstone & Zone Bosses: Cobalt Leviathan -------------------------------------
  telegraph_cobalt_leviathan: {
    layers: [
      z({
        freq: 52,
        attack: 0.34,
        sustain: 0.2,
        release: 0.16,
        shape: 2,
        slide: 1.4,
        tremolo: 0.35,
        repeatTime: 0.06,
        filter: -700,
        volume: 0.9,
      }),
      z(
        { freq: 190, attack: 0.3, release: 0.14, shape: 3, slide: 4, filter: -1400, volume: 0.65 },
        0.02,
        0.55,
      ),
      n({ color: 'brown', dur: 0.68, attack: 0.36, release: 0.28, filter: bp(280, 2.6), sweep: 2.1 }, 0, 0.7),
    ],
    gain: 0.65,
    pitchVar: 0.02,
    reverb: 0.6,
    delay: 0.3,
    maxPerFrame: 1,
  },
  attack_cobalt_leviathan: {
    layers: [
      z({ freq: 44, release: 0.55, shape: 2, slide: -1.6, filter: -520, volume: 1 }),
      z({ freq: 135, release: 0.36, shape: 3, slide: -5, filter: -1000, volume: 0.8 }, 0.005, 0.72),
      n({ color: 'brown', dur: 0.62, attack: 0.002, release: 0.58, filter: lp(400) }, 0, 0.9),
      n(
        { color: 'white', dur: 0.38, attack: 0.002, release: 0.36, filter: bp(1800, 1.6), sweep: 0.4 },
        0,
        0.75,
      ),
    ],
    gain: 0.9,
    pitchVar: 0.02,
    reverb: 0.55,
    delay: 0.35,
    maxPerFrame: 1,
  },
  phase_cobalt_leviathan: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.phase_cobalt_leviathan, { filter: -780 })),
      z(
        {
          freq: 160,
          attack: 0.08,
          sustain: 0.5,
          release: 0.9,
          shape: 2,
          slide: -2,
          modulation: 2.1,
          filter: -1800,
          volume: 0.75,
        },
        0.06,
        0.65,
      ),
      n({ color: 'brown', dur: 1.4, attack: 0.08, release: 1.25, filter: lp(460), sweep: 0.45 }, 0.05, 0.85),
      n(
        { color: 'white', dur: 1.1, attack: 0.04, release: 1.0, filter: bp(2200, 2.5), sweep: 1.6 },
        0.1,
        0.65,
      ),
    ],
    gain: 1.0,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.phase_cobalt_leviathan[7],
    reverb: 0.85,
    delay: 0.55,
    maxPerFrame: 1,
    minGapTicks: COBALT_LEVIATHAN_PHASE_MIN_GAP_TICKS,
  },
  death_cobalt_leviathan: {
    layers: [
      z({
        freq: 38,
        attack: 0.01,
        sustain: 0.55,
        release: 1.6,
        shape: 2,
        slide: -0.6,
        filter: -520,
        volume: 1,
      }),
      n({ color: 'brown', dur: 1.9, attack: 0.01, release: 1.8, filter: lp(580), sweep: 0.15 }, 0, 0.95),
      n(
        { color: 'white', dur: 1.1, attack: 0.03, release: 1.0, filter: bp(1800, 2.2), sweep: 0.3 },
        0.24,
        0.65,
      ),
      z({ freq: 130, attack: 0.02, release: 1.35, shape: 0, volume: 0.6 }, 0.65),
    ],
    gain: 1.0,
    pitchVar: 0,
    reverb: 0.9,
    delay: 0.75,
    maxPerFrame: 1,
  },
};

function bossEventMappings(bossId: string): Record<string, string> {
  return {
    [`telegraph:${bossId}`]: 'telegraph_cobalt_leviathan',
    [`attack:${bossId}`]: 'attack_cobalt_leviathan',
    [`phase:${bossId}`]: 'phase_cobalt_leviathan',
    [`death:${bossId}`]: 'death_cobalt_leviathan',
    [`boss:telegraph:${bossId}`]: 'telegraph_cobalt_leviathan',
    [`boss:attack:${bossId}`]: 'attack_cobalt_leviathan',
    [`boss:phase:${bossId}`]: 'phase_cobalt_leviathan',
    [`boss:death:${bossId}`]: 'death_cobalt_leviathan',
  };
}

export const SECTOR2_EVENT_SOUNDS: Record<string, string> = {
  // Base archetypes
  'aggro:foundry_smelter': 'aggro_foundry_smelter',
  'telegraph:foundry_smelter': 'telegraph_foundry_smelter',
  'attack:foundry_smelter': 'attack_foundry_smelter',
  'hurt:foundry_smelter': 'hurt_foundry_smelter',
  'move:foundry_smelter': 'move_foundry_smelter',
  'death:foundry_smelter': 'death_foundry_smelter',

  'aggro:ferrofluid_hound': 'aggro_ferrofluid_hound',
  'telegraph:ferrofluid_hound': 'telegraph_ferrofluid_hound',
  'attack:ferrofluid_hound': 'attack_ferrofluid_hound',
  'hurt:ferrofluid_hound': 'hurt_ferrofluid_hound',
  'move:ferrofluid_hound': 'move_ferrofluid_hound',
  'death:ferrofluid_hound': 'death_ferrofluid_hound',

  'aggro:sodium_arc_drone': 'aggro_sodium_arc_drone',
  'telegraph:sodium_arc_drone': 'telegraph_sodium_arc_drone',
  'attack:sodium_arc_drone': 'attack_sodium_arc_drone',
  'hurt:sodium_arc_drone': 'hurt_sodium_arc_drone',
  'move:sodium_arc_drone': 'move_sodium_arc_drone',
  'death:sodium_arc_drone': 'death_sodium_arc_drone',

  'aggro:slag_brute': 'aggro_slag_brute',
  'telegraph:slag_brute': 'telegraph_slag_brute',
  'attack:slag_brute': 'attack_slag_brute',
  'hurt:slag_brute': 'hurt_slag_brute',
  'move:slag_brute': 'move_slag_brute',
  'death:slag_brute': 'death_slag_brute',

  // Sector 2 enemy_ability signature actions
  'enemy_ability:foundry_smelter:crucible': 'attack_foundry_smelter',
  'enemy_ability:crucible': 'attack_foundry_smelter',
  'enemy_ability:foundry_smelter': 'attack_foundry_smelter',
  'enemy_ability:ferrofluid_hound:lunge': 'attack_ferrofluid_hound',
  'enemy_ability:lunge': 'attack_ferrofluid_hound',
  'enemy_ability:ferrofluid_hound': 'attack_ferrofluid_hound',
  'enemy_ability:sodium_arc_drone:chain_arc': 'attack_sodium_arc_drone',
  'enemy_ability:chain_arc': 'attack_sodium_arc_drone',
  'enemy_ability:sodium_arc_drone': 'attack_sodium_arc_drone',
  'enemy_ability:slag_brute:armor_slam': 'attack_slag_brute',
  'enemy_ability:armor_slam': 'attack_slag_brute',
  'enemy_ability:slag_brute': 'attack_slag_brute',

  // Sector 2 Capstone & Zone Bosses
  ...bossEventMappings(SECTOR2_CAPSTONE_BOSS_ID),
  ...bossEventMappings('monolith_arbiter'),
  ...bossEventMappings('copper_oxide_king'),
  ...bossEventMappings('copper_oxide_prime'),
  ...bossEventMappings('amber_hydra'),
  ...bossEventMappings('amber_manifold'),

  // Act 2 Rare Affix IDs -> Sector 1 rare affix sound cues
  'affix:volatile': 'affix_volatile_sump',
  'affix:vampiric': 'affix_corrosive_leak',
  'affix:shielded': 'affix_armored_bulwark',
  'affix:phased': 'affix_arc_conductor',
  'affix:ferrofluid_surge': 'affix_armored_bulwark',
  'affix:thermal_crucible': 'affix_thermal_slag',
};
