/** Sector II rare affixes: stat bounds, definitions and name aliases. */

import type { AilmentKind } from '../roster';
import type { Act2AffixId } from './constants';

export type Act2AffixCategory = 'ferrofluid' | 'thermal' | 'hybrid';

export interface Act2AffixAilmentProfile {
  readonly kind: AilmentKind;
  readonly proximityRange: number;
  readonly proximityBuildupPerStep: number;
  readonly hitBuildup: number;
}

export interface Act2AffixDef {
  readonly id: Act2AffixId;
  readonly name: string;
  readonly category: Act2AffixCategory;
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
  readonly ailment: Act2AffixAilmentProfile | null;
  readonly deathExplosionRadius: number;
  readonly deathExplosionDamageMult: number;
  readonly leechRatio: number;
  readonly shieldRatio: number;
  readonly shieldRegenDelaySteps: number;
  readonly shieldRegenPerStep: number;
  readonly phaseCycleSteps: number;
  readonly phaseActiveSteps: number;
  readonly phaseDamageReduction: number;
  readonly ferroArmorBonus: number;
  readonly magneticPullRadius: number;
  readonly magneticPullStrength: number;
  readonly thermalTrailRadius: number;
  readonly thermalTrailDurationSteps: number;
}

export const ACT2_ELITE_STAT_MULTIPLIERS = {
  hp: 2.8,
  damage: 1.45,
  radius: 1.22,
} as const;

export const ACT2_AFFIX_STAT_BOUNDS = {
  minHpMult: 2.0,
  maxHpMult: 4.0,
  minDamageMult: 1.1,
  maxDamageMult: 2.2,
  minRadiusMult: 1.05,
  maxRadiusMult: 1.6,
  minSpeedMult: 0.75,
  maxSpeedMult: 1.45,
  maxArmorBonus: 25,
  maxLeechRatio: 0.5,
  maxShieldRatio: 1.0,
  maxPhaseDamageReduction: 0.85,
  maxDeathExplosionRadius: 8.0,
} as const;

