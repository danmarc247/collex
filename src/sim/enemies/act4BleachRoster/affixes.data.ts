/** Sector IV rare affixes: stat bounds, definitions and name aliases. */

import { createRng, deriveSeed } from '../../core';
import { DEG } from '../../math/angles';
import type { AilmentKind } from '../roster';
import { ACT4_AFFIX_IDS, type Act4AffixId } from './constants';

export type Act4AffixCategory = 'bleach' | 'overexposure' | 'hybrid';

export interface Act4AffixAilmentProfile {
  readonly kind: AilmentKind;
  readonly proximityRange: number;
  readonly proximityBuildupPerStep: number;
  readonly hitBuildup: number;
}

export interface Act4AffixDef {
  readonly id: Act4AffixId;
  readonly name: string;
  readonly category: Act4AffixCategory;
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
  readonly ailment: Act4AffixAilmentProfile | null;
  readonly shieldRatio: number;
  readonly damageReductionPct: number;
  readonly pulseCycleSteps: number;
  readonly pulseInvulnSteps: number;
  readonly reflectsStatusBuildup: boolean;
  readonly statusReflectRatio: number;
  readonly scatterProjectiles: number;
  readonly deflectArcRad: number;
  readonly deathExplosionDelaySteps: number;
  readonly deathExplosionRadius: number;
  readonly deathExplosionDamageMult: number;
  readonly silenceAuraRadius: number;
  readonly resourceDrainPerStep: number;
  readonly overexposureAuraRadius: number;
  readonly overexposurePerStep: number;
}

export const ACT4_ELITE_STAT_MULTIPLIERS = {
  hp: 3.4,
  damage: 1.65,
  radius: 1.26,
} as const;

export const ACT4_AFFIX_STAT_BOUNDS = {
  minHpMult: 2.5,
  maxHpMult: 5.0,
  minDamageMult: 1.25,
  maxDamageMult: 2.6,
  minRadiusMult: 1.05,
  maxRadiusMult: 1.7,
  minSpeedMult: 0.75,
  maxSpeedMult: 1.5,
  maxArmorBonus: 36,
  maxShieldRatio: 1.0,
  maxDamageReductionPct: 0.45,
  maxStatusReflectRatio: 1.5,
  maxDeathExplosionRadius: 9.0,
  maxDeathExplosionDelaySteps: 120,
} as const;

