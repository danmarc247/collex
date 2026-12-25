/** Sector III rare affixes: stat bounds, definitions and name aliases. */

import { createRng, deriveSeed } from '../../core';
import { DEG } from '../../math/angles';
import type { AilmentKind } from '../roster';
import { ACT3_AFFIX_IDS, type Act3AffixId } from './constants';

export type Act3AffixCategory = 'optic' | 'refractive' | 'hybrid';

export interface Act3AffixAilmentProfile {
  readonly kind: AilmentKind;
  readonly proximityRange: number;
  readonly proximityBuildupPerStep: number;
  readonly hitBuildup: number;
}

export interface Act3AffixDef {
  readonly id: Act3AffixId;
  readonly name: string;
  readonly category: Act3AffixCategory;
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
  readonly ailment: Act3AffixAilmentProfile | null;
  readonly shieldRatio: number;
  readonly pulseCycleSteps: number;
  readonly pulseInvulnSteps: number;
  readonly reflectsStatusBuildup: boolean;
  readonly statusReflectRatio: number;
  readonly deflectArcRad: number;
  readonly scatterProjectiles: number;
  readonly stealthCycleSteps: number;
  readonly stealthActiveSteps: number;
  readonly deathExplosionRadius: number;
  readonly deathExplosionDamageMult: number;
  readonly deploysBarrier: boolean;
}

export const ACT3_ELITE_STAT_MULTIPLIERS = {
  hp: 3.1,
  damage: 1.55,
  radius: 1.24,
} as const;

export const ACT3_AFFIX_STAT_BOUNDS = {
  minHpMult: 2.2,
  maxHpMult: 4.5,
  minDamageMult: 1.2,
  maxDamageMult: 2.4,
  minRadiusMult: 1.05,
  maxRadiusMult: 1.65,
  minSpeedMult: 0.75,
  maxSpeedMult: 1.5,
  maxArmorBonus: 30,
  maxShieldRatio: 1.0,
  maxStatusReflectRatio: 1.5,
  maxDeathExplosionRadius: 8.5,
} as const;

