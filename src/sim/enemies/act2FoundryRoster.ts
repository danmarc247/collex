/**
 * Pure simulation Act II (Foundry & Ferrofluid) Enemy Roster, Rare Affix Packs,
 * Zone/Capstone Boss 3-Phase Choreography Specs, and Tier 3-4 Reward Drop Metadata.
 *
 * Zero Three.js, zero DOM, zero wall-clock time or unseeded randomness.
 */

import type { Tier } from '../items/types';
import { createRng, deriveSeed } from '../rng';
import type { AilmentKind, EnemyCombatRole, EnemyTacticalRole } from './roster';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const ACT2_STEP_SECONDS = 1 / 60;

export const ACT2_ENEMY_KINDS = [
  'foundry_smelter',
  'ferrofluid_hound',
  'sodium_arc_drone',
  'slag_brute',
] as const;
export type Act2EnemyKind = (typeof ACT2_ENEMY_KINDS)[number];

export type Act2EnemyMechanicProfile =
  | {
      readonly kind: 'thermal_crucible';
      readonly heatCapacity: number;
      readonly heatPerStepInRange: number;
      readonly heatDecayPerStep: number;
      readonly heatDischargeThreshold: number;
      readonly projectileCount: number;
      readonly projectileSpreadRad: number;
      readonly hitBurnBuildup: number;
    }
  | {
      readonly kind: 'ferrofluid_lunge';
      readonly lungeRange: number;
      readonly lungeSpeedMult: number;
      readonly lungeSteps: number;
      readonly ferroArmorMax: number;
      readonly ferroArmorRegenPerStep: number;
      readonly ferroArmorRegenDelaySteps: number;
    }
  | {
      readonly kind: 'sodium_arc';
      readonly arcChainRadius: number;
      readonly arcChainMaxTargets: number;
      readonly shockBuildupPerHit: number;
      readonly hoverAltitudeMeters: number;
    }
  | {
      readonly kind: 'slag_slam';
      readonly slamRadius: number;
      readonly slamDamageMult: number;
      readonly hazardDurationSteps: number;
      readonly hazardSlowPct: number;
    };

export interface Act2EnemyArchetypeDef {
  readonly id: Act2EnemyKind;
  readonly name: string;
  readonly role: EnemyCombatRole;
  readonly tacticalRole: EnemyTacticalRole;
  readonly hp: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly attackRange: number;
  /** Fixed simulation steps (1/60s) between completed attacks. */
  readonly attackCooldown: number;
  /** Fixed simulation steps (1/60s) of windup telegraph before attack executes. */
  readonly telegraphSteps: number;
  readonly aggroRadius: number;
  readonly knockback: number;
  readonly flying: boolean;
  /** Preferred minimum engagement distance for ranged units (0 for melee). */
  readonly keepMin: number;
  /** Preferred maximum engagement distance for ranged units (0 for melee). */
  readonly keepMax: number;
  readonly projectileSpeed: number;
  readonly projectileRadius: number;
  readonly silhouette: string;
  readonly baseColor: string;
  readonly rewardProfileId: Act2RewardProfileId;
  readonly mechanic: Act2EnemyMechanicProfile;
}

/** Upper and lower sanity bounds for Act II Foundry & Ferrofluid enemy stats. */
export const ACT2_ENEMY_STAT_BOUNDS = {
  minHp: 20,
  maxHp: 1200,
  minSpeed: 1.0,
  maxSpeed: 14,
  minDamage: 4,
  maxDamage: 180,
  minArmor: 0,
  maxArmor: 50,
  minRange: 1.0,
  maxRange: 25,
  minTelegraphSteps: 12,
  minRangedTelegraphSteps: 30,
  maxTelegraphSteps: 120,
  minAggroRadius: 6,
  maxAggroRadius: 30,
  minCooldown: 15,
  maxCooldown: 240,
  minRadius: 0.25,
  maxRadius: 1.8,
} as const;