export const ACT4_AFFIX_DEFS: Readonly<Record<Act4AffixId, Act4AffixDef>> = {
  refracted: {
    id: 'refracted',
    name: 'Refracted',
    category: 'bleach',
    description: 'Fractures outgoing fire into tri-vector bleached beams and deflects frontal bolts.',
    hpMult: ACT4_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT4_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT4_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.08,
    armorBonus: 6,
    rimColor: '#e2e8f0',
    icon: 'act4_refracted',
    badgeLabel: 'REFRACTED',
    lootTierBonus: 1,
    scripBonus: 64,
    ailment: null,
    shieldRatio: 0.25,
    damageReductionPct: 0,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    scatterProjectiles: 3,
    deflectArcRad: 40 * DEG,
    deathExplosionDelaySteps: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    silenceAuraRadius: 0,
    resourceDrainPerStep: 0,
    overexposureAuraRadius: 0,
    overexposurePerStep: 0,
  },
  volatile: {
    id: 'volatile',
    name: 'Volatile Overexposure',
    category: 'overexposure',
    description: 'Detonates in a delayed high-exposure blast when reduced to zero HP.',
    hpMult: ACT4_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT4_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT4_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.04,
    armorBonus: 2,
    rimColor: '#fbbf24',
    icon: 'act4_volatile',
    badgeLabel: 'VOLATILE',
    lootTierBonus: 1,
    scripBonus: 68,
    ailment: {
      kind: 'thermal_burn',
      proximityRange: 3.5,
      proximityBuildupPerStep: 0.5,
      hitBuildup: 22,
    },
    shieldRatio: 0,
    damageReductionPct: 0,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    scatterProjectiles: 0,
    deflectArcRad: 0,
    deathExplosionDelaySteps: 45,
    deathExplosionRadius: 5.0,
    deathExplosionDamageMult: 1.85,
    silenceAuraRadius: 0,
    resourceDrainPerStep: 0,
    overexposureAuraRadius: 0,
    overexposurePerStep: 0,
  },
  reinforced: {
    id: 'reinforced',
    name: 'Reinforced Vellum',
    category: 'bleach',
    description: 'Layered bleached-ceramic plating boosts armor, shield capacity, and impact mitigation.',
    hpMult: ACT4_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT4_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT4_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 0.94,
    armorBonus: 18,
    rimColor: '#94a3b8',
    icon: 'act4_reinforced',
    badgeLabel: 'REINFORCED',
    lootTierBonus: 1,
    scripBonus: 66,
    ailment: null,
    shieldRatio: 0.45,
    damageReductionPct: 0.2,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    scatterProjectiles: 0,
    deflectArcRad: 0,
    deathExplosionDelaySteps: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    silenceAuraRadius: 0,
    resourceDrainPerStep: 0,
    overexposureAuraRadius: 0,
    overexposurePerStep: 0,
  },
  silencing: {
    id: 'silencing',
    name: 'Silencing Audit',
    category: 'hybrid',
    description: 'Projects a monochrome suppression field that drains player resources and shocks on hit.',
    hpMult: ACT4_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT4_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT4_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.0,
    armorBonus: 8,
    rimColor: '#334155',
    icon: 'act4_silencing',
    badgeLabel: 'SILENCING',
    lootTierBonus: 1,
    scripBonus: 70,
    ailment: {
      kind: 'arc_shock',
      proximityRange: 3.8,
      proximityBuildupPerStep: 0.55,
      hitBuildup: 24,
    },
    shieldRatio: 0.2,
    damageReductionPct: 0,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    scatterProjectiles: 0,
    deflectArcRad: 0,
    deathExplosionDelaySteps: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    silenceAuraRadius: 5.5,
    resourceDrainPerStep: 0.45,
    overexposureAuraRadius: 0,
    overexposurePerStep: 0,
  },
  overexposed: {
    id: 'overexposed',
    name: 'Overexposed Glare',
    category: 'overexposure',
    description: 'Emits blinding whiteout radiation that stacks overexposure and thermal burn.',
    hpMult: ACT4_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT4_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT4_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.06,
    armorBonus: 4,
    rimColor: '#f8fafc',
    icon: 'act4_overexposed',
    badgeLabel: 'OVEREXPOSED',
    lootTierBonus: 1,
    scripBonus: 72,
    ailment: {
      kind: 'thermal_burn',
      proximityRange: 4.5,
      proximityBuildupPerStep: 0.65,
      hitBuildup: 26,
    },
    shieldRatio: 0,
    damageReductionPct: 0,
    pulseCycleSteps: 0,
    pulseInvulnSteps: 0,
    reflectsStatusBuildup: false,
    statusReflectRatio: 0,
    scatterProjectiles: 0,
    deflectArcRad: 0,
    deathExplosionDelaySteps: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    silenceAuraRadius: 0,
    resourceDrainPerStep: 0,
    overexposureAuraRadius: 4.5,
    overexposurePerStep: 0.65,
  },
  bleached_stasis: {
    id: 'bleached_stasis',
    name: 'Bleached Stasis',
    category: 'bleach',
    description: 'Cycles bleached cryo-stasis invulnerability pulses that reflect incoming ailments.',
    hpMult: ACT4_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT4_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT4_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 0.98,
    armorBonus: 12,
    rimColor: '#bae6fd',
    icon: 'act4_bleached_stasis',
    badgeLabel: 'STASIS',
    lootTierBonus: 1,
    scripBonus: 72,
    ailment: null,
    shieldRatio: 0.35,
    damageReductionPct: 0.1,
    pulseCycleSteps: 210,
    pulseInvulnSteps: 45,
    reflectsStatusBuildup: true,
    statusReflectRatio: 1.0,
    scatterProjectiles: 0,
    deflectArcRad: 0,
    deathExplosionDelaySteps: 0,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    silenceAuraRadius: 0,
    resourceDrainPerStep: 0,
    overexposureAuraRadius: 0,
    overexposurePerStep: 0,
  },
};

export const ACT4_AFFIX_ALIASES: Readonly<Record<string, Act4AffixId>> = {
  refracted: 'refracted',
  volatile: 'volatile',
  'volatile overexposure': 'volatile',
  reinforced: 'reinforced',
  'reinforced vellum': 'reinforced',
  silencing: 'silencing',
  'silencing audit': 'silencing',
  overexposed: 'overexposed',
  'overexposed glare': 'overexposed',
  bleached_stasis: 'bleached_stasis',
  'bleached stasis': 'bleached_stasis',
  stasis: 'bleached_stasis',
};

/** Resolves a Sector IV affix id, display name, or alias case-insensitively. */
export function resolveAct4Affix(affixKey: string): Act4AffixDef | undefined {
  const id = ACT4_AFFIX_ALIASES[affixKey.trim().toLowerCase()];
  return id ? ACT4_AFFIX_DEFS[id] : undefined;
}

/** Deterministically assigns a Bleached Space rare affix pack from a seed and zone tag. */
export function rollAct4EliteAffix(seed: number, zoneTag = 'white_void'): Act4AffixDef {
  const rng = createRng(deriveSeed(seed, `act4_elite_affix:${zoneTag}`));
  const id = rng.pick(ACT4_AFFIX_IDS);
  return ACT4_AFFIX_DEFS[id];
}