export const ACT3_AFFIX_DEFS: Readonly<Record<Act3AffixId, Act3AffixDef>> = {
  prism_shielded: {
    id: 'prism_shielded',
    name: 'Prism-Shielded',
    category: 'optic',
    description: 'Emits periodic invulnerability pulses that reflect incoming status buildup.',
    hpMult: ACT3_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT3_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT3_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.0,
    armorBonus: 6,
    rimColor: '#18e0d0',
    icon: 'act3_prism_shielded',
    badgeLabel: 'PRISM-SHIELDED',
    lootTierBonus: 1,
    scripBonus: 48,
    ailment: null,
    shieldRatio: 0.4,
    pulseCycleSteps: 210,
    pulseInvulnSteps: 45,
    reflectsStatusBuildup: true,
    statusReflectRatio: 1.0,
    deflectArcRad: 0,
    scatterProjectiles: 0,
    stealthCycleSteps: 0,
    stealthActiveSteps: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    deploysBarrier: false,
  },
  refractive_mirror: {
    id: 'refractive_mirror',
    name: 'Refractive Mirror',
    category: 'refractive',
    description: 'Angles an angled front mirror plane that deflects frontal projectiles.',
    hpMult: ACT3_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT3_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT3_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 0.98,
    armorBonus: 10,
    rimColor: '#e2e8f0',
    icon: 'act3_refractive_mirror',
    badgeLabel: 'MIRRORED',
    lootTierBonus: 1,
    scripBonus: 46,
    ailment: null,
    shieldRatio: 0.25,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    deflectArcRad: 50 * DEG,
    scatterProjectiles: 0,
    stealthCycleSteps: 0,
    stealthActiveSteps: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    deploysBarrier: false,
  },
  chromatic_split: {
    id: 'chromatic_split',
    name: 'Chromatic Split',
    category: 'optic',
    description: 'Splits outgoing bolts into prismatic tri-arcs carrying high-voltage shock.',
    hpMult: ACT3_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT3_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT3_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.06,
    armorBonus: 2,
    rimColor: '#7a3cff',
    icon: 'act3_chromatic_split',
    badgeLabel: 'CHROMATIC',
    lootTierBonus: 1,
    scripBonus: 50,
    ailment: {
      kind: 'arc_shock',
      proximityRange: 3.4,
      proximityBuildupPerStep: 0.45,
      hitBuildup: 22,
    },
    shieldRatio: 0,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    deflectArcRad: 0,
    scatterProjectiles: 3,
    stealthCycleSteps: 0,
    stealthActiveSteps: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    deploysBarrier: false,
  },
  optic_mirage: {
    id: 'optic_mirage',
    name: 'Optic Mirage',
    category: 'optic',
    description: 'Cycles refractive cloak shimmer windows for sudden ambush strikes.',
    hpMult: ACT3_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT3_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT3_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.15,
    armorBonus: 0,
    rimColor: '#ff2e88',
    icon: 'act3_optic_mirage',
    badgeLabel: 'MIRAGE',
    lootTierBonus: 1,
    scripBonus: 48,
    ailment: null,
    shieldRatio: 0,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    deflectArcRad: 0,
    scatterProjectiles: 0,
    stealthCycleSteps: 240,
    stealthActiveSteps: 60,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    deploysBarrier: false,
  },
  ultraviolet_flare: {
    id: 'ultraviolet_flare',
    name: 'Ultraviolet Flare',
    category: 'hybrid',
    description: 'Radiates intense UV burn and detonates in a polarized flare on defeat.',
    hpMult: ACT3_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT3_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT3_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.04,
    armorBonus: 2,
    rimColor: '#ffb347',
    icon: 'act3_uv_flare',
    badgeLabel: 'UV FLARE',
    lootTierBonus: 1,
    scripBonus: 52,
    ailment: {
      kind: 'thermal_burn',
      proximityRange: 3.6,
      proximityBuildupPerStep: 0.6,
      hitBuildup: 24,
    },
    shieldRatio: 0,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    deflectArcRad: 0,
    scatterProjectiles: 0,
    stealthCycleSteps: 0,
    stealthActiveSteps: 0,
    deathExplosionRadius: 4.5,
    deathExplosionDamageMult: 1.7,
    deploysBarrier: false,
  },
  monolith_bastion: {
    id: 'monolith_bastion',
    name: 'Monolith Bastion',
    category: 'refractive',
    description: 'Reinforces chassis plating and deploys an emergency barrier below half health.',
    hpMult: ACT3_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT3_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT3_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 0.94,
    armorBonus: 14,
    rimColor: '#38bdf8',
    icon: 'act3_monolith_bastion',
    badgeLabel: 'BASTION',
    lootTierBonus: 1,
    scripBonus: 50,
    ailment: null,
    shieldRatio: 0.35,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    deflectArcRad: 0,
    scatterProjectiles: 0,
    stealthCycleSteps: 0,
    stealthActiveSteps: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    deploysBarrier: true,
  },
};

export const ACT3_AFFIX_ALIASES: Readonly<Record<string, Act3AffixId>> = {
  prism_shielded: 'prism_shielded',
  'prism-shielded': 'prism_shielded',
  'prism shielded': 'prism_shielded',
  refractive_mirror: 'refractive_mirror',
  'refractive mirror': 'refractive_mirror',
  mirrored: 'refractive_mirror',
  chromatic_split: 'chromatic_split',
  'chromatic split': 'chromatic_split',
  chromatic: 'chromatic_split',
  optic_mirage: 'optic_mirage',
  'optic mirage': 'optic_mirage',
  mirage: 'optic_mirage',
  ultraviolet_flare: 'ultraviolet_flare',
  'ultraviolet flare': 'ultraviolet_flare',
  'uv flare': 'ultraviolet_flare',
  monolith_bastion: 'monolith_bastion',
  'monolith bastion': 'monolith_bastion',
  bastion: 'monolith_bastion',
};

/** Resolves a Sector III affix id, display name, or alias case-insensitively. */
export function resolveAct3Affix(affixKey: string): Act3AffixDef | undefined {
  const id = ACT3_AFFIX_ALIASES[affixKey.trim().toLowerCase()];
  return id ? ACT3_AFFIX_DEFS[id] : undefined;
}

/** Deterministically assigns a Gallery/Optic rare affix pack from a seed and zone tag. */
export function rollAct3EliteAffix(seed: number, zoneTag = 'gallery'): Act3AffixDef {
  const rng = createRng(deriveSeed(seed, `act3_elite_affix:${zoneTag}`));
  const id = rng.pick(ACT3_AFFIX_IDS);
  return ACT3_AFFIX_DEFS[id];
}