export const ACT2_ENEMY_ROSTER: Readonly<Record<Act2EnemyKind, Act2EnemyArchetypeDef>> = {
  foundry_smelter: {
    id: 'foundry_smelter',
    name: 'Foundry Smelter',
    role: 'ranged',
    tacticalRole: 'artillery',
    hp: 95,
    damage: 18,
    armor: 4,
    speed: 2.4,
    radius: 0.55,
    attackRange: 13.5,
    attackCooldown: 85,
    telegraphSteps: 36,
    aggroRadius: 14,
    knockback: 0.6,
    flying: false,
    keepMin: 6.5,
    keepMax: 11.5,
    projectileSpeed: 13.5,
    projectileRadius: 0.34,
    silhouette: 'crucible_furnace_rig',
    baseColor: '#d97706',
    rewardProfileId: 'act2_common',
    mechanic: {
      kind: 'thermal_crucible',
      heatCapacity: 100,
      heatPerStepInRange: 1.25,
      heatDecayPerStep: 0.5,
      heatDischargeThreshold: 80,
      projectileCount: 3,
      projectileSpreadRad: 26 * DEG,
      hitBurnBuildup: 22,
    },
  },
  ferrofluid_hound: {
    id: 'ferrofluid_hound',
    name: 'Ferrofluid Hound',
    role: 'melee',
    tacticalRole: 'flanker',
    hp: 62,
    damage: 16,
    armor: 2,
    speed: 6.2,
    radius: 0.42,
    attackRange: 4.8,
    attackCooldown: 46,
    telegraphSteps: 18,
    aggroRadius: 13,
    knockback: 0.9,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'quadruped_ferro_stalker',
    baseColor: '#1e293b',
    rewardProfileId: 'act2_common',
    mechanic: {
      kind: 'ferrofluid_lunge',
      lungeRange: 4.8,
      lungeSpeedMult: 2.35,
      lungeSteps: 14,
      ferroArmorMax: 24,
      ferroArmorRegenPerStep: 0.25,
      ferroArmorRegenDelaySteps: 90,
    },
  },
  sodium_arc_drone: {
    id: 'sodium_arc_drone',
    name: 'Sodium-Arc Drone',
    role: 'ranged',
    tacticalRole: 'skirmisher',
    hp: 48,
    damage: 14,
    armor: 1,
    speed: 4.9,
    radius: 0.38,
    attackRange: 11.5,
    attackCooldown: 68,
    telegraphSteps: 30,
    aggroRadius: 14,
    knockback: 0.35,
    flying: true,
    keepMin: 5.5,
    keepMax: 9.0,
    projectileSpeed: 16.5,
    projectileRadius: 0.26,
    silhouette: 'sodium_arc_gyro',
    baseColor: '#ffb347',
    rewardProfileId: 'act2_common',
    mechanic: {
      kind: 'sodium_arc',
      arcChainRadius: 3.4,
      arcChainMaxTargets: 2,
      shockBuildupPerHit: 20,
      hoverAltitudeMeters: 1.5,
    },
  },
  slag_brute: {
    id: 'slag_brute',
    name: 'Slag Brute',
    role: 'melee',
    tacticalRole: 'bruiser',
    hp: 240,
    damage: 38,
    armor: 10,
    speed: 2.1,
    radius: 0.78,
    attackRange: 3.0,
    attackCooldown: 74,
    telegraphSteps: 38,
    aggroRadius: 12,
    knockback: 3.6,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'heavy_slag_juggernaut',
    baseColor: '#475569',
    rewardProfileId: 'act2_common',
    mechanic: {
      kind: 'slag_slam',
      slamRadius: 3.4,
      slamDamageMult: 1.35,
      hazardDurationSteps: 180,
      hazardSlowPct: 30,
    },
  },
};

const ACT2_ENEMY_ALIASES: Readonly<Record<string, Act2EnemyKind>> = {
  foundry_smelter: 'foundry_smelter',
  'foundry smelter': 'foundry_smelter',
  smelter: 'foundry_smelter',
  ferrofluid_hound: 'ferrofluid_hound',
  'ferrofluid hound': 'ferrofluid_hound',
  hound: 'ferrofluid_hound',
  sodium_arc_drone: 'sodium_arc_drone',
  'sodium-arc drone': 'sodium_arc_drone',
  'sodium arc drone': 'sodium_arc_drone',
  slag_brute: 'slag_brute',
  'slag brute': 'slag_brute',
  brute: 'slag_brute',
};

/** Resolves an Act II enemy kind by id or alias case-insensitively. */
export function resolveAct2EnemyKind(key: string): Act2EnemyKind | undefined {
  return ACT2_ENEMY_ALIASES[key.trim().toLowerCase()];
}

export const ACT2_AFFIX_IDS = [
  'volatile',
  'vampiric',
  'shielded',
  'phased',
  'ferrofluid_surge',
  'thermal_crucible',
] as const;
export type Act2AffixId = (typeof ACT2_AFFIX_IDS)[number];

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

