/** Sector V rare affixes: stat bounds, definitions and name aliases. */

import { createRng, deriveSeed } from '../../core';
import type { AilmentKind } from '../roster';
import { ACT5_AFFIX_IDS, type Act5AffixId } from './constants';

export type Act5AffixCategory = 'paradox' | 'collapse' | 'void';

export interface Act5AffixAilmentProfile {
  readonly kind: AilmentKind;
  readonly proximityRange: number;
  readonly proximityBuildupPerStep: number;
  readonly hitBuildup: number;
}

export interface Act5AffixDef {
  readonly id: Act5AffixId;
  readonly name: string;
  readonly category: Act5AffixCategory;
  readonly description: string;
  readonly hpMult: number;
  readonly damageMult: number;
  readonly radiusMult: number;
  readonly speedMult: number;
  readonly armorBonus: number;
  readonly rimColor: string;
  readonly icon: string;
  readonly badgeLabel: string;
  readonly lootTierBonus: number;
  readonly scripBonus: number;
  readonly ailment: Act5AffixAilmentProfile | null;
  readonly shieldRatio: number;
  readonly blinkCooldownMult: number;
  readonly distortionSlowBonusPct: number;
  readonly anomalyReflectRatio: number;
  readonly deathExplosionRadius: number;
  readonly deathExplosionDamageMult: number;
}

export const ACT5_ELITE_STAT_MULTIPLIERS = {
  hp: 3.5,
  damage: 1.72,
  radius: 1.28,
} as const;

export const ACT5_AFFIX_STAT_BOUNDS = {
  minHpMult: 2.5,
  maxHpMult: 5.0,
  minDamageMult: 1.3,
  maxDamageMult: 2.6,
  minRadiusMult: 1.05,
  maxRadiusMult: 1.75,
  minSpeedMult: 0.8,
  maxSpeedMult: 1.5,
  maxArmorBonus: 40,
  maxShieldRatio: 1.0,
  maxDeathExplosionRadius: 9.0,
} as const;

