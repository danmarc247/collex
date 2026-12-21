/**
 * Procedural ZzFX + filtered-noise sound sets and event routing table for Sector 3
 * (Gallery & Optic) enemies, Zone Bosses, and the Chrome Dreadnought capstone boss.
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

export interface Sector3SoundDef {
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
export type Sector3ZzfxDesignTuple = readonly [
  volume: number,
  freq: number,
  attack: number,
  sustain: number,
  release: number,
  shape: number,
  slide: number,
  pitchVar: number,
];

export const SECTOR3_DESIGN_ZZFX_TUPLES = {
  aggro_refractive_suppressor: [0.35, 1800, 0.02, 0.3, 0.3, 0, 0.1, 0.1],
  attack_prism_optic_projector: [0.5, 2400, 0.01, 0.2, 0.25, 3, 0.2, 0.15],
  attack_optic_flanker: [0.4, 1600, 0.01, 0.1, 0.15, 1, 0.4, 0.1],
  attack_monolith_melee_warden: [0.75, 90, 0.03, 0.25, 0.5, 2, -0.3, 0.08],
  phase_chrome_dreadnought: [1.0, 60, 0.1, 1.2, 1.5, 0, -0.5, 0.03],
} as const satisfies Record<string, Sector3ZzfxDesignTuple>;

function fromDesignTuple(
  tuple: Sector3ZzfxDesignTuple,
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

export const SECTOR3_BASE_ENEMY_KINDS = [
  'refractive_suppressor',
  'prism_optic_projector',
  'optic_flanker',
  'monolith_melee_warden',
] as const;
export type Sector3BaseEnemyKind = (typeof SECTOR3_BASE_ENEMY_KINDS)[number];

/** Maps live simulation `act3GalleryRoster` IDs to canonical Sector 3 audio profile IDs. */
export const SECTOR3_ROSTER_ENEMY_ALIASES: Record<string, Sector3BaseEnemyKind> = {
  refractive_sentinel: 'refractive_suppressor',
  prism_caster: 'prism_optic_projector',
  optic_stalker: 'optic_flanker',
  monolith_warden: 'monolith_melee_warden',
};

export const SECTOR3_CAPSTONE_BOSS_ID = 'chrome_dreadnought' as const;
export const SECTOR3_ZONE_BOSS_IDS = [
  'ultraviolet_choreographer',
  'three_panel_warden',
  'ruby_chevron_prime',
] as const;
export const SECTOR3_ALL_BOSS_IDS = [SECTOR3_CAPSTONE_BOSS_ID, ...SECTOR3_ZONE_BOSS_IDS] as const;

/** 0.8 s at 60 Hz fixed simulation rate — synchronized with Chrome Dreadnought phase-shift invulnerability. */
export const CHROME_DREADNOUGHT_PHASE_MIN_GAP_TICKS = 48;