const ACT2_AFFIX_ALIASES: Readonly<Record<string, Act2AffixId>> = {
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

/** Resolves an Act II affix id, display name, or alias case-insensitively. */
export function resolveAct2Affix(affixKey: string): Act2AffixDef | undefined {
  const id = ACT2_AFFIX_ALIASES[affixKey.trim().toLowerCase()];
  return id ? ACT2_AFFIX_DEFS[id] : undefined;
}

export interface ComputedAct2EnemyStats {
  readonly hp: number;
  readonly shield: number;
  readonly damage: number;
  readonly armor: number;
  readonly ferroArmor: number;
  readonly speed: number;
  readonly radius: number;
  readonly elite: boolean;
  readonly affix: Act2AffixDef | null;
}

/** Computes effective Act II stats for an enemy archetype with optional elite/affix modifiers. */
export function computeAct2EnemyStats(
  kind: Act2EnemyKind,
  options: { elite?: boolean; affix?: string | null; level?: number } = {},
): ComputedAct2EnemyStats {
  const base = ACT2_ENEMY_ROSTER[kind];
  const level = Math.max(1, options.level ?? 1);
  const levelScale = 1 + 0.14 * (level - 1);
  const resolvedAffix = options.affix ? (resolveAct2Affix(options.affix) ?? null) : null;
  const elite = Boolean(options.elite || resolvedAffix !== null);

  const hpMult = resolvedAffix ? resolvedAffix.hpMult : elite ? ACT2_ELITE_STAT_MULTIPLIERS.hp : 1;
  const damageMult = resolvedAffix
    ? resolvedAffix.damageMult
    : elite
      ? ACT2_ELITE_STAT_MULTIPLIERS.damage
      : 1;
  const radiusMult = resolvedAffix
    ? resolvedAffix.radiusMult
    : elite
      ? ACT2_ELITE_STAT_MULTIPLIERS.radius
      : 1;
  const speedMult = resolvedAffix ? resolvedAffix.speedMult : 1;
  const armorBonus = resolvedAffix ? resolvedAffix.armorBonus : 0;

  const hp = Math.round(base.hp * levelScale * hpMult);
  const shield =
    resolvedAffix && resolvedAffix.shieldRatio > 0 ? Math.round(hp * resolvedAffix.shieldRatio) : 0;
  const baseFerroArmor = base.mechanic.kind === 'ferrofluid_lunge' ? base.mechanic.ferroArmorMax : 0;

  return {
    hp,
    shield,
    damage: Math.round(base.damage * levelScale * damageMult),
    armor: base.armor + armorBonus,
    ferroArmor: baseFerroArmor + (resolvedAffix ? resolvedAffix.ferroArmorBonus : 0),
    speed: Number((base.speed * speedMult).toFixed(3)),
    radius: Number((base.radius * radiusMult).toFixed(3)),
    elite,
    affix: resolvedAffix,
  };
}

/** Deterministic check whether a `phased` affix window is active at the given simulation step. */
export function isAct2PhaseWindowActive(affix: Act2AffixDef | null, stepIndex: number): boolean {
  if (!affix || affix.phaseCycleSteps <= 0 || affix.phaseActiveSteps <= 0) return false;
  const normalizedStep = Math.max(0, Math.floor(stepIndex));
  return normalizedStep % affix.phaseCycleSteps < affix.phaseActiveSteps;
}

export interface Act2DamageResolutionInput {
  readonly hp: number;
  readonly shield: number;
  readonly rawDamage: number;
  readonly armor: number;
  readonly phasedActive?: boolean;
  readonly phaseDamageReduction?: number;
}

export interface Act2DamageResolutionResult {
  readonly nextHp: number;
  readonly nextShield: number;
  readonly shieldAbsorbed: number;
  readonly hpDamage: number;
  readonly mitigatedDamage: number;
}

/**
 * Resolves deterministic incoming damage against armor, active phase mitigation,
 * and ferro-shield absorption before health depletion.
 */
export function applyAct2ShieldAbsorption(input: Act2DamageResolutionInput): Act2DamageResolutionResult {
  const positiveDamage = Math.max(0, input.rawDamage);
  const armorMitigated = Math.max(1, positiveDamage - Math.max(0, input.armor));
  const phaseMult = input.phasedActive
    ? Math.max(0.15, 1 - Math.max(0, Math.min(0.85, input.phaseDamageReduction ?? 0)))
    : 1;
  const mitigatedDamage = positiveDamage <= 0 ? 0 : Math.max(1, Math.round(armorMitigated * phaseMult));

  const currentShield = Math.max(0, input.shield);
  const shieldAbsorbed = Math.min(currentShield, mitigatedDamage);
  const nextShield = currentShield - shieldAbsorbed;
  const hpDamage = mitigatedDamage - shieldAbsorbed;
  const nextHp = Math.max(0, input.hp - hpDamage);

  return {
    nextHp,
    nextShield,
    shieldAbsorbed,
    hpDamage,
    mitigatedDamage,
  };
}

// ============================================================================
// Act II Zone Mini-Bosses & Capstone Boss 3-Phase Choreography Specs
// ============================================================================

export type Act2BossPhase = 1 | 2 | 3;

export const ACT2_BOSS_PHASE_THRESHOLDS = {
  /** Strictly above 0.66 => Phase 1; <= 0.66 => Phase 2. */
  phase2MaxRatio: 0.66,
  /** At or below 0.33 => Phase 3. */
  phase3MaxRatio: 0.33,
} as const;

export const ACT2_ZONE_BOSS_IDS = ['monolith_arbiter', 'copper_oxide_king', 'amber_hydra'] as const;
export type Act2ZoneBossId = (typeof ACT2_ZONE_BOSS_IDS)[number];

export const ACT2_CAPSTONE_BOSS_ID = 'cobalt_leviathan' as const;
export type Act2CapstoneBossId = typeof ACT2_CAPSTONE_BOSS_ID;

export type Act2ZoneBossCanonicalAlias = 'copper_oxide_prime' | 'amber_manifold';
export type Act2AnyBossId = Act2ZoneBossId | Act2ZoneBossCanonicalAlias | Act2CapstoneBossId;

const ACT2_BOSS_ID_ALIASES: Readonly<Record<string, Act2ZoneBossId | Act2CapstoneBossId>> = {
  monolith_arbiter: 'monolith_arbiter',
  'monolith arbiter': 'monolith_arbiter',
  sodium_lightbox: 'monolith_arbiter',
  copper_oxide_king: 'copper_oxide_king',
  copper_oxide_prime: 'copper_oxide_king',
  'copper-oxide prime': 'copper_oxide_king',
  'copper oxide prime': 'copper_oxide_king',
  ferrofluid_forge: 'copper_oxide_king',
  amber_hydra: 'amber_hydra',
  amber_manifold: 'amber_hydra',
  'amber manifold': 'amber_hydra',
  amber_dew: 'amber_hydra',
  cobalt_leviathan: 'cobalt_leviathan',
  'cobalt leviathan': 'cobalt_leviathan',
};

/** Resolves any Act II zone or capstone boss ID, canonical alias, or zone ID to its Act II spec ID. */
export function resolveAct2BossId(key: string): Act2ZoneBossId | Act2CapstoneBossId | undefined {
  return ACT2_BOSS_ID_ALIASES[key.trim().toLowerCase()];
}

export type Act2BossPatternId =
  | 'slag_cleave'
  | 'ferrofluid_spike_ring'
  | 'sodium_beam_sweep'
  | 'magnetic_vortex_pull'
  | 'crucible_eruption'
  | 'cobalt_orbital_barrage';

export type Act2BossTelegraphShape = 'arc' | 'ring' | 'beam' | 'vortex' | 'fissure' | 'barrage';

export interface Act2BossAttackSpec {
  readonly id: Act2BossPatternId;
  readonly callout: string;
  readonly shape: Act2BossTelegraphShape;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly rangeMeters: number;
  readonly innerRadiusMeters: number;
  readonly arcRad: number;
  readonly widthMeters: number;
  readonly subCount: number;
  readonly damageMult: number;
  readonly knockbackMeters: number;
  readonly ailment: AilmentKind | null;
}

export type Act2CapstoneArenaHazard = 'none' | 'ferro_surge_channels' | 'crucible_meltdown';

export interface Act2BossPhaseSpec {
  readonly phase: Act2BossPhase;
  readonly title: string;
  readonly hpRatioUpper: number;
  readonly hpRatioLower: number;
  readonly invulnerabilityStepsOnEntry: number;
  readonly damageMultiplier: number;
  readonly speedMultiplier: number;
  readonly cadenceMultiplier: number;
  readonly addSpawnCount: number;
  readonly addKind: Act2EnemyKind | null;
  readonly arenaHazard: Act2CapstoneArenaHazard;
  readonly attackSequence: readonly Act2BossPatternId[];
}

export interface Act2ZoneBossSpec {
  readonly id: Act2ZoneBossId;
  readonly name: string;
  readonly tilesetId: 'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew';
  readonly maxHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly phase2ThresholdRatio: number;
  readonly phase2InvulnerabilitySteps: number;
  readonly patterns: readonly Act2BossPatternId[];
  readonly rewardProfileId: 'act2_zone_boss';
}

export interface Act2CapstoneBossSpec {
  readonly id: Act2CapstoneBossId;
  readonly name: string;
  readonly title: string;
  readonly tilesetId: 'hub_foundry' | 'ferrofluid_forge';
  readonly maxHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly introSteps: number;
  readonly staggerThreshold: number;
  readonly staggerDurationSteps: number;
  readonly vulnerabilityMult: number;
  readonly rewardProfileId: 'act2_capstone_boss';
  readonly phases: Readonly<Record<Act2BossPhase, Act2BossPhaseSpec>>;
}

export const ACT2_BOSS_STAT_BOUNDS = {
  minZoneBossHp: 450,
  maxZoneBossHp: 2000,
  minCapstoneHp: 1500,
  maxCapstoneHp: 6000,
  minDamage: 18,
  maxDamage: 120,
  minArmor: 4,
  maxArmor: 35,
  minSpeed: 1.5,
  maxSpeed: 8.0,
  minRadius: 0.9,
  maxRadius: 3.0,
  minWindupSteps: 18,
  maxWindupSteps: 90,
  minActiveSteps: 4,
  maxActiveSteps: 45,
  minRecoverySteps: 14,
  maxRecoverySteps: 60,
  minCooldownSteps: 30,
  maxCooldownSteps: 180,
  maxInvulnerabilitySteps: 180,
} as const;

export const ACT2_CAPSTONE_ATTACK_SPECS: Readonly<Record<Act2BossPatternId, Act2BossAttackSpec>> = {
  slag_cleave: {
    id: 'slag_cleave',
    callout: 'MOLTEN SLAG CLEAVE',
    shape: 'arc',
    windupSteps: 36,
    activeSteps: 8,
    recoverySteps: 26,
    cooldownSteps: 60,
    rangeMeters: 5.6,
    innerRadiusMeters: 0,
    arcRad: 195 * DEG,
    widthMeters: 0.9,
    subCount: 2,
    damageMult: 1.05,
    knockbackMeters: 3.0,
    ailment: 'thermal_burn',
  },
  ferrofluid_spike_ring: {
    id: 'ferrofluid_spike_ring',
    callout: 'FERROFLUID SPIKE RING',
    shape: 'ring',
    windupSteps: 42,
    activeSteps: 10,
    recoverySteps: 28,
    cooldownSteps: 72,
    rangeMeters: 7.2,
    innerRadiusMeters: 1.8,
    arcRad: TAU,
    widthMeters: 0.95,
    subCount: 3,
    damageMult: 1.15,
    knockbackMeters: 3.2,
    ailment: null,
  },
  sodium_beam_sweep: {
    id: 'sodium_beam_sweep',
    callout: 'HIGH-PRESSURE SODIUM ARC BEAM',
    shape: 'beam',
    windupSteps: 34,
    activeSteps: 14,
    recoverySteps: 24,
    cooldownSteps: 68,
    rangeMeters: 16.5,
    innerRadiusMeters: 0,
    arcRad: 16 * DEG,
    widthMeters: 1.05,
    subCount: 1,
    damageMult: 1.25,
    knockbackMeters: 2.4,
    ailment: 'arc_shock',
  },
  magnetic_vortex_pull: {
    id: 'magnetic_vortex_pull',
    callout: 'FERRO-COIL MAGNETIC VORTEX',
    shape: 'vortex',
    windupSteps: 46,
    activeSteps: 24,
    recoverySteps: 30,
    cooldownSteps: 96,
    rangeMeters: 9.0,
    innerRadiusMeters: 1.2,
    arcRad: TAU,
    widthMeters: 1.4,
    subCount: 2,
    damageMult: 1.1,
    knockbackMeters: 0.5,
    ailment: null,
  },
  crucible_eruption: {
    id: 'crucible_eruption',
    callout: 'CRUCIBLE SLAG FISSURE',
    shape: 'fissure',
    windupSteps: 40,
    activeSteps: 16,
    recoverySteps: 28,
    cooldownSteps: 78,
    rangeMeters: 13.0,
    innerRadiusMeters: 0.8,
    arcRad: 120 * DEG,
    widthMeters: 1.1,
    subCount: 4,
    damageMult: 1.35,
    knockbackMeters: 2.8,
    ailment: 'thermal_burn',
  },
  cobalt_orbital_barrage: {
    id: 'cobalt_orbital_barrage',
    callout: 'COBALT GANTRY OVERLOAD BARRAGE',
    shape: 'barrage',
    windupSteps: 48,
    activeSteps: 20,
    recoverySteps: 32,
    cooldownSteps: 90,
    rangeMeters: 14.5,
    innerRadiusMeters: 1.5,
    arcRad: TAU,
    widthMeters: 1.6,
    subCount: 5,
    damageMult: 1.45,
    knockbackMeters: 3.4,
    ailment: 'arc_shock',
  },
};

export const ACT2_ZONE_BOSS_SPECS: Readonly<Record<Act2ZoneBossId, Act2ZoneBossSpec>> = {
  monolith_arbiter: {
    id: 'monolith_arbiter',
    name: 'Monolith Arbiter',
    tilesetId: 'sodium_lightbox',
    maxHp: 920,
    baseDamage: 28,
    armor: 8,
    speed: 2.9,
    radius: 1.35,
    aggroRadius: 18,
    phase2ThresholdRatio: 0.5,
    phase2InvulnerabilitySteps: 45,
    patterns: ['sodium_beam_sweep', 'ferrofluid_spike_ring', 'slag_cleave'],
    rewardProfileId: 'act2_zone_boss',
  },
  copper_oxide_king: {
    id: 'copper_oxide_king',
    name: 'Copper-Oxide Prime',
    tilesetId: 'ferrofluid_forge',
    maxHp: 1120,
    baseDamage: 32,
    armor: 11,
    speed: 2.7,
    radius: 1.48,
    aggroRadius: 18,
    phase2ThresholdRatio: 0.5,
    phase2InvulnerabilitySteps: 60,
    patterns: ['slag_cleave', 'magnetic_vortex_pull', 'ferrofluid_spike_ring'],
    rewardProfileId: 'act2_zone_boss',
  },
  amber_hydra: {
    id: 'amber_hydra',
    name: 'Amber Manifold',
    tilesetId: 'amber_dew',
    maxHp: 1040,
    baseDamage: 30,
    armor: 9,
    speed: 3.2,
    radius: 1.4,
    aggroRadius: 19,
    phase2ThresholdRatio: 0.5,
    phase2InvulnerabilitySteps: 50,
    patterns: ['crucible_eruption', 'sodium_beam_sweep', 'ferrofluid_spike_ring'],
    rewardProfileId: 'act2_zone_boss',
  },
};

export const ACT2_CAPSTONE_BOSS_SPEC: Act2CapstoneBossSpec = {
  id: ACT2_CAPSTONE_BOSS_ID,
  name: 'Cobalt Leviathan',
  title: 'COBALT LEVIATHAN // FOUNDRY CAPSTONE',
  tilesetId: 'ferrofluid_forge',
  maxHp: 2400,
  baseDamage: 38,
  armor: 12,
  speed: 3.1,
  radius: 1.85,
  aggroRadius: 20,
  introSteps: 90,
  staggerThreshold: 180,
  staggerDurationSteps: 90,
  vulnerabilityMult: 1.45,
  rewardProfileId: 'act2_capstone_boss',
  phases: {
    1: {
      phase: 1,
      title: 'Phase I: Crucible Containment',
      hpRatioUpper: 1.0,
      hpRatioLower: ACT2_BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
      invulnerabilityStepsOnEntry: 0,
      damageMultiplier: 1.0,
      speedMultiplier: 1.0,
      cadenceMultiplier: 1.0,
      addSpawnCount: 0,
      addKind: null,
      arenaHazard: 'none',
      attackSequence: ['slag_cleave', 'ferrofluid_spike_ring', 'sodium_beam_sweep'],
    },
    2: {
      phase: 2,
      title: 'Phase II: Ferrofluid Surge',
      hpRatioUpper: ACT2_BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
      hpRatioLower: ACT2_BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
      invulnerabilityStepsOnEntry: 75,
      damageMultiplier: 1.22,
      speedMultiplier: 1.14,
      cadenceMultiplier: 0.85,
      addSpawnCount: 2,
      addKind: 'foundry_smelter',
      arenaHazard: 'ferro_surge_channels',
      attackSequence: [
        'magnetic_vortex_pull',
        'ferrofluid_spike_ring',
        'crucible_eruption',
        'sodium_beam_sweep',
      ],
    },
    3: {
      phase: 3,
      title: 'Phase III: Cobalt Meltdown',
      hpRatioUpper: ACT2_BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
      hpRatioLower: 0,
      invulnerabilityStepsOnEntry: 90,
      damageMultiplier: 1.48,
      speedMultiplier: 1.3,
      cadenceMultiplier: 0.7,
      addSpawnCount: 3,
      addKind: 'ferrofluid_hound',
      arenaHazard: 'crucible_meltdown',
      attackSequence: [
        'crucible_eruption',
        'cobalt_orbital_barrage',
        'ferrofluid_spike_ring',
        'magnetic_vortex_pull',
      ],
    },
  },
};

/** Resolves the Act II Capstone Boss phase (1, 2, or 3) from current and maximum HP. */
export function resolveAct2BossPhase(hp: number, maxHp: number): Act2BossPhase {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > ACT2_BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 1;
  if (ratio > ACT2_BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 2;
  return 3;
}

export interface Act2BossPhaseTransition {
  readonly previousPhase: Act2BossPhase;
  readonly nextPhase: Act2BossPhase;
  readonly transitioned: boolean;
  readonly invulnerabilitySteps: number;
  readonly addSpawnCount: number;
  readonly addKind: Act2EnemyKind | null;
  readonly arenaHazard: Act2CapstoneArenaHazard;
}

/** Computes deterministic phase transition metadata when damage changes Capstone Boss HP. */
export function evaluateAct2BossPhaseTransition(
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act2BossPhaseTransition {
  const previousPhase = resolveAct2BossPhase(prevHp, maxHp);
  const nextPhase = resolveAct2BossPhase(nextHp, maxHp);
  const transitioned = nextPhase > previousPhase;
  const targetSpec = ACT2_CAPSTONE_BOSS_SPEC.phases[nextPhase];

  return {
    previousPhase,
    nextPhase,
    transitioned,
    invulnerabilitySteps: transitioned ? targetSpec.invulnerabilityStepsOnEntry : 0,
    addSpawnCount: transitioned ? targetSpec.addSpawnCount : 0,
    addKind: transitioned ? targetSpec.addKind : null,
    arenaHazard: targetSpec.arenaHazard,
  };
}

export interface ScaledAct2BossAttackPlan {
  readonly phase: Act2BossPhase;
  readonly patternId: Act2BossPatternId;
  readonly spec: Act2BossAttackSpec;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly damage: number;
}

/** Resolves the deterministic attack pattern and phase-scaled timings for a sequence index. */
export function resolveAct2CapstoneAttack(
  phase: Act2BossPhase,
  sequenceIndex: number,
): ScaledAct2BossAttackPlan {
  const phaseSpec = ACT2_CAPSTONE_BOSS_SPEC.phases[phase];
  const idx = Math.abs(Math.floor(sequenceIndex)) % phaseSpec.attackSequence.length;
  const patternId = phaseSpec.attackSequence[idx] ?? 'slag_cleave';
  const spec = ACT2_CAPSTONE_ATTACK_SPECS[patternId];

  const cadence = phaseSpec.cadenceMultiplier;
  return {
    phase,
    patternId,
    spec,
    windupSteps: Math.max(ACT2_BOSS_STAT_BOUNDS.minWindupSteps, Math.round(spec.windupSteps * cadence)),
    activeSteps: spec.activeSteps,
    recoverySteps: Math.max(ACT2_BOSS_STAT_BOUNDS.minRecoverySteps, Math.round(spec.recoverySteps * cadence)),
    cooldownSteps: Math.max(ACT2_BOSS_STAT_BOUNDS.minCooldownSteps, Math.round(spec.cooldownSteps * cadence)),
    damage: Math.round(ACT2_CAPSTONE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
  };
}

// ============================================================================
// Tier 3-4 Reward Drop Metadata (Foundry & Ferrofluid)
// ============================================================================

export type Act2RewardProfileId = 'act2_common' | 'act2_elite' | 'act2_zone_boss' | 'act2_capstone_boss';

export interface Act2Tier4RelicMeta {
  readonly id: string;
  readonly name: string;
  readonly slot: 'weapon' | 'chest' | 'head' | 'lanyard';
  readonly tier: 4;
  readonly sourceBossId: Act2ZoneBossId | Act2CapstoneBossId;
  readonly summary: string;
}

export const ACT2_TIER4_RELIC_CATALOG: readonly Act2Tier4RelicMeta[] = [
  {
    id: 'sodium_arbiter_visor',
    name: 'Arbiter Sodium Visor',
    slot: 'head',
    tier: 4,
    sourceBossId: 'monolith_arbiter',
    summary: 'Reveals sodium-arc sweep lanes early and boosts arc shock build-up.',
  },
  {
    id: 'copper_ferro_carapace',
    name: 'Copper-Oxide Ferro Carapace',
    slot: 'chest',
    tier: 4,
    sourceBossId: 'copper_oxide_king',
    summary: 'Maintains a regenerative magnetic ferrofluid barrier between engagements.',
  },
  {
    id: 'amber_crucible_lanyard',
    name: 'Crucible Calibration Lanyard',
    slot: 'lanyard',
    tier: 4,
    sourceBossId: 'amber_hydra',
    summary: 'Converts surplus thermal burn ticks into cooldown refund telemetry.',
  },
  {
    id: 'cobalt_leviathan_polearm',
    name: 'Leviathan Cobalt Pole-Cannon',
    slot: 'weapon',
    tier: 4,
    sourceBossId: 'cobalt_leviathan',
    summary: 'Heavy foundry pole-cannon discharging magnetized ferrofluid arcs on cleave.',
  },
] as const;

export const ACT2_RELIC_ALIASES: Readonly<Record<string, string>> = {
  sodium_arbiter_visor: 'sodium_arbiter_visor',
  copper_ferro_carapace: 'copper_ferro_carapace',
  ferro_core_capacitor: 'copper_ferro_carapace',
  amber_crucible_lanyard: 'amber_crucible_lanyard',
  amber_manifold_lens: 'amber_crucible_lanyard',
  cobalt_leviathan_polearm: 'cobalt_leviathan_polearm',
};

/** Resolves a Tier 4 Foundry relic entry by catalog ID or canonical alias. */
export function resolveAct2Tier4Relic(idOrAlias: string): Act2Tier4RelicMeta | undefined {
  const canonical = ACT2_RELIC_ALIASES[idOrAlias.trim().toLowerCase()];
  if (!canonical) return undefined;
  return ACT2_TIER4_RELIC_CATALOG.find((relic) => relic.id === canonical);
}

export interface Act2RewardDropProfile {
  readonly id: Act2RewardProfileId;
  readonly minItemTier: Tier;
  readonly maxItemTier: Tier;
  readonly guaranteedItemCount: number;
  readonly bonusItemChance: number;
  readonly guaranteedTier4Count: number;
  readonly tierWeights: Readonly<Partial<Record<Tier, number>>>;
  readonly scripMin: number;
  readonly scripMax: number;
  readonly tapeMin: number;
  readonly tapeMax: number;
  readonly redactionChance: number;
  readonly relicPoolIds: readonly string[];
}

export const ACT2_REWARD_DROP_BOUNDS = {
  minTier: 2 as Tier,
  maxTier: 4 as Tier,
  maxGuaranteedItems: 4,
  maxScrip: 500,
  maxTape: 40,
} as const;

export const ACT2_REWARD_PROFILES: Readonly<Record<Act2RewardProfileId, Act2RewardDropProfile>> = {
  act2_common: {
    id: 'act2_common',
    minItemTier: 2,
    maxItemTier: 3,
    guaranteedItemCount: 0,
    bonusItemChance: 0.28,
    guaranteedTier4Count: 0,
    tierWeights: { 2: 65, 3: 35 },
    scripMin: 12,
    scripMax: 28,
    tapeMin: 1,
    tapeMax: 3,
    redactionChance: 0.04,
    relicPoolIds: [],
  },
  act2_elite: {
    id: 'act2_elite',
    minItemTier: 3,
    maxItemTier: 4,
    guaranteedItemCount: 1,
    bonusItemChance: 0.45,
    guaranteedTier4Count: 0,
    tierWeights: { 3: 82, 4: 18 },
    scripMin: 42,
    scripMax: 84,
    tapeMin: 4,
    tapeMax: 9,
    redactionChance: 0.18,
    relicPoolIds: ['sodium_arbiter_visor', 'copper_ferro_carapace', 'amber_crucible_lanyard'],
  },
  act2_zone_boss: {
    id: 'act2_zone_boss',
    minItemTier: 3,
    maxItemTier: 4,
    guaranteedItemCount: 2,
    bonusItemChance: 0.65,
    guaranteedTier4Count: 0,
    tierWeights: { 3: 55, 4: 45 },
    scripMin: 110,
    scripMax: 185,
    tapeMin: 10,
    tapeMax: 18,
    redactionChance: 0.4,
    relicPoolIds: ['sodium_arbiter_visor', 'copper_ferro_carapace', 'amber_crucible_lanyard'],
  },
  act2_capstone_boss: {
    id: 'act2_capstone_boss',
    minItemTier: 3,
    maxItemTier: 4,
    guaranteedItemCount: 3,
    bonusItemChance: 1.0,
    guaranteedTier4Count: 1,
    tierWeights: { 3: 30, 4: 70 },
    scripMin: 220,
    scripMax: 360,
    tapeMin: 18,
    tapeMax: 32,
    redactionChance: 0.75,
    relicPoolIds: [
      'cobalt_leviathan_polearm',
      'sodium_arbiter_visor',
      'copper_ferro_carapace',
      'amber_crucible_lanyard',
    ],
  },
};

export interface Act2RolledItemMeta {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Act2RolledRewardMetadata {
  readonly profileId: Act2RewardProfileId;
  readonly seed: number;
  readonly items: readonly Act2RolledItemMeta[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/** Deterministically rolls Act II Tier 3-4 reward metadata for a given profile and seed. */
export function rollAct2RewardDrop(
  profileId: Act2RewardProfileId,
  seed: number,
  options: { bossId?: Act2AnyBossId } = {},
): Act2RolledRewardMetadata {
  const profile = ACT2_REWARD_PROFILES[profileId];
  const resolvedBossId = options.bossId ? (resolveAct2BossId(options.bossId) ?? options.bossId) : undefined;
  const rng = createRng(deriveSeed(seed, `act2_reward:${profileId}:${resolvedBossId ?? 'default'}`));

  const weightedTiers = (Object.entries(profile.tierWeights) as [string, number | undefined][])
    .filter((entry): entry is [string, number] => (entry[1] ?? 0) > 0)
    .map(([tierStr, weight]) => ({ tier: Number(tierStr) as Tier, weight }));

  const pickTier = (): Tier => rng.weighted(weightedTiers, (entry) => entry.weight).tier;
  const pickRelicForTier4 = (): string | null => {
    if (resolvedBossId) {
      const bossRelic = ACT2_TIER4_RELIC_CATALOG.find((relic) => relic.sourceBossId === resolvedBossId);
      if (bossRelic) return bossRelic.id;
    }
    if (profile.relicPoolIds.length === 0) return null;
    return rng.pick(profile.relicPoolIds);
  };

  const items: Act2RolledItemMeta[] = [];
  for (let i = 0; i < profile.guaranteedTier4Count; i++) {
    items.push({ tier: 4, relicId: pickRelicForTier4() });
  }

  const remainingGuaranteed = Math.max(0, profile.guaranteedItemCount - profile.guaranteedTier4Count);
  for (let i = 0; i < remainingGuaranteed; i++) {
    const tier = pickTier();
    items.push({ tier, relicId: tier === 4 ? pickRelicForTier4() : null });
  }

  if (rng.chance(profile.bonusItemChance)) {
    const tier = pickTier();
    items.push({ tier, relicId: tier === 4 ? pickRelicForTier4() : null });
  }

  const scrip = rng.int(profile.scripMin, profile.scripMax);
  const tape = rng.int(profile.tapeMin, profile.tapeMax);
  const redactions = rng.chance(profile.redactionChance) ? 1 : 0;

  return {
    profileId,
    seed,
    items,
    scrip,
    tape,
    redactions,
  };
}