export const ACT2_AFFIX_DEFS: Readonly<Record<Act2AffixId, Act2AffixDef>> = {
  volatile: {
    id: 'volatile',
    name: 'Volatile Slag',
    category: 'thermal',
    description: 'Pressurized thermal core detonates in a molten slag blast on defeat.',
    hpMult: ACT2_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT2_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT2_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.04,
    armorBonus: 0,
    rimColor: '#ff5a1f',
    icon: 'act2_volatile_slag',
    badgeLabel: 'VOLATILE',
    lootTierBonus: 1,
    scripBonus: 32,
    ailment: {
      kind: 'thermal_burn',
      proximityRange: 3.2,
      proximityBuildupPerStep: 0.45,
      hitBuildup: 20,
    },
    deathExplosionRadius: 4.2,
    deathExplosionDamageMult: 1.65,
    leechRatio: 0,
    shieldRatio: 0,
    shieldRegenDelaySteps: 0,
    shieldRegenPerStep: 0,
    phaseCycleSteps: 0,
    phaseActiveSteps: 0,
    phaseDamageReduction: 0,
    ferroArmorBonus: 0,
    magneticPullRadius: 0,
    magneticPullStrength: 0,
    thermalTrailRadius: 0,
    thermalTrailDurationSteps: 0,
  },
  vampiric: {
    id: 'vampiric',
    name: 'Vampiric Ferrofluid',
    category: 'ferrofluid',
    description: 'Draws bio-hydraulic fluid from struck targets to restore its own hull.',
    hpMult: ACT2_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT2_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT2_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.06,
    armorBonus: 2,
    rimColor: '#d1123f',
    icon: 'act2_vampiric_ferro',
    badgeLabel: 'VAMPIRIC',
    lootTierBonus: 1,
    scripBonus: 34,
    ailment: null,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    leechRatio: 0.28,
    shieldRatio: 0,
    shieldRegenDelaySteps: 0,
    shieldRegenPerStep: 0,
    phaseCycleSteps: 0,
    phaseActiveSteps: 0,
    phaseDamageReduction: 0,
    ferroArmorBonus: 6,
    magneticPullRadius: 0,
    magneticPullStrength: 0,
    thermalTrailRadius: 0,
    thermalTrailDurationSteps: 0,
  },
  shielded: {
    id: 'shielded',
    name: 'Ferro-Shielded',
    category: 'ferrofluid',
    description: 'Suspended magnetic ferrofluid shell absorbs incoming damage before health.',
    hpMult: ACT2_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT2_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT2_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 0.96,
    armorBonus: 6,
    rimColor: '#18e0d0',
    icon: 'act2_ferro_shielded',
    badgeLabel: 'SHIELDED',
    lootTierBonus: 1,
    scripBonus: 36,
    ailment: null,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    leechRatio: 0,
    shieldRatio: 0.45,
    shieldRegenDelaySteps: 180,
    shieldRegenPerStep: 0.35,
    phaseCycleSteps: 0,
    phaseActiveSteps: 0,
    phaseDamageReduction: 0,
    ferroArmorBonus: 12,
    magneticPullRadius: 0,
    magneticPullStrength: 0,
    thermalTrailRadius: 0,
    thermalTrailDurationSteps: 0,
  },
  phased: {
    id: 'phased',
    name: 'Thermal Phased',
    category: 'hybrid',
    description: 'Sodium-heat distortion cycles deterministic phase windows that mitigate incoming hits.',
    hpMult: ACT2_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT2_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT2_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.12,
    armorBonus: 0,
    rimColor: '#7a3cff',
    icon: 'act2_thermal_phased',
    badgeLabel: 'PHASED',
    lootTierBonus: 1,
    scripBonus: 38,
    ailment: {
      kind: 'arc_shock',
      proximityRange: 3.0,
      proximityBuildupPerStep: 0.35,
      hitBuildup: 18,
    },
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    leechRatio: 0,
    shieldRatio: 0,
    shieldRegenDelaySteps: 0,
    shieldRegenPerStep: 0,
    phaseCycleSteps: 240,
    phaseActiveSteps: 60,
    phaseDamageReduction: 0.65,
    ferroArmorBonus: 0,
    magneticPullRadius: 0,
    magneticPullStrength: 0,
    thermalTrailRadius: 0,
    thermalTrailDurationSteps: 0,
  },
  ferrofluid_surge: {
    id: 'ferrofluid_surge',
    name: 'Ferrofluid Surge',
    category: 'ferrofluid',
    description: 'Emits a magnetic pull field while regenerating hardened ferrofluid plating.',
    hpMult: ACT2_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT2_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT2_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.02,
    armorBonus: 8,
    rimColor: '#38bdf8',
    icon: 'act2_ferrofluid_surge',
    badgeLabel: 'FERRO SURGE',
    lootTierBonus: 1,
    scripBonus: 36,
    ailment: null,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    leechRatio: 0,
    shieldRatio: 0,
    shieldRegenDelaySteps: 0,
    shieldRegenPerStep: 0,
    phaseCycleSteps: 0,
    phaseActiveSteps: 0,
    phaseDamageReduction: 0,
    ferroArmorBonus: 18,
    magneticPullRadius: 5.5,
    magneticPullStrength: 2.2,
    thermalTrailRadius: 0,
    thermalTrailDurationSteps: 0,
  },
  thermal_crucible: {
    id: 'thermal_crucible',
    name: 'Thermal Crucible',
    category: 'thermal',
    description: 'Leaves superheated crucible puddles and builds intense thermal burn in close quarters.',
    hpMult: ACT2_ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ACT2_ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ACT2_ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.0,
    armorBonus: 3,
    rimColor: '#ffb347',
    icon: 'act2_thermal_crucible',
    badgeLabel: 'CRUCIBLE',
    lootTierBonus: 1,
    scripBonus: 36,
    ailment: {
      kind: 'thermal_burn',
      proximityRange: 3.6,
      proximityBuildupPerStep: 0.65,
      hitBuildup: 24,
    },
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
    leechRatio: 0,
    shieldRatio: 0,
    shieldRegenDelaySteps: 0,
    shieldRegenPerStep: 0,
    phaseCycleSteps: 0,
    phaseActiveSteps: 0,
    phaseDamageReduction: 0,
    ferroArmorBonus: 0,
    magneticPullRadius: 0,
    magneticPullStrength: 0,
    thermalTrailRadius: 1.8,
    thermalTrailDurationSteps: 150,
  },
};

export const ACT2_AFFIX_ALIASES: Readonly<Record<string, Act2AffixId>> = {
  volatile: 'volatile',
  'volatile slag': 'volatile',
  volatile_slag: 'volatile',
  vampiric: 'vampiric',
  'vampiric ferrofluid': 'vampiric',
  vampiric_ferrofluid: 'vampiric',
  shielded: 'shielded',
  'ferro-shielded': 'shielded',
  ferro_shielded: 'shielded',
  'ferro shielded': 'shielded',
  phased: 'phased',
  'thermal phased': 'phased',
  thermal_phased: 'phased',
  ferrofluid_surge: 'ferrofluid_surge',
  'ferrofluid surge': 'ferrofluid_surge',
  'ferro surge': 'ferrofluid_surge',
  thermal_crucible: 'thermal_crucible',
  'thermal crucible': 'thermal_crucible',
};
