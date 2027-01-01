/**
 * Procedural ZzFX + filtered-noise sound sets and event routing table for Sector 3
 * (Gallery & Optic) enemies, Zone Bosses, and the Chrome Dreadnought capstone boss.
 * Pure data only — merged into `SOUNDS` and `EVENT_SOUNDS` in `./sounds`.
 */
import { bp, hp, lp, noiseLayer as n, type SectorSoundDef, z } from './soundSetKit';
export type Sector3SoundDef = SectorSoundDef;
export { SECTOR3_DESIGN_ZZFX_TUPLES, type Sector3ZzfxDesignTuple } from './sector3EnemyLayers';

import { fromDesignTuple, SECTOR3_DESIGN_ZZFX_TUPLES, SECTOR3_ENEMY_LAYERS } from './sector3EnemyLayers';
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
  ...SECTOR3_ENEMY_LAYERS,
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
  'enemy_ability:refractive_sentinel:deflect': 'attack_refractive_suppressor',
  'enemy_ability:prism_caster:bolt_refraction': 'attack_prism_optic_projector',
  'enemy_ability:optic_stalker:ambush': 'attack_optic_flanker',
  'enemy_ability:monolith_warden:barrier_deploy': 'attack_monolith_melee_warden',

  // Sector 3 Capstone & Zone Bosses
  ...bossEventMappings(SECTOR3_CAPSTONE_BOSS_ID),
  ...bossEventMappings('ultraviolet_choreographer'),
  ...bossEventMappings('three_panel_warden'),
  ...bossEventMappings('ruby_chevron_prime'),
};