export const SECTOR3_SOUNDS: Record<string, Sector3SoundDef> = {
  // --- Refractive Suppressor (prism resonance hum + glass shimmer deflection) -----------------
  aggro_refractive_suppressor: {
    layers: [
      z(fromDesignTuple(SECTOR3_DESIGN_ZZFX_TUPLES.aggro_refractive_suppressor, { tremolo: 0.2 })),
      n(
        { color: 'white', dur: 0.35, attack: 0.03, release: 0.28, filter: bp(2600, 3.2), sweep: 1.4 },
        0.02,
        0.4,
      ),
    ],
    gain: 0.4,
    pitchVar: SECTOR3_DESIGN_ZZFX_TUPLES.aggro_refractive_suppressor[7],
    reverb: 0.55,
    delay: 0.3,
    maxPerFrame: 3,
    maxDist: 28,
  },
  telegraph_refractive_suppressor: {
    layers: [
      z({ volume: 0.35, freq: 1480, attack: 0.02, sustain: 0.16, release: 0.22, shape: 0, slide: 0.25 }),
      n({ color: 'white', dur: 0.25, attack: 0.02, release: 0.2, filter: hp(3200, 1.8) }, 0.01, 0.3),
    ],
    gain: 0.38,
    pitchVar: 0.08,
    reverb: 0.5,
    delay: 0.25,
    maxPerFrame: 3,
    maxDist: 28,
  },
  attack_refractive_suppressor: {
    layers: [
      z({ volume: 0.5, freq: 1950, attack: 0.01, sustain: 0.14, release: 0.24, shape: 3, slide: -0.15 }),
      n(
        { color: 'white', dur: 0.22, attack: 0.01, release: 0.18, filter: bp(3400, 2.8), sweep: 0.6 },
        0,
        0.45,
      ),
    ],
    gain: 0.52,
    pitchVar: 0.1,
    reverb: 0.5,
    delay: 0.28,
    maxPerFrame: 3,
    maxDist: 28,
  },
  hurt_refractive_suppressor: {
    layers: [
      z({ volume: 0.4, freq: 1120, attack: 0.005, sustain: 0.05, release: 0.18, shape: 1, slide: -0.35 }),
      n({ color: 'white', dur: 0.16, attack: 0.005, release: 0.14, filter: hp(2800, 1.5) }, 0, 0.4),
    ],
    gain: 0.42,
    pitchVar: 0.12,
    reverb: 0.4,
    delay: 0.18,
    maxPerFrame: 3,
    maxDist: 24,
  },
  move_refractive_suppressor: {
    layers: [
      z({ volume: 0.22, freq: 880, attack: 0.01, sustain: 0.06, release: 0.1, shape: 0, slide: 0.08 }),
    ],
    gain: 0.24,
    pitchVar: 0.06,
    reverb: 0.35,
    delay: 0.1,
    maxPerFrame: 3,
    maxDist: 20,
  },
  death_refractive_suppressor: {
    layers: [
      z({ volume: 0.55, freq: 2100, attack: 0.005, sustain: 0.1, release: 0.45, shape: 1, slide: -0.6 }),
      n(
        { color: 'white', dur: 0.48, attack: 0.005, release: 0.44, filter: hp(2400, 1.4), sweep: 0.45 },
        0.01,
        0.65,
      ),
    ],
    gain: 0.58,
    pitchVar: 0.1,
    reverb: 0.65,
    delay: 0.35,
    maxPerFrame: 2,
    maxDist: 30,
  },

  // --- Prism Optic Projector (laser diode focus beam + split crystal harmonic) ----------------
  aggro_prism_optic_projector: {
    layers: [
      z({ volume: 0.34, freq: 2100, attack: 0.015, sustain: 0.18, release: 0.22, shape: 0, slide: 0.2 }),
      n({ color: 'white', dur: 0.22, attack: 0.02, release: 0.18, filter: bp(3800, 3.5) }, 0.01, 0.32),
    ],
    gain: 0.38,
    pitchVar: 0.1,
    reverb: 0.5,
    delay: 0.32,
    maxPerFrame: 3,
    maxDist: 30,
  },
  telegraph_prism_optic_projector: {
    layers: [
      z({ volume: 0.4, freq: 1850, attack: 0.01, sustain: 0.2, release: 0.2, shape: 3, slide: 0.35 }),
      n(
        { color: 'white', dur: 0.26, attack: 0.01, release: 0.22, filter: bp(4200, 4.0), sweep: 1.5 },
        0,
        0.35,
      ),
    ],
    gain: 0.44,
    pitchVar: 0.1,
    reverb: 0.52,
    delay: 0.3,
    maxPerFrame: 3,
    maxDist: 30,
  },
  attack_prism_optic_projector: {
    layers: [
      z(fromDesignTuple(SECTOR3_DESIGN_ZZFX_TUPLES.attack_prism_optic_projector, { modulation: 0.15 })),
      n(
        { color: 'white', dur: 0.26, attack: 0.005, release: 0.22, filter: bp(4400, 3.4), sweep: 1.3 },
        0.005,
        0.48,
      ),
    ],
    gain: 0.6,
    pitchVar: SECTOR3_DESIGN_ZZFX_TUPLES.attack_prism_optic_projector[7],
    reverb: 0.55,
    delay: 0.35,
    maxPerFrame: 3,
    maxDist: 32,
  },
  hurt_prism_optic_projector: {
    layers: [
      z({ volume: 0.4, freq: 1500, attack: 0.005, sustain: 0.05, release: 0.16, shape: 3, slide: -0.4 }),
      n({ color: 'white', dur: 0.14, attack: 0.005, release: 0.12, filter: bp(3100, 2.5) }, 0, 0.35),
    ],
    gain: 0.42,
    pitchVar: 0.12,
    reverb: 0.4,
    delay: 0.2,
    maxPerFrame: 3,
    maxDist: 26,
  },
  move_prism_optic_projector: {
    layers: [
      z({ volume: 0.2, freq: 1320, attack: 0.01, sustain: 0.05, release: 0.09, shape: 0, slide: 0.1 }),
    ],
    gain: 0.22,
    pitchVar: 0.08,
    reverb: 0.32,
    delay: 0.14,
    maxPerFrame: 3,
    maxDist: 20,
  },
  death_prism_optic_projector: {
    layers: [
      z({ volume: 0.55, freq: 2600, attack: 0.005, sustain: 0.12, release: 0.42, shape: 3, slide: -0.75 }),
      n(
        { color: 'white', dur: 0.45, attack: 0.005, release: 0.4, filter: hp(2900, 1.8), sweep: 0.4 },
        0.01,
        0.6,
      ),
    ],
    gain: 0.58,
    pitchVar: 0.12,
    reverb: 0.65,
    delay: 0.4,
    maxPerFrame: 2,
    maxDist: 30,
  },

  // --- Optic Flanker (glass sweep ping + stealth shimmer dash) --------------------------------
  aggro_optic_flanker: {
    layers: [
      z({ volume: 0.32, freq: 1420, attack: 0.01, sustain: 0.1, release: 0.16, shape: 1, slide: 0.3 }),
      n({ color: 'white', dur: 0.18, attack: 0.01, release: 0.15, filter: hp(3600, 1.6) }, 0, 0.3),
    ],
    gain: 0.36,
    pitchVar: 0.1,
    reverb: 0.42,
    delay: 0.24,
    maxPerFrame: 4,
    maxDist: 26,
  },
  telegraph_optic_flanker: {
    layers: [
      z({ volume: 0.34, freq: 1760, attack: 0.008, sustain: 0.08, release: 0.14, shape: 0, slide: 0.45 }),
      n({ color: 'white', dur: 0.16, attack: 0.008, release: 0.14, filter: bp(4000, 3.0) }, 0, 0.3),
    ],
    gain: 0.38,
    pitchVar: 0.08,
    reverb: 0.45,
    delay: 0.22,
    maxPerFrame: 4,
    maxDist: 26,
  },
  attack_optic_flanker: {
    layers: [
      z(fromDesignTuple(SECTOR3_DESIGN_ZZFX_TUPLES.attack_optic_flanker)),
      n(
        { color: 'white', dur: 0.16, attack: 0.005, release: 0.14, filter: hp(3200, 2.0), sweep: 1.5 },
        0.005,
        0.42,
      ),
    ],
    gain: 0.5,
    pitchVar: SECTOR3_DESIGN_ZZFX_TUPLES.attack_optic_flanker[7],
    reverb: 0.45,
    delay: 0.26,
    maxPerFrame: 4,
    maxDist: 26,
  },
  hurt_optic_flanker: {
    layers: [
      z({ volume: 0.36, freq: 1240, attack: 0.004, sustain: 0.04, release: 0.12, shape: 1, slide: -0.3 }),
    ],
    gain: 0.38,
    pitchVar: 0.12,
    reverb: 0.35,
    delay: 0.15,
    maxPerFrame: 4,
    maxDist: 22,
  },
  move_optic_flanker: {
    layers: [
      n({ color: 'white', dur: 0.12, attack: 0.01, release: 0.1, filter: hp(4200, 2.2) }, 0, 0.35),
      z({ volume: 0.18, freq: 1980, attack: 0.005, sustain: 0.03, release: 0.08, shape: 0, slide: 0.2 }),
    ],
    gain: 0.22,
    pitchVar: 0.1,
    reverb: 0.35,
    delay: 0.18,
    maxPerFrame: 4,
    maxDist: 20,
  },
  death_optic_flanker: {
    layers: [
      z({ volume: 0.5, freq: 1850, attack: 0.005, sustain: 0.08, release: 0.32, shape: 1, slide: -0.55 }),
      n(
        { color: 'white', dur: 0.34, attack: 0.005, release: 0.3, filter: hp(2600, 1.5), sweep: 0.5 },
        0.01,
        0.55,
      ),
    ],
    gain: 0.52,
    pitchVar: 0.12,
    reverb: 0.58,
    delay: 0.32,
    maxPerFrame: 3,
    maxDist: 28,
  },

  // --- Monolith Melee Warden (quartz monolith impact + heavy crystal barrier resonance) -------
  aggro_monolith_melee_warden: {
    layers: [
      z({ volume: 0.55, freq: 110, attack: 0.03, sustain: 0.25, release: 0.4, shape: 2, slide: -0.12 }),
      n({ color: 'pink', dur: 0.4, attack: 0.03, release: 0.34, filter: lp(650) }, 0.01, 0.55),
    ],
    gain: 0.58,
    pitchVar: 0.06,
    reverb: 0.62,
    delay: 0.25,
    maxPerFrame: 2,
    maxDist: 30,
  },
  telegraph_monolith_melee_warden: {
    layers: [
      z({ volume: 0.52, freq: 135, attack: 0.02, sustain: 0.22, release: 0.32, shape: 2, slide: -0.2 }),
      z({ volume: 0.3, freq: 720, attack: 0.02, sustain: 0.14, release: 0.24, shape: 0, slide: 0.15 }, 0.04),
    ],
    gain: 0.55,
    pitchVar: 0.06,
    reverb: 0.58,
    delay: 0.22,
    maxPerFrame: 2,
    maxDist: 30,
  },
  attack_monolith_melee_warden: {
    layers: [
      z(fromDesignTuple(SECTOR3_DESIGN_ZZFX_TUPLES.attack_monolith_melee_warden, { filter: -620 })),
      n({ color: 'brown', dur: 0.52, attack: 0.01, release: 0.46, filter: lp(540), sweep: 0.25 }, 0, 0.72),
      n(
        { color: 'white', dur: 0.28, attack: 0.008, release: 0.24, filter: bp(2200, 2.4), sweep: 0.5 },
        0.015,
        0.4,
      ),
    ],
    gain: 0.8,
    pitchVar: SECTOR3_DESIGN_ZZFX_TUPLES.attack_monolith_melee_warden[7],
    reverb: 0.72,
    delay: 0.32,
    maxPerFrame: 2,
    maxDist: 34,
  },
  hurt_monolith_melee_warden: {
    layers: [
      z({ volume: 0.48, freq: 120, attack: 0.008, sustain: 0.06, release: 0.22, shape: 2, slide: -0.25 }),
      n({ color: 'pink', dur: 0.2, attack: 0.005, release: 0.18, filter: bp(900, 1.8) }, 0, 0.45),
    ],
    gain: 0.48,
    pitchVar: 0.08,
    reverb: 0.48,
    delay: 0.18,
    maxPerFrame: 2,
    maxDist: 28,
  },
  move_monolith_melee_warden: {
    layers: [
      z({ volume: 0.32, freq: 72, attack: 0.01, sustain: 0.08, release: 0.16, shape: 2, slide: -0.15 }),
    ],
    gain: 0.32,
    pitchVar: 0.05,
    reverb: 0.42,
    delay: 0.12,
    maxPerFrame: 2,
    maxDist: 24,
  },
  death_monolith_melee_warden: {
    layers: [
      z({ volume: 0.72, freq: 82, attack: 0.01, sustain: 0.22, release: 0.7, shape: 2, slide: -0.45 }),
      n({ color: 'brown', dur: 0.72, attack: 0.01, release: 0.66, filter: lp(480), sweep: 0.2 }, 0, 0.78),
      n(
        { color: 'white', dur: 0.45, attack: 0.02, release: 0.4, filter: hp(2100, 1.5), sweep: 0.4 },
        0.04,
        0.5,
      ),
    ],
    gain: 0.78,
    pitchVar: 0.06,
    reverb: 0.76,
    delay: 0.38,
    maxPerFrame: 1,
    maxDist: 34,
  },

  // --- Chrome Dreadnought (Capstone Boss & Zone Bosses: polarized swept-fin + harmonic hum) ---
  telegraph_chrome_dreadnought: {
    layers: [
      z({ volume: 0.72, freq: 146.83, attack: 0.04, sustain: 0.35, release: 0.45, shape: 0, slide: 0.25 }),
      z({ volume: 0.45, freq: 880, attack: 0.03, sustain: 0.25, release: 0.38, shape: 3, slide: 0.3 }, 0.06),
      n(
        { color: 'white', dur: 0.5, attack: 0.04, release: 0.42, filter: bp(2800, 3.2), sweep: 1.5 },
        0.02,
        0.48,
      ),
    ],
    gain: 0.82,
    pitchVar: 0.03,
    reverb: 0.8,
    delay: 0.5,
    maxPerFrame: 1,
  },
  attack_chrome_dreadnought: {
    layers: [
      z({ volume: 0.85, freq: 110, attack: 0.015, sustain: 0.28, release: 0.55, shape: 2, slide: -0.35 }),
      z(
        { volume: 0.55, freq: 2200, attack: 0.01, sustain: 0.22, release: 0.35, shape: 3, slide: 0.15 },
        0.02,
      ),
      n(
        { color: 'white', dur: 0.48, attack: 0.01, release: 0.42, filter: bp(3400, 2.8), sweep: 0.7 },
        0.01,
        0.6,
      ),
    ],
    gain: 0.92,
    pitchVar: 0.04,
    reverb: 0.82,
    delay: 0.55,
    maxPerFrame: 1,
  },
  phase_chrome_dreadnought: {
    layers: [
      z(fromDesignTuple(SECTOR3_DESIGN_ZZFX_TUPLES.phase_chrome_dreadnought, { tremolo: 0.18 })),
      z({ volume: 0.6, freq: 440, attack: 0.08, sustain: 0.9, release: 1.1, shape: 0, slide: 0.12 }, 0.06),
      n(
        { color: 'white', dur: 1.4, attack: 0.08, release: 1.25, filter: bp(2600, 3.4), sweep: 1.4 },
        0.04,
        0.55,
      ),
    ],
    gain: 1.0,
    pitchVar: SECTOR3_DESIGN_ZZFX_TUPLES.phase_chrome_dreadnought[7],
    reverb: 0.9,
    delay: 0.72,
    maxPerFrame: 1,
    minGapTicks: CHROME_DREADNOUGHT_PHASE_MIN_GAP_TICKS,
  },
  death_chrome_dreadnought: {
    layers: [
      z({
        volume: 1.0,
        freq: 52,
        attack: 0.01,
        sustain: 0.5,
        release: 1.5,
        shape: 0,
        slide: -0.55,
        filter: -480,
      }),
      n({ color: 'brown', dur: 1.75, attack: 0.01, release: 1.65, filter: lp(540), sweep: 0.18 }, 0, 0.9),
      n(
        { color: 'white', dur: 1.15, attack: 0.02, release: 1.05, filter: hp(2400, 1.8), sweep: 0.35 },
        0.18,
        0.68,
      ),
      z({ volume: 0.55, freq: 146.83, attack: 0.02, release: 1.3, shape: 0 }, 0.55),
    ],
    gain: 1.0,
    pitchVar: 0,
    reverb: 0.92,
    delay: 0.78,
    maxPerFrame: 1,
  },
};

