/**
 * Procedural ZzFX + filtered-noise sound sets and event routing table for Sector 2
 * (Foundry & Ferrofluid) enemies, Zone Bosses, and the Cobalt Leviathan capstone boss.
 * Pure data only — merged into `SOUNDS` and `EVENT_SOUNDS` in `./sounds`.
 */
import { bp, lp, noiseLayer as n, type SectorSoundDef, z } from './soundSetKit';
export type Sector2SoundDef = SectorSoundDef;
export { SECTOR2_DESIGN_ZZFX_TUPLES, type Sector2ZzfxDesignTuple } from './sector2EnemyLayers';

import { fromDesignTuple, SECTOR2_DESIGN_ZZFX_TUPLES, SECTOR2_ENEMY_LAYERS } from './sector2EnemyLayers';
export const SECTOR2_BASE_ENEMY_KINDS = [
  'foundry_smelter',
  'ferrofluid_hound',
  'sodium_arc_drone',
  'slag_brute',
] as const;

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
  ...SECTOR2_ENEMY_LAYERS,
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

  // Sector 2 Rare Affix IDs -> Sector 1 rare affix sound cues
  'affix:volatile': 'affix_volatile_sump',
  'affix:vampiric': 'affix_corrosive_leak',
  'affix:shielded': 'affix_armored_bulwark',
  'affix:phased': 'affix_arc_conductor',
  'affix:ferrofluid_surge': 'affix_armored_bulwark',
  'affix:thermal_crucible': 'affix_thermal_slag',
};