export const ACT5_AFFIX_DEFS: Readonly<Record<Act5AffixId, Act5AffixDef>> = {
  paradox_tethered: {
    id: 'paradox_tethered',
    name: 'Paradox-Tethered',
    category: 'paradox',
    description: 'Binds nearby targets with recursive synaptic tethers that reflect anomaly spikes.',
    hpMult: ACT5_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT5_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT5_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.08,
    armorBonus: 8,
    rimColor: '#7a3cff',
    icon: 'act5_paradox_tethered',
    badgeLabel: 'PARADOX',
    lootTierBonus: 1,
    scripBonus: 72,
    ailment: {
      kind: 'arc_shock',
      proximityRange: 4.0,
      proximityBuildupPerStep: 0.55,
      hitBuildup: 28,
    },
    shieldRatio: 0.25,
    blinkCooldownMult: 0.75,
    distortionSlowBonusPct: 0,
    anomalyReflectRatio: 0.5,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
  },
  astrolabe_bastion: {
    id: 'astrolabe_bastion',
    name: 'Astrolabe Bastion',
    category: 'collapse',
    description: 'Projects a high-capacity orbital shield that erupts in projectiles on break.',
    hpMult: ACT5_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT5_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT5_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 0.96,
    armorBonus: 18,
    rimColor: '#18e0d0',
    icon: 'act5_astrolabe_bastion',
    badgeLabel: 'ASTRA BARRIER',
    lootTierBonus: 1,
    scripBonus: 74,
    ailment: null,
    shieldRatio: 0.55,
    blinkCooldownMult: 1.0,
    distortionSlowBonusPct: 0,
    anomalyReflectRatio: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
  },
  temporal_fracture: {
    id: 'temporal_fracture',
    name: 'Temporal Fracture',
    category: 'void',
    description: 'Amplifies void pounce distortion zones with crushing dilation.',
    hpMult: ACT5_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT5_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT5_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.16,
    armorBonus: 4,
    rimColor: '#ff2e88',
    icon: 'act5_temporal_fracture',
    badgeLabel: 'TEMPORAL',
    lootTierBonus: 1,
    scripBonus: 76,
    ailment: null,
    shieldRatio: 0,
    blinkCooldownMult: 0.85,
    distortionSlowBonusPct: 0.15,
    anomalyReflectRatio: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
  },
  synaptic_overload: {
    id: 'synaptic_overload',
    name: 'Synaptic Overload',
    category: 'collapse',
    description: 'Supercharges cortical filaments with intense thermal-arc bleed.',
    hpMult: ACT5_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: 1.85,
    radiusMult: ACT5_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.1,
    armorBonus: 6,
    rimColor: '#ffb347',
    icon: 'act5_synaptic_overload',
    badgeLabel: 'OVERLOAD',
    lootTierBonus: 1,
    scripBonus: 78,
    ailment: {
      kind: 'thermal_burn',
      proximityRange: 3.8,
      proximityBuildupPerStep: 0.65,
      hitBuildup: 26,
    },
    shieldRatio: 0,
    blinkCooldownMult: 0.8,
    distortionSlowBonusPct: 0,
    anomalyReflectRatio: 0.25,
    deathExplosionRadius: 4.8,
    deathExplosionDamageMult: 1.85,
  },
  void_echo: {
    id: 'void_echo',
    name: 'Void Echo',
    category: 'void',
    description: 'Phases between collapse coordinates and leaks corrosive static.',
    hpMult: ACT5_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT5_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT5_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.2,
    armorBonus: 4,
    rimColor: '#d1123f',
    icon: 'act5_void_echo',
    badgeLabel: 'VOID ECHO',
    lootTierBonus: 1,
    scripBonus: 74,
    ailment: {
      kind: 'corrosive_acid',
      proximityRange: 3.2,
      proximityBuildupPerStep: 0.55,
      hitBuildup: 22,
    },
    shieldRatio: 0.15,
    blinkCooldownMult: 0.7,
    distortionSlowBonusPct: 0.1,
    anomalyReflectRatio: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
  },
  collapse_catalyst: {
    id: 'collapse_catalyst',
    name: 'Collapse Catalyst',
    category: 'paradox',
    description: 'Unstable singularity chassis that detonates on defeat.',
    hpMult: 3.8,
    damageMult: 1.8,
    radiusMult: 1.35,
    speedMult: 1.02,
    armorBonus: 12,
    rimColor: '#f8fafc',
    icon: 'act5_collapse_catalyst',
    badgeLabel: 'CATALYST',
    lootTierBonus: 1,
    scripBonus: 84,
    ailment: {
      kind: 'arc_shock',
      proximityRange: 3.6,
      proximityBuildupPerStep: 0.6,
      hitBuildup: 25,
    },
    shieldRatio: 0.35,
    blinkCooldownMult: 0.9,
    distortionSlowBonusPct: 0.1,
    anomalyReflectRatio: 0.35,
    deathExplosionRadius: 5.5,
    deathExplosionDamageMult: 2.0,
  },
};

export const ACT5_AFFIX_ALIASES: Readonly<Record<string, Act5AffixId>> = {
  paradox_tethered: 'paradox_tethered',
  'paradox-tethered': 'paradox_tethered',
  paradox: 'paradox_tethered',
  astrolabe_bastion: 'astrolabe_bastion',
  'astrolabe bastion': 'astrolabe_bastion',
  'astra barrier': 'astrolabe_bastion',
  'astra aegis': 'astrolabe_bastion',
  temporal_fracture: 'temporal_fracture',
  'temporal fracture': 'temporal_fracture',
  temporal: 'temporal_fracture',
  synaptic_overload: 'synaptic_overload',
  'synaptic overload': 'synaptic_overload',
  overload: 'synaptic_overload',
  void_echo: 'void_echo',
  'void echo': 'void_echo',
  collapse_catalyst: 'collapse_catalyst',
  'collapse catalyst': 'collapse_catalyst',
  catalyst: 'collapse_catalyst',
};

/** Resolves a Sector V affix id, display name, or alias case-insensitively. */
export function resolveAct5Affix(affixKey: string): Act5AffixDef | undefined {
  const id = ACT5_AFFIX_ALIASES[affixKey.trim().toLowerCase()];
  return id ? ACT5_AFFIX_DEFS[id] : undefined;
}

/** Deterministically assigns a Signal Collapse rare affix pack from a seed and zone tag. */
export function rollAct5EliteAffix(seed: number, zoneTag = 'synaptic_cortex'): Act5AffixDef {
  const rng = createRng(deriveSeed(seed, `act5_elite_affix:${zoneTag}`));
  const id = rng.pick(ACT5_AFFIX_IDS);
  return ACT5_AFFIX_DEFS[id];
}