function enemyEventMappings(keyId: string, canonical: Sector3BaseEnemyKind): Record<string, string> {
  return {
    [`aggro:${keyId}`]: `aggro_${canonical}`,
    [`telegraph:${keyId}`]: `telegraph_${canonical}`,
    [`attack:${keyId}`]: `attack_${canonical}`,
    [`hurt:${keyId}`]: `hurt_${canonical}`,
    [`move:${keyId}`]: `move_${canonical}`,
    [`death:${keyId}`]: `death_${canonical}`,
  };
}

function bossEventMappings(bossId: string): Record<string, string> {
  return {
    [`telegraph:${bossId}`]: 'telegraph_chrome_dreadnought',
    [`attack:${bossId}`]: 'attack_chrome_dreadnought',
    [`phase:${bossId}`]: 'phase_chrome_dreadnought',
    [`death:${bossId}`]: 'death_chrome_dreadnought',
    [`boss:telegraph:${bossId}`]: 'telegraph_chrome_dreadnought',
    [`boss:attack:${bossId}`]: 'attack_chrome_dreadnought',
    [`boss:phase:${bossId}`]: 'phase_chrome_dreadnought',
    [`boss:death:${bossId}`]: 'death_chrome_dreadnought',
  };
}

export const SECTOR3_EVENT_SOUNDS: Record<string, string> = {
  // Canonical spec archetypes
  ...enemyEventMappings('refractive_suppressor', 'refractive_suppressor'),
  ...enemyEventMappings('prism_optic_projector', 'prism_optic_projector'),
  ...enemyEventMappings('optic_flanker', 'optic_flanker'),
  ...enemyEventMappings('monolith_melee_warden', 'monolith_melee_warden'),

  // Live simulation act3GalleryRoster aliases
  ...enemyEventMappings('refractive_sentinel', 'refractive_suppressor'),
  ...enemyEventMappings('prism_caster', 'prism_optic_projector'),
  ...enemyEventMappings('optic_stalker', 'optic_flanker'),
  ...enemyEventMappings('monolith_warden', 'monolith_melee_warden'),

  // Sector 3 enemy_ability signature actions
  'enemy_ability:refractive_suppressor:deflect': 'attack_refractive_suppressor',
  'enemy_ability:refractive_sentinel:deflect': 'attack_refractive_suppressor',
  'enemy_ability:prism_optic_projector:laser_focus': 'attack_prism_optic_projector',
  'enemy_ability:prism_caster:bolt_refraction': 'attack_prism_optic_projector',
  'enemy_ability:optic_flanker:glass_sweep': 'attack_optic_flanker',
  'enemy_ability:optic_stalker:ambush': 'attack_optic_flanker',
  'enemy_ability:monolith_melee_warden:monolith_slam': 'attack_monolith_melee_warden',
  'enemy_ability:monolith_warden:barrier_deploy': 'attack_monolith_melee_warden',

  // Sector 3 Capstone & Zone Bosses
  ...bossEventMappings(SECTOR3_CAPSTONE_BOSS_ID),
  ...bossEventMappings('ultraviolet_choreographer'),
  ...bossEventMappings('three_panel_warden'),
  ...bossEventMappings('ruby_chevron_prime'),
};
