/**
 * Pure simulation Act III (Gallery & Optic Mirage) Enemy Roster, Optic/Refractive Affixes,
 * Zone Boss Refraction Transitions, Capstone Boss 3-Phase & Beam-Split Choreography,
 * and Tier 4-5 Reward Drop Metadata.
 *
 * Zero Three.js, zero DOM, zero wall-clock time or unseeded randomness.
 */

import type { Tier } from '../items/types';
import { createRng, deriveSeed } from '../rng';
import type { AilmentKind, EnemyCombatRole, EnemyTacticalRole } from './roster';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const ACT3_STEP_SECONDS = 1 / 60;
export const ACT3_BEAM_SPLIT_TELEGRAPH_STEPS = 90;
export const ACT3_BEAM_SPLIT_CONVERGING_COUNT = 3;

export const ACT3_ENEMY_KINDS = [
  'refractive_sentinel',
  'prism_caster',
  'optic_stalker',
  'monolith_warden',
] as const;
export type Act3EnemyKind = (typeof ACT3_ENEMY_KINDS)[number];

export type Act3EnemyMechanicProfile =
  | {
      readonly kind: 'refractive_deflection';
      readonly shieldHalfAngleRad: number;
      readonly beamPulseIntervalSteps: number;
      readonly beamPulseDurationSteps: number;
      readonly beamRangeMeters: number;
      readonly beamWidthMeters: number;
    }
  | {
      readonly kind: 'prism_refraction';
      readonly scatterCount: 3;
      readonly scatterDamageMult: number;
      readonly scatterSpreadRad: number;
      readonly scatterSpeedMult: number;
      readonly coreRadiusMeters: number;
    }
  | {
      readonly kind: 'optic_stealth';
      readonly cloakDurationSteps: number;
      readonly cloakCooldownSteps: number;
      readonly ambushRangeMeters: number;
      readonly ambushDamageMult: number;
      readonly vulnerabilityDebuffPct: number;
      readonly vulnerabilityDurationSteps: number;
    }
  | {
      readonly kind: 'monolith_barrier';
      readonly barrierHpThresholdRatio: number;
      readonly barrierHp: number;
      readonly barrierWidthMeters: number;
      readonly barrierDurationSteps: number;
      readonly barrierCooldownSteps: number;
      readonly denialBeamRangeMeters: number;
      readonly denialBeamWidthMeters: number;
      readonly denialBeamDurationSteps: number;
    };

export interface Act3EnemyArchetypeDef {
  readonly id: Act3EnemyKind;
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
  readonly rewardProfileId: Act3RewardProfileId;
  readonly mechanic: Act3EnemyMechanicProfile;
}

/** Upper and lower sanity bounds for Act III Gallery & Optic enemy stats. */
export const ACT3_ENEMY_STAT_BOUNDS = {
  minHp: 40,
  maxHp: 1800,
  minSpeed: 1.2,
  maxSpeed: 15,
  minDamage: 8,
  maxDamage: 240,
  minArmor: 0,
  maxArmor: 65,
  minRange: 1.0,
  maxRange: 28,
  minTelegraphSteps: 12,
  minRangedTelegraphSteps: 30,
  maxTelegraphSteps: 120,
  minAggroRadius: 8,
  maxAggroRadius: 32,
  minCooldown: 15,
  maxCooldown: 240,
  minRadius: 0.25,
  maxRadius: 2.0,
} as const;

export const ACT3_ENEMY_ROSTER: Readonly<Record<Act3EnemyKind, Act3EnemyArchetypeDef>> = {
  refractive_sentinel: {
    id: 'refractive_sentinel',
    name: 'Refractive Sentinel',
    role: 'ranged',
    tacticalRole: 'artillery',
    hp: 155,
    damage: 24,
    armor: 8,
    speed: 2.6,
    radius: 0.56,
    attackRange: 12.5,
    attackCooldown: 78,
    telegraphSteps: 34,
    aggroRadius: 15,
    knockback: 0.8,
    flying: false,
    keepMin: 4.5,
    keepMax: 9.5,
    projectileSpeed: 16.0,
    projectileRadius: 0.3,
    silhouette: 'refractive_prism_sentinel',
    baseColor: '#18e0d0',
    rewardProfileId: 'act3_common',
    mechanic: {
      kind: 'refractive_deflection',
      shieldHalfAngleRad: 45 * DEG,
      beamPulseIntervalSteps: 120,
      beamPulseDurationSteps: 24,
      beamRangeMeters: 12.5,
      beamWidthMeters: 0.85,
    },
  },
  prism_caster: {
    id: 'prism_caster',
    name: 'Prism Projector',
    role: 'ranged',
    tacticalRole: 'skirmisher',
    hp: 110,
    damage: 21,
    armor: 3,
    speed: 3.4,
    radius: 0.44,
    attackRange: 14.0,
    attackCooldown: 72,
    telegraphSteps: 32,
    aggroRadius: 16,
    knockback: 0.45,
    flying: true,
    keepMin: 6.5,
    keepMax: 12.0,
    projectileSpeed: 15.0,
    projectileRadius: 0.28,
    silhouette: 'faceted_prism_caster',
    baseColor: '#7a3cff',
    rewardProfileId: 'act3_common',
    mechanic: {
      kind: 'prism_refraction',
      scatterCount: 3,
      scatterDamageMult: 0.45,
      scatterSpreadRad: 32 * DEG,
      scatterSpeedMult: 1.12,
      coreRadiusMeters: 0.44,
    },
  },
  optic_stalker: {
    id: 'optic_stalker',
    name: 'Optic Stalker',
    role: 'melee',
    tacticalRole: 'flanker',
    hp: 96,
    damage: 26,
    armor: 2,
    speed: 6.8,
    radius: 0.4,
    attackRange: 2.6,
    attackCooldown: 48,
    telegraphSteps: 16,
    aggroRadius: 16,
    knockback: 0.9,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'cloaked_optic_stalker',
    baseColor: '#ff2e88',
    rewardProfileId: 'act3_common',
    mechanic: {
      kind: 'optic_stealth',
      cloakDurationSteps: 180,
      cloakCooldownSteps: 240,
      ambushRangeMeters: 2.6,
      ambushDamageMult: 1.85,
      vulnerabilityDebuffPct: 0.25,
      vulnerabilityDurationSteps: 180,
    },
  },
  monolith_warden: {
    id: 'monolith_warden',
    name: 'Monolith Warden',
    role: 'melee',
    tacticalRole: 'bruiser',
    hp: 340,
    damage: 46,
    armor: 16,
    speed: 2.0,
    radius: 0.84,
    attackRange: 3.4,
    attackCooldown: 82,
    telegraphSteps: 40,
    aggroRadius: 14,
    knockback: 3.8,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'triptych_monolith_warden',
    baseColor: '#e2e8f0',
    rewardProfileId: 'act3_common',
    mechanic: {
      kind: 'monolith_barrier',
      barrierHpThresholdRatio: 0.5,
      barrierHp: 220,
      barrierWidthMeters: 3.2,
      barrierDurationSteps: 240,
      barrierCooldownSteps: 360,
      denialBeamRangeMeters: 9.5,
      denialBeamWidthMeters: 1.15,
      denialBeamDurationSteps: 45,
    },
  },
};

const ACT3_ENEMY_ALIASES: Readonly<Record<string, Act3EnemyKind>> = {
  refractive_sentinel: 'refractive_sentinel',
  'refractive sentinel': 'refractive_sentinel',
  sentinel: 'refractive_sentinel',
  prism_caster: 'prism_caster',
  'prism projector': 'prism_caster',
  projector: 'prism_caster',
  'prism caster': 'prism_caster',
  caster: 'prism_caster',
  optic_stalker: 'optic_stalker',
  'optic stalker': 'optic_stalker',
  stalker: 'optic_stalker',
  monolith_warden: 'monolith_warden',
  'monolith warden': 'monolith_warden',
  warden: 'monolith_warden',
};

/** Resolves an Act III enemy kind by id or alias case-insensitively. */
export function resolveAct3EnemyKind(key: string): Act3EnemyKind | undefined {
  return ACT3_ENEMY_ALIASES[key.trim().toLowerCase()];
}

/** Wraps an angle in radians into [-PI, PI]. */
export function normalizeAngleRad(angleRad: number): number {
  let a = (angleRad + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

// ============================================================================
// Pure Archetype Mechanic Evaluators
// ============================================================================

export interface Act3SentinelDeflectionInput {
  /** Facing angle of the sentinel's front refractive shield in radians. */
  readonly sentinelFacingRad: number;
  /** Direction the incoming projectile is travelling in radians. */
  readonly projectileTravelAngleRad: number;
  readonly projectileDamage: number;
  readonly shieldHalfAngleRad?: number;
}

export interface Act3SentinelDeflectionResult {
  readonly deflected: boolean;
  readonly incidenceAngleRad: number;
  readonly deflectedAngleRad: number;
  readonly damageApplied: number;
}

/**
 * Evaluates whether a front-facing Refractive Sentinel deflects an incoming projectile.
 * Projectiles striking within 45 degrees of the facing normal bounce deterministically
 * without damaging the sentinel.
 */
export function evaluateAct3SentinelDeflection(
  input: Act3SentinelDeflectionInput,
): Act3SentinelDeflectionResult {
  const defaultShieldHalf =
    ACT3_ENEMY_ROSTER.refractive_sentinel.mechanic.kind === 'refractive_deflection'
      ? ACT3_ENEMY_ROSTER.refractive_sentinel.mechanic.shieldHalfAngleRad
      : 45 * DEG;
  const halfAngle = Math.max(0, input.shieldHalfAngleRad ?? defaultShieldHalf);
  const incomingFromRad = normalizeAngleRad(input.projectileTravelAngleRad + Math.PI);
  const signedDelta = normalizeAngleRad(incomingFromRad - input.sentinelFacingRad);
  const incidenceAngleRad = Math.abs(signedDelta);

  if (incidenceAngleRad <= halfAngle + 1e-9) {
    const deflectedAngleRad = normalizeAngleRad(input.sentinelFacingRad - signedDelta);
    return {
      deflected: true,
      incidenceAngleRad,
      deflectedAngleRad,
      damageApplied: 0,
    };
  }

  return {
    deflected: false,
    incidenceAngleRad,
    deflectedAngleRad: normalizeAngleRad(input.projectileTravelAngleRad),
    damageApplied: Math.max(0, input.projectileDamage),
  };
}

export interface Act3PrismScatterProjectile {
  readonly index: 0 | 1 | 2;
  readonly angleRad: number;
  readonly damage: number;
  readonly speed: number;
}

export interface Act3PrismRefractionResult {
  readonly fractured: boolean;
  readonly scatterProjectiles: readonly Act3PrismScatterProjectile[];
}

/**
 * Refracts an incoming energy bolt striking a Prism Caster's crystal core
 * into 3 deterministic secondary scatter projectiles with reduced damage.
 */
export function refractAct3PrismBolt(input: {
  readonly incomingAngleRad: number;
  readonly incomingDamage: number;
  readonly projectileSpeed?: number;
  readonly coreHit?: boolean;
}): Act3PrismRefractionResult {
  if (input.coreHit === false || input.incomingDamage <= 0) {
    return { fractured: false, scatterProjectiles: [] };
  }

  const mech = ACT3_ENEMY_ROSTER.prism_caster.mechanic;
  const damageMult = mech.kind === 'prism_refraction' ? mech.scatterDamageMult : 0.45;
  const spreadRad = mech.kind === 'prism_refraction' ? mech.scatterSpreadRad : 32 * DEG;
  const speedMult = mech.kind === 'prism_refraction' ? mech.scatterSpeedMult : 1.12;

  const baseSpeed = input.projectileSpeed ?? ACT3_ENEMY_ROSTER.prism_caster.projectileSpeed;
  const reducedDamage = Math.max(
    1,
    Math.min(input.incomingDamage - 1, Math.round(input.incomingDamage * damageMult)),
  );
  const scatterSpeed = Number((baseSpeed * speedMult).toFixed(3));
  const offsets: readonly [-1, 0, 1] = [-1, 0, 1];

  const scatterProjectiles = offsets.map((offset, idx) => ({
    index: idx as 0 | 1 | 2,
    angleRad: normalizeAngleRad(input.incomingAngleRad + offset * spreadRad),
    damage: reducedDamage,
    speed: scatterSpeed,
  }));

  return {
    fractured: true,
    scatterProjectiles,
  };
}

export interface Act3OpticAmbushResult {
  readonly ambushed: boolean;
  readonly nextCloaked: boolean;
  readonly burstDamage: number;
  readonly vulnerabilityApplied: boolean;
  readonly vulnerabilityPct: number;
  readonly vulnerabilityDurationSteps: number;
}

/**
 * Evaluates an Optic Stalker ambush strike from stealth within melee range,
 * dropping stealth, applying vulnerability, and dealing burst damage.
 */
export function resolveAct3OpticStalkerAmbush(input: {
  readonly cloaked: boolean;
  readonly distanceToTarget: number;
  readonly baseDamage: number;
}): Act3OpticAmbushResult {
  const mech = ACT3_ENEMY_ROSTER.optic_stalker.mechanic;
  const ambushRange =
    mech.kind === 'optic_stealth' ? mech.ambushRangeMeters : ACT3_ENEMY_ROSTER.optic_stalker.attackRange;
  const ambushMult = mech.kind === 'optic_stealth' ? mech.ambushDamageMult : 1.85;
  const vulnPct = mech.kind === 'optic_stealth' ? mech.vulnerabilityDebuffPct : 0.25;
  const vulnSteps = mech.kind === 'optic_stealth' ? mech.vulnerabilityDurationSteps : 180;

  if (!input.cloaked || input.distanceToTarget > ambushRange) {
    return {
      ambushed: false,
      nextCloaked: input.cloaked,
      burstDamage: Math.max(0, Math.round(input.baseDamage)),
      vulnerabilityApplied: false,
      vulnerabilityPct: 0,
      vulnerabilityDurationSteps: 0,
    };
  }

  return {
    ambushed: true,
    nextCloaked: false,
    burstDamage: Math.max(1, Math.round(input.baseDamage * ambushMult)),
    vulnerabilityApplied: true,
    vulnerabilityPct: vulnPct,
    vulnerabilityDurationSteps: vulnSteps,
  };
}

export interface Act3MonolithBarrierField {
  readonly x: number;
  readonly y: number;
  readonly facingRad: number;
  readonly widthMeters: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly remainingSteps: number;
  readonly blocksMovement: true;
  readonly blocksProjectiles: true;
}

export interface Act3MonolithBarrierDecision {
  readonly shouldDeploy: boolean;
  readonly barrier: Act3MonolithBarrierField | null;
}

/**
 * Evaluates whether a Monolith Warden below 50% HP triggers its defensive protocol
 * to deploy an immovable energy barrier blocking movement and ranged projectiles.
 */
export function evaluateAct3MonolithBarrier(input: {
  readonly hp: number;
  readonly maxHp: number;
  readonly barrierActive: boolean;
  readonly cooldownRemainingSteps: number;
  readonly wardenX: number;
  readonly wardenY: number;
  readonly facingRad: number;
}): Act3MonolithBarrierDecision {
  const mech = ACT3_ENEMY_ROSTER.monolith_warden.mechanic;
  const threshold = mech.kind === 'monolith_barrier' ? mech.barrierHpThresholdRatio : 0.5;
  const barrierHp = mech.kind === 'monolith_barrier' ? mech.barrierHp : 220;
  const widthMeters = mech.kind === 'monolith_barrier' ? mech.barrierWidthMeters : 3.2;
  const durationSteps = mech.kind === 'monolith_barrier' ? mech.barrierDurationSteps : 240;

  if (
    input.barrierActive ||
    input.cooldownRemainingSteps > 0 ||
    input.maxHp <= 0 ||
    input.hp <= 0 ||
    input.hp / input.maxHp >= threshold
  ) {
    return { shouldDeploy: false, barrier: null };
  }

  const offsetMeters = 1.6;
  return {
    shouldDeploy: true,
    barrier: {
      x: Number((input.wardenX + Math.cos(input.facingRad) * offsetMeters).toFixed(4)),
      y: Number((input.wardenY + Math.sin(input.facingRad) * offsetMeters).toFixed(4)),
      facingRad: normalizeAngleRad(input.facingRad),
      widthMeters,
      hp: barrierHp,
      maxHp: barrierHp,
      remainingSteps: durationSteps,
      blocksMovement: true,
      blocksProjectiles: true,
    },
  };
}

// ============================================================================
// Act III Optic / Refractive Rare Affix Packs
// ============================================================================

export const ACT3_AFFIX_IDS = [
  'prism_shielded',
  'refractive_mirror',
  'chromatic_split',
  'optic_mirage',
  'ultraviolet_flare',
  'monolith_bastion',
] as const;
export type Act3AffixId = (typeof ACT3_AFFIX_IDS)[number];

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

const ACT3_AFFIX_ALIASES: Readonly<Record<string, Act3AffixId>> = {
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

/** Resolves an Act III affix id, display name, or alias case-insensitively. */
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

export interface ComputedAct3EnemyStats {
  readonly hp: number;
  readonly shield: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly elite: boolean;
  readonly affix: Act3AffixDef | null;
}

/** Computes effective Act III stats for an enemy archetype with optional elite/affix modifiers. */
export function computeAct3EnemyStats(
  kind: Act3EnemyKind,
  options: { elite?: boolean; affix?: string | null; level?: number } = {},
): ComputedAct3EnemyStats {
  const base = ACT3_ENEMY_ROSTER[kind];
  const level = Math.max(1, options.level ?? 1);
  const levelScale = 1 + 0.16 * (level - 1);
  const resolvedAffix = options.affix ? (resolveAct3Affix(options.affix) ?? null) : null;
  const elite = Boolean(options.elite || resolvedAffix !== null);

  const hpMult = resolvedAffix ? resolvedAffix.hpMult : elite ? ACT3_ELITE_STAT_MULTIPLIERS.hp : 1;
  const damageMult = resolvedAffix
    ? resolvedAffix.damageMult
    : elite
      ? ACT3_ELITE_STAT_MULTIPLIERS.damage
      : 1;
  const radiusMult = resolvedAffix
    ? resolvedAffix.radiusMult
    : elite
      ? ACT3_ELITE_STAT_MULTIPLIERS.radius
      : 1;
  const speedMult = resolvedAffix ? resolvedAffix.speedMult : 1;
  const armorBonus = resolvedAffix ? resolvedAffix.armorBonus : 0;

  const hp = Math.round(base.hp * levelScale * hpMult);
  const shield =
    resolvedAffix && resolvedAffix.shieldRatio > 0 ? Math.round(hp * resolvedAffix.shieldRatio) : 0;

  return {
    hp,
    shield,
    damage: Math.round(base.damage * levelScale * damageMult),
    armor: base.armor + armorBonus,
    speed: Number((base.speed * speedMult).toFixed(3)),
    radius: Number((base.radius * radiusMult).toFixed(3)),
    elite,
    affix: resolvedAffix,
  };
}

/** Deterministic check whether a Prism-Shielded invulnerability pulse is active at the given step. */
export function isAct3PrismShieldPulseActive(affix: Act3AffixDef | null, stepIndex: number): boolean {
  if (!affix || affix.pulseCycleSteps <= 0 || affix.pulseInvulnSteps <= 0) return false;
  const normalizedStep = Math.max(0, Math.floor(stepIndex));
  return normalizedStep % affix.pulseCycleSteps < affix.pulseInvulnSteps;
}

export interface Act3OpticMitigationInput {
  readonly hp: number;
  readonly shield: number;
  readonly rawDamage: number;
  readonly armor: number;
  readonly affix: Act3AffixDef | null;
  readonly stepIndex: number;
  readonly incomingStatusKind?: AilmentKind | null;
  readonly incomingStatusBuildup?: number;
}

export interface Act3OpticMitigationResult {
  readonly invulnerable: boolean;
  readonly nextHp: number;
  readonly nextShield: number;
  readonly shieldAbsorbed: number;
  readonly hpDamage: number;
  readonly mitigatedDamage: number;
  readonly appliedStatusBuildup: number;
  readonly reflectedStatusKind: AilmentKind | null;
  readonly reflectedStatusBuildup: number;
}

/**
 * Resolves incoming damage and status buildup against Act III Prism-Shielded
 * invulnerability pulses, status reflection, armor, and shield absorption.
 */
export function applyAct3OpticMitigation(input: Act3OpticMitigationInput): Act3OpticMitigationResult {
  const pulseActive = isAct3PrismShieldPulseActive(input.affix, input.stepIndex);
  const statusKind = input.incomingStatusKind ?? null;
  const statusBuildup = Math.max(0, input.incomingStatusBuildup ?? 0);

  if (pulseActive) {
    const reflects = Boolean(input.affix?.reflectsStatusBuildup);
    const reflectRatio = input.affix?.statusReflectRatio ?? 0;
    return {
      invulnerable: true,
      nextHp: input.hp,
      nextShield: input.shield,
      shieldAbsorbed: 0,
      hpDamage: 0,
      mitigatedDamage: 0,
      appliedStatusBuildup: 0,
      reflectedStatusKind: reflects && statusBuildup > 0 ? statusKind : null,
      reflectedStatusBuildup: reflects ? Number((statusBuildup * reflectRatio).toFixed(3)) : 0,
    };
  }

  const positiveDamage = Math.max(0, input.rawDamage);
  const mitigatedDamage =
    positiveDamage <= 0 ? 0 : Math.max(1, Math.round(positiveDamage - Math.max(0, input.armor)));
  const currentShield = Math.max(0, input.shield);
  const shieldAbsorbed = Math.min(currentShield, mitigatedDamage);
  const nextShield = currentShield - shieldAbsorbed;
  const hpDamage = mitigatedDamage - shieldAbsorbed;
  const nextHp = Math.max(0, input.hp - hpDamage);

  return {
    invulnerable: false,
    nextHp,
    nextShield,
    shieldAbsorbed,
    hpDamage,
    mitigatedDamage,
    appliedStatusBuildup: statusBuildup,
    reflectedStatusKind: null,
    reflectedStatusBuildup: 0,
  };
}

// ============================================================================
// Act III Gallery & Optic Zone Mini-Bosses and Capstone Boss Choreography
// ============================================================================

export type Act3BossPhase = 1 | 2 | 3;

export const ACT3_BOSS_PHASE_THRESHOLDS = {
  /** Strictly above 0.66 => Phase 1; <= 0.66 => Phase 2. */
  phase2MaxRatio: 0.66,
  /** At or below 0.33 => Phase 3. */
  phase3MaxRatio: 0.33,
} as const;

export const ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS = [0.75, 0.5, 0.25] as const;
export type Act3ZoneBossRefractionStage = 0 | 1 | 2 | 3;

export const ACT3_ZONE_BOSS_IDS = [
  'ultraviolet_choreographer',
  'three_panel_warden',
  'ruby_chevron_prime',
] as const;
export type Act3ZoneBossId = (typeof ACT3_ZONE_BOSS_IDS)[number];

export const ACT3_CAPSTONE_BOSS_ID = 'chrome_dreadnought' as const;
export type Act3CapstoneBossId = typeof ACT3_CAPSTONE_BOSS_ID;

export type Act3BossPatternId =
  | 'chrome_beam_split'
  | 'prism_sweep_arc'
  | 'mirage_scatter_ring'
  | 'optic_lattice_barrage'
  | 'monolith_prism_slam'
  | 'dreadnought_overdrive_convergence';

export type Act3BossTelegraphShape = 'beam_split' | 'arc' | 'ring' | 'barrage' | 'fissure';

export interface Act3BossAttackSpec {
  readonly id: Act3BossPatternId;
  readonly callout: string;
  readonly shape: Act3BossTelegraphShape;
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

export type Act3CapstoneArenaHazard = 'none' | 'refractive_mirrors' | 'prismatic_laser_grid';

export interface Act3BossPhaseSpec {
  readonly phase: Act3BossPhase;
  readonly title: string;
  readonly hpRatioUpper: number;
  readonly hpRatioLower: number;
  readonly invulnerabilityStepsOnEntry: number;
  readonly damageMultiplier: number;
  readonly speedMultiplier: number;
  readonly cadenceMultiplier: number;
  readonly addSpawnCount: number;
  readonly addKind: Act3EnemyKind | null;
  readonly arenaHazard: Act3CapstoneArenaHazard;
  readonly attackSequence: readonly Act3BossPatternId[];
}

export interface Act3ZoneBossSpec {
  readonly id: Act3ZoneBossId;
  readonly name: string;
  readonly tilesetId: 'bloom_gallery' | 'triptych_monolith' | 'polarized_prism';
  readonly tacticalBehavior: 'uv_prism_lattice' | 'triptych_barrier_rotation' | 'chevron_laser_split';
  readonly maxHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly refractionThresholds: readonly [0.75, 0.5, 0.25];
  readonly refractionInvulnerabilitySteps: number;
  readonly sentinelSummonCount: number;
  readonly sentinelSummonKind: 'refractive_sentinel';
  readonly patterns: readonly Act3BossPatternId[];
  readonly rewardProfileId: 'act3_zone_boss';
}

export interface Act3CapstoneBossSpec {
  readonly id: Act3CapstoneBossId;
  readonly name: string;
  readonly title: string;
  readonly tilesetId: 'hub_gallery' | 'polarized_prism';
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
  readonly rewardProfileId: 'act3_capstone_boss';
  readonly phases: Readonly<Record<Act3BossPhase, Act3BossPhaseSpec>>;
}

export const ACT3_BOSS_STAT_BOUNDS = {
  minZoneBossHp: 750,
  maxZoneBossHp: 2800,
  minCapstoneHp: 2200,
  maxCapstoneHp: 8500,
  minDamage: 24,
  maxDamage: 160,
  minArmor: 6,
  maxArmor: 45,
  minSpeed: 1.8,
  maxSpeed: 9.0,
  minRadius: 1.0,
  maxRadius: 3.2,
  minWindupSteps: 20,
  maxWindupSteps: 110,
  minActiveSteps: 6,
  maxActiveSteps: 45,
  minRecoverySteps: 14,
  maxRecoverySteps: 60,
  minCooldownSteps: 30,
  maxCooldownSteps: 180,
  maxInvulnerabilitySteps: 180,
} as const;

export const ACT3_CAPSTONE_ATTACK_SPECS: Readonly<Record<Act3BossPatternId, Act3BossAttackSpec>> = {
  chrome_beam_split: {
    id: 'chrome_beam_split',
    callout: 'PRISMATIC TRIPLE-CONVERGENCE LASER',
    shape: 'beam_split',
    windupSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
    activeSteps: 24,
    recoverySteps: 30,
    cooldownSteps: 84,
    rangeMeters: 18.0,
    innerRadiusMeters: 0,
    arcRad: 28 * DEG,
    widthMeters: 1.1,
    subCount: ACT3_BEAM_SPLIT_CONVERGING_COUNT,
    damageMult: 1.4,
    knockbackMeters: 2.6,
    ailment: 'arc_shock',
  },
  prism_sweep_arc: {
    id: 'prism_sweep_arc',
    callout: 'SWEPT-FIN CHROME CLEAVE',
    shape: 'arc',
    windupSteps: 38,
    activeSteps: 10,
    recoverySteps: 26,
    cooldownSteps: 64,
    rangeMeters: 6.0,
    innerRadiusMeters: 0,
    arcRad: 205 * DEG,
    widthMeters: 0.95,
    subCount: 2,
    damageMult: 1.12,
    knockbackMeters: 3.2,
    ailment: null,
  },
  mirage_scatter_ring: {
    id: 'mirage_scatter_ring',
    callout: 'OPTIC MIRAGE REFRACTION RING',
    shape: 'ring',
    windupSteps: 44,
    activeSteps: 12,
    recoverySteps: 28,
    cooldownSteps: 74,
    rangeMeters: 8.0,
    innerRadiusMeters: 2.0,
    arcRad: TAU,
    widthMeters: 1.0,
    subCount: 3,
    damageMult: 1.2,
    knockbackMeters: 3.0,
    ailment: 'thermal_burn',
  },
  optic_lattice_barrage: {
    id: 'optic_lattice_barrage',
    callout: 'POLARIZED LATTICE BARRAGE',
    shape: 'barrage',
    windupSteps: 52,
    activeSteps: 18,
    recoverySteps: 30,
    cooldownSteps: 90,
    rangeMeters: 15.0,
    innerRadiusMeters: 1.5,
    arcRad: TAU,
    widthMeters: 1.5,
    subCount: 5,
    damageMult: 1.38,
    knockbackMeters: 3.2,
    ailment: 'arc_shock',
  },
  monolith_prism_slam: {
    id: 'monolith_prism_slam',
    callout: 'MONOLITH PRISM FRACTURE',
    shape: 'fissure',
    windupSteps: 42,
    activeSteps: 16,
    recoverySteps: 28,
    cooldownSteps: 78,
    rangeMeters: 13.5,
    innerRadiusMeters: 0.9,
    arcRad: 120 * DEG,
    widthMeters: 1.15,
    subCount: 4,
    damageMult: 1.32,
    knockbackMeters: 3.4,
    ailment: 'thermal_burn',
  },
  dreadnought_overdrive_convergence: {
    id: 'dreadnought_overdrive_convergence',
    callout: 'DREADNOUGHT OVERDRIVE CONVERGENCE',
    shape: 'beam_split',
    windupSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
    activeSteps: 28,
    recoverySteps: 32,
    cooldownSteps: 92,
    rangeMeters: 20.0,
    innerRadiusMeters: 0,
    arcRad: 36 * DEG,
    widthMeters: 1.25,
    subCount: ACT3_BEAM_SPLIT_CONVERGING_COUNT,
    damageMult: 1.58,
    knockbackMeters: 3.5,
    ailment: 'arc_shock',
  },
};

export const ACT3_ZONE_BOSS_SPECS: Readonly<Record<Act3ZoneBossId, Act3ZoneBossSpec>> = {
  ultraviolet_choreographer: {
    id: 'ultraviolet_choreographer',
    name: 'Ultraviolet Choreographer',
    tilesetId: 'bloom_gallery',
    tacticalBehavior: 'uv_prism_lattice',
    maxHp: 1380,
    baseDamage: 36,
    armor: 11,
    speed: 3.5,
    radius: 1.42,
    aggroRadius: 20,
    refractionThresholds: ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS,
    refractionInvulnerabilitySteps: 60,
    sentinelSummonCount: 2,
    sentinelSummonKind: 'refractive_sentinel',
    patterns: ['mirage_scatter_ring', 'optic_lattice_barrage', 'prism_sweep_arc'],
    rewardProfileId: 'act3_zone_boss',
  },
  three_panel_warden: {
    id: 'three_panel_warden',
    name: 'The Three-Panel Warden',
    tilesetId: 'triptych_monolith',
    tacticalBehavior: 'triptych_barrier_rotation',
    maxHp: 1620,
    baseDamage: 40,
    armor: 15,
    speed: 2.9,
    radius: 1.55,
    aggroRadius: 19,
    refractionThresholds: ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS,
    refractionInvulnerabilitySteps: 68,
    sentinelSummonCount: 2,
    sentinelSummonKind: 'refractive_sentinel',
    patterns: ['prism_sweep_arc', 'monolith_prism_slam', 'mirage_scatter_ring'],
    rewardProfileId: 'act3_zone_boss',
  },
  ruby_chevron_prime: {
    id: 'ruby_chevron_prime',
    name: 'Ruby Chevron Prime',
    tilesetId: 'polarized_prism',
    tacticalBehavior: 'chevron_laser_split',
    maxHp: 1500,
    baseDamage: 38,
    armor: 12,
    speed: 3.3,
    radius: 1.48,
    aggroRadius: 21,
    refractionThresholds: ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS,
    refractionInvulnerabilitySteps: 64,
    sentinelSummonCount: 3,
    sentinelSummonKind: 'refractive_sentinel',
    patterns: ['chrome_beam_split', 'optic_lattice_barrage', 'mirage_scatter_ring'],
    rewardProfileId: 'act3_zone_boss',
  },
};

/** Resolves the Zone Boss refraction stage (0..3) corresponding to 75%, 50%, 25% thresholds. */
export function resolveAct3ZoneBossRefractionStage(hp: number, maxHp: number): Act3ZoneBossRefractionStage {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > 0.75) return 0;
  if (ratio > 0.5) return 1;
  if (ratio > 0.25) return 2;
  return 3;
}

export interface Act3ZoneBossRefractionTransition {
  readonly bossId: Act3ZoneBossId;
  readonly previousStage: Act3ZoneBossRefractionStage;
  readonly nextStage: Act3ZoneBossRefractionStage;
  readonly transitioned: boolean;
  readonly crossedThresholds: readonly (0.75 | 0.5 | 0.25)[];
  readonly invulnerable: boolean;
  readonly invulnerabilitySteps: number;
  readonly summonKind: 'refractive_sentinel';
  readonly summonCount: number;
}

/**
 * Evaluates a Gallery/Optic Zone Boss crossing 75%, 50%, or 25% HP thresholds,
 * entering an invulnerable refraction phase and summoning Refractive Sentinel minions.
 */
export function evaluateAct3ZoneBossRefractionTransition(
  bossId: Act3ZoneBossId,
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act3ZoneBossRefractionTransition {
  const spec = ACT3_ZONE_BOSS_SPECS[bossId];
  const previousStage = resolveAct3ZoneBossRefractionStage(prevHp, maxHp);
  const nextStage = resolveAct3ZoneBossRefractionStage(nextHp, maxHp);
  const crossedThresholds: (0.75 | 0.5 | 0.25)[] = [];

  if (nextStage > previousStage) {
    for (let idx = previousStage; idx < nextStage; idx++) {
      const t = (ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS as readonly (0.75 | 0.5 | 0.25)[])[idx];
      if (t !== undefined) crossedThresholds.push(t);
    }
  }

  const transitioned = crossedThresholds.length > 0;
  return {
    bossId,
    previousStage,
    nextStage,
    transitioned,
    crossedThresholds,
    invulnerable: transitioned,
    invulnerabilitySteps: transitioned ? spec.refractionInvulnerabilitySteps : 0,
    summonKind: spec.sentinelSummonKind,
    summonCount: transitioned ? spec.sentinelSummonCount * crossedThresholds.length : 0,
  };
}

export const ACT3_CAPSTONE_BOSS_SPEC: Act3CapstoneBossSpec = {
  id: ACT3_CAPSTONE_BOSS_ID,
  name: 'Chrome Dreadnought',
  title: 'CHROME DREADNOUGHT // GALLERY CAPSTONE',
  tilesetId: 'polarized_prism',
  maxHp: 3400,
  baseDamage: 48,
  armor: 16,
  speed: 3.4,
  radius: 1.95,
  aggroRadius: 22,
  introSteps: 90,
  staggerThreshold: 220,
  staggerDurationSteps: 90,
  vulnerabilityMult: 1.5,
  rewardProfileId: 'act3_capstone_boss',
  phases: {
    1: {
      phase: 1,
      title: 'Phase I: Polarized Aperture',
      hpRatioUpper: 1.0,
      hpRatioLower: ACT3_BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
      invulnerabilityStepsOnEntry: 0,
      damageMultiplier: 1.0,
      speedMultiplier: 1.0,
      cadenceMultiplier: 1.0,
      addSpawnCount: 0,
      addKind: null,
      arenaHazard: 'none',
      attackSequence: ['chrome_beam_split', 'prism_sweep_arc', 'mirage_scatter_ring'],
    },
    2: {
      phase: 2,
      title: 'Phase II: Chromatic Refraction',
      hpRatioUpper: ACT3_BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
      hpRatioLower: ACT3_BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
      invulnerabilityStepsOnEntry: 80,
      damageMultiplier: 1.24,
      speedMultiplier: 1.15,
      cadenceMultiplier: 0.86,
      addSpawnCount: 2,
      addKind: 'prism_caster',
      arenaHazard: 'refractive_mirrors',
      attackSequence: [
        'chrome_beam_split',
        'optic_lattice_barrage',
        'monolith_prism_slam',
        'prism_sweep_arc',
      ],
    },
    3: {
      phase: 3,
      title: 'Phase III: Chrome Convergence',
      hpRatioUpper: ACT3_BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
      hpRatioLower: 0,
      invulnerabilityStepsOnEntry: 96,
      damageMultiplier: 1.52,
      speedMultiplier: 1.32,
      cadenceMultiplier: 0.72,
      addSpawnCount: 3,
      addKind: 'optic_stalker',
      arenaHazard: 'prismatic_laser_grid',
      attackSequence: [
        'dreadnought_overdrive_convergence',
        'optic_lattice_barrage',
        'mirage_scatter_ring',
        'monolith_prism_slam',
      ],
    },
  },
};

/** Resolves the Act III Capstone Boss phase (1, 2, or 3) from current and maximum HP. */
export function resolveAct3BossPhase(hp: number, maxHp: number): Act3BossPhase {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > ACT3_BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 1;
  if (ratio > ACT3_BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 2;
  return 3;
}

export interface Act3BossPhaseTransition {
  readonly previousPhase: Act3BossPhase;
  readonly nextPhase: Act3BossPhase;
  readonly transitioned: boolean;
  readonly invulnerabilitySteps: number;
  readonly addSpawnCount: number;
  readonly addKind: Act3EnemyKind | null;
  readonly arenaHazard: Act3CapstoneArenaHazard;
}

/** Computes deterministic phase transition metadata when damage changes Capstone Boss HP. */
export function evaluateAct3BossPhaseTransition(
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act3BossPhaseTransition {
  const previousPhase = resolveAct3BossPhase(prevHp, maxHp);
  const nextPhase = resolveAct3BossPhase(nextHp, maxHp);
  const transitioned = nextPhase > previousPhase;
  const targetSpec = ACT3_CAPSTONE_BOSS_SPEC.phases[nextPhase];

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

export interface ScaledAct3BossAttackPlan {
  readonly phase: Act3BossPhase;
  readonly patternId: Act3BossPatternId;
  readonly spec: Act3BossAttackSpec;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly damage: number;
}

/** Resolves the deterministic attack pattern and phase-scaled timings for a sequence index. */
export function resolveAct3CapstoneAttack(
  phase: Act3BossPhase,
  sequenceIndex: number,
): ScaledAct3BossAttackPlan {
  const phaseSpec = ACT3_CAPSTONE_BOSS_SPEC.phases[phase];
  const idx = Math.abs(Math.floor(sequenceIndex)) % phaseSpec.attackSequence.length;
  const patternId = phaseSpec.attackSequence[idx] ?? 'chrome_beam_split';
  const spec = ACT3_CAPSTONE_ATTACK_SPECS[patternId];
  const cadence = phaseSpec.cadenceMultiplier;
  const windupSteps =
    spec.shape === 'beam_split'
      ? spec.windupSteps
      : Math.max(ACT3_BOSS_STAT_BOUNDS.minWindupSteps, Math.round(spec.windupSteps * cadence));

  return {
    phase,
    patternId,
    spec,
    windupSteps,
    activeSteps: spec.activeSteps,
    recoverySteps: Math.max(ACT3_BOSS_STAT_BOUNDS.minRecoverySteps, Math.round(spec.recoverySteps * cadence)),
    cooldownSteps: Math.max(ACT3_BOSS_STAT_BOUNDS.minCooldownSteps, Math.round(spec.cooldownSteps * cadence)),
    damage: Math.round(ACT3_CAPSTONE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
  };
}

// ============================================================================
// Capstone Boss Multi-Stage Beam-Split Telegraph State Machine
// ============================================================================

export type Act3BeamSplitStage = 'telegraph' | 'firing' | 'recovery' | 'complete';

export interface Act3ConvergingBeamRay {
  readonly index: 0 | 1 | 2;
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly widthMeters: number;
  readonly damage: number;
}

export interface Act3BeamSplitState {
  readonly stage: Act3BeamSplitStage;
  readonly phase: Act3BossPhase;
  readonly elapsedSteps: number;
  readonly telegraphSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly originX: number;
  readonly originY: number;
  readonly focusX: number;
  readonly focusY: number;
  readonly rangeMeters: number;
  readonly beamWidthMeters: number;
  readonly beamDamage: number;
  readonly emitterSpanMeters: number;
  readonly beams: readonly Act3ConvergingBeamRay[];
}

export interface Act3BeamTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface Act3BeamHitRecord {
  readonly targetId: string;
  readonly damage: number;
  readonly beamIndices: readonly number[];
}

export interface Act3BeamSplitStepResult {
  readonly state: Act3BeamSplitState;
  readonly firedThisStep: boolean;
  readonly hits: readonly Act3BeamHitRecord[];
}

function buildConvergingBeams(
  originX: number,
  originY: number,
  focusX: number,
  focusY: number,
  rangeMeters: number,
  widthMeters: number,
  damage: number,
  emitterSpanMeters: number,
): readonly Act3ConvergingBeamRay[] {
  const dx = focusX - originX;
  const dy = focusY - originY;
  const len = Math.hypot(dx, dy);
  const axisX = len > 1e-6 ? dx / len : 1;
  const axisY = len > 1e-6 ? dy / len : 0;
  const perpX = -axisY;
  const perpY = axisX;

  const targetFocusX = len > 1e-6 ? focusX : originX + rangeMeters * 0.5;
  const targetFocusY = len > 1e-6 ? focusY : originY;

  const offsets: readonly [-1, 0, 1] = [-1, 0, 1];
  return offsets.map((slot, index) => {
    const startX = originX + perpX * slot * emitterSpanMeters;
    const startY = originY + perpY * slot * emitterSpanMeters;
    const beamDx = targetFocusX - startX;
    const beamDy = targetFocusY - startY;
    const beamLen = Math.hypot(beamDx, beamDy);
    const dirX = beamLen > 1e-6 ? beamDx / beamLen : axisX;
    const dirY = beamLen > 1e-6 ? beamDy / beamLen : axisY;
    return {
      index: index as 0 | 1 | 2,
      startX: Number(startX.toFixed(4)),
      startY: Number(startY.toFixed(4)),
      endX: Number((startX + dirX * rangeMeters).toFixed(4)),
      endY: Number((startY + dirY * rangeMeters).toFixed(4)),
      widthMeters,
      damage,
    };
  });
}

function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq <= 1e-9) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / abLenSq));
  const closestX = ax + abx * t;
  const closestY = ay + aby * t;
  return Math.hypot(px - closestX, py - closestY);
}

/** Creates the initial 1.5s (90-step) multi-stage beam-split telegraph state. */
export function createAct3BeamSplitState(input: {
  readonly phase?: Act3BossPhase;
  readonly originX: number;
  readonly originY: number;
  readonly focusX: number;
  readonly focusY: number;
  readonly emitterSpanMeters?: number;
}): Act3BeamSplitState {
  const phase = input.phase ?? 1;
  const spec = ACT3_CAPSTONE_ATTACK_SPECS.chrome_beam_split;
  const phaseSpec = ACT3_CAPSTONE_BOSS_SPEC.phases[phase];
  const beamDamage = Math.round(
    ACT3_CAPSTONE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier,
  );

  return {
    stage: 'telegraph',
    phase,
    elapsedSteps: 0,
    telegraphSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
    activeSteps: spec.activeSteps,
    recoverySteps: spec.recoverySteps,
    originX: input.originX,
    originY: input.originY,
    focusX: input.focusX,
    focusY: input.focusY,
    rangeMeters: spec.rangeMeters,
    beamWidthMeters: spec.widthMeters,
    beamDamage,
    emitterSpanMeters: input.emitterSpanMeters ?? 3.0,
    beams: [],
  };
}

/**
 * Advances the Capstone Boss beam-split attack by one fixed simulation step.
 * After the 1.5s (90-step) telegraph completes, the laser splits into 3 converging
 * beams across the arena floor and damages targets intersected by any beam path.
 */
export function stepAct3BeamSplitState(
  state: Act3BeamSplitState,
  targets: readonly Act3BeamTarget[] = [],
): Act3BeamSplitStepResult {
  if (state.stage === 'complete') {
    return { state, firedThisStep: false, hits: [] };
  }

  const nextElapsed = state.elapsedSteps + 1;

  if (state.stage === 'telegraph') {
    if (nextElapsed < state.telegraphSteps) {
      return {
        state: { ...state, elapsedSteps: nextElapsed },
        firedThisStep: false,
        hits: [],
      };
    }

    const beams = buildConvergingBeams(
      state.originX,
      state.originY,
      state.focusX,
      state.focusY,
      state.rangeMeters,
      state.beamWidthMeters,
      state.beamDamage,
      state.emitterSpanMeters,
    );

    const hits = evaluateConvergingBeamHits(beams, targets);
    const nextState: Act3BeamSplitState = {
      ...state,
      stage: 'firing',
      elapsedSteps: nextElapsed,
      beams,
    };
    return { state: nextState, firedThisStep: true, hits };
  }

  if (state.stage === 'firing') {
    const firingEnd = state.telegraphSteps + state.activeSteps;
    if (nextElapsed < firingEnd) {
      const hits = evaluateConvergingBeamHits(state.beams, targets);
      return {
        state: { ...state, elapsedSteps: nextElapsed },
        firedThisStep: false,
        hits,
      };
    }
    return {
      state: { ...state, stage: 'recovery', elapsedSteps: nextElapsed, beams: [] },
      firedThisStep: false,
      hits: [],
    };
  }

  const recoveryEnd = state.telegraphSteps + state.activeSteps + state.recoverySteps;
  const nextStage: Act3BeamSplitStage = nextElapsed >= recoveryEnd ? 'complete' : 'recovery';
  return {
    state: { ...state, stage: nextStage, elapsedSteps: nextElapsed, beams: [] },
    firedThisStep: false,
    hits: [],
  };
}

function evaluateConvergingBeamHits(
  beams: readonly Act3ConvergingBeamRay[],
  targets: readonly Act3BeamTarget[],
): readonly Act3BeamHitRecord[] {
  const hits: Act3BeamHitRecord[] = [];
  for (const target of targets) {
    const beamIndices: number[] = [];
    for (const beam of beams) {
      const dist = pointToSegmentDistance(target.x, target.y, beam.startX, beam.startY, beam.endX, beam.endY);
      if (dist <= beam.widthMeters * 0.5 + target.radius) {
        beamIndices.push(beam.index);
      }
    }
    if (beamIndices.length > 0) {
      const firstBeam = beams[beamIndices[0] ?? 0];
      hits.push({
        targetId: target.id,
        damage: firstBeam ? firstBeam.damage : 0,
        beamIndices,
      });
    }
  }
  return hits;
}

// ============================================================================
// Tier 4-5 Reward Drop Metadata (Gallery & Optic Mirage)
// ============================================================================

export type Act3RewardProfileId = 'act3_common' | 'act3_elite' | 'act3_zone_boss' | 'act3_capstone_boss';

export interface Act3RelicMeta {
  readonly id: string;
  readonly name: string;
  readonly slot: 'weapon' | 'chest' | 'head' | 'lanyard';
  readonly tier: 4 | 5;
  readonly sourceBossId: Act3ZoneBossId | Act3CapstoneBossId;
  readonly summary: string;
}

export const ACT3_RELIC_CATALOG: readonly Act3RelicMeta[] = [
  {
    id: 'uv_choreographer_prism',
    name: 'Ultraviolet Stage Prism',
    slot: 'lanyard',
    tier: 4,
    sourceBossId: 'ultraviolet_choreographer',
    summary: 'Splits critical pulse ticks into refracted UV echoes across nearby targets.',
  },
  {
    id: 'triptych_monolith_plate',
    name: 'Three-Panel Barrier Plate',
    slot: 'chest',
    tier: 4,
    sourceBossId: 'three_panel_warden',
    summary: 'Projects a polarized front shield plane that absorbs initial burst damage.',
  },
  {
    id: 'ruby_chevron_optics',
    name: 'Ruby Chevron Refractive Visor',
    slot: 'head',
    tier: 4,
    sourceBossId: 'ruby_chevron_prime',
    summary: 'Highlights split-beam convergence lines and amplifies shock buildup.',
  },
  {
    id: 'chrome_dreadnought_splitter',
    name: 'Chrome Dreadnought Splitter',
    slot: 'weapon',
    tier: 5,
    sourceBossId: 'chrome_dreadnought',
    summary: "Director's Cut optic pole-cannon firing three converging refractive beams.",
  },
] as const;

export interface Act3RewardDropProfile {
  readonly id: Act3RewardProfileId;
  readonly minItemTier: Tier;
  readonly maxItemTier: Tier;
  readonly guaranteedItemCount: number;
  readonly bonusItemChance: number;
  readonly guaranteedTier5Count: number;
  readonly tierWeights: Readonly<Partial<Record<Tier, number>>>;
  readonly scripMin: number;
  readonly scripMax: number;
  readonly tapeMin: number;
  readonly tapeMax: number;
  readonly redactionChance: number;
  readonly relicPoolIds: readonly string[];
}

export const ACT3_REWARD_DROP_BOUNDS = {
  minTier: 3 as Tier,
  maxTier: 5 as Tier,
  maxGuaranteedItems: 5,
  maxScrip: 750,
  maxTape: 60,
} as const;

export const ACT3_REWARD_PROFILES: Readonly<Record<Act3RewardProfileId, Act3RewardDropProfile>> = {
  act3_common: {
    id: 'act3_common',
    minItemTier: 3,
    maxItemTier: 4,
    guaranteedItemCount: 0,
    bonusItemChance: 0.34,
    guaranteedTier5Count: 0,
    tierWeights: { 3: 65, 4: 35 },
    scripMin: 20,
    scripMax: 44,
    tapeMin: 2,
    tapeMax: 5,
    redactionChance: 0.06,
    relicPoolIds: [],
  },
  act3_elite: {
    id: 'act3_elite',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 1,
    bonusItemChance: 0.5,
    guaranteedTier5Count: 0,
    tierWeights: { 4: 80, 5: 20 },
    scripMin: 68,
    scripMax: 128,
    tapeMin: 6,
    tapeMax: 14,
    redactionChance: 0.24,
    relicPoolIds: ['uv_choreographer_prism', 'triptych_monolith_plate', 'ruby_chevron_optics'],
  },
  act3_zone_boss: {
    id: 'act3_zone_boss',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 2,
    bonusItemChance: 0.72,
    guaranteedTier5Count: 0,
    tierWeights: { 4: 65, 5: 35 },
    scripMin: 175,
    scripMax: 290,
    tapeMin: 15,
    tapeMax: 28,
    redactionChance: 0.5,
    relicPoolIds: ['uv_choreographer_prism', 'triptych_monolith_plate', 'ruby_chevron_optics'],
  },
  act3_capstone_boss: {
    id: 'act3_capstone_boss',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 3,
    bonusItemChance: 1.0,
    guaranteedTier5Count: 1,
    tierWeights: { 4: 40, 5: 60 },
    scripMin: 340,
    scripMax: 560,
    tapeMin: 26,
    tapeMax: 46,
    redactionChance: 0.85,
    relicPoolIds: [
      'chrome_dreadnought_splitter',
      'uv_choreographer_prism',
      'triptych_monolith_plate',
      'ruby_chevron_optics',
    ],
  },
};

export interface Act3RolledItemMeta {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Act3RolledRewardMetadata {
  readonly profileId: Act3RewardProfileId;
  readonly seed: number;
  readonly items: readonly Act3RolledItemMeta[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/** Deterministically rolls Act III Tier 4-5 reward metadata for a given profile and seed. */
export function rollAct3RewardDrop(
  profileId: Act3RewardProfileId,
  seed: number,
  options: { bossId?: Act3ZoneBossId | Act3CapstoneBossId } = {},
): Act3RolledRewardMetadata {
  const profile = ACT3_REWARD_PROFILES[profileId];
  const rng = createRng(deriveSeed(seed, `act3_reward:${profileId}:${options.bossId ?? 'default'}`));

  const weightedTiers = (Object.entries(profile.tierWeights) as [string, number | undefined][])
    .filter((entry): entry is [string, number] => (entry[1] ?? 0) > 0)
    .map(([tierStr, weight]) => ({ tier: Number(tierStr) as Tier, weight }));

  const pickTier = (): Tier => rng.weighted(weightedTiers, (entry) => entry.weight).tier;
  const pickRelic = (tier: Tier): string | null => {
    if (tier < 4) return null;
    if (options.bossId) {
      const bossRelic = ACT3_RELIC_CATALOG.find(
        (relic) => relic.sourceBossId === options.bossId && (tier === 5 ? relic.tier === 5 : true),
      );
      if (bossRelic) return bossRelic.id;
    }
    const matching = ACT3_RELIC_CATALOG.filter(
      (relic) => relic.tier === tier && profile.relicPoolIds.includes(relic.id),
    );
    if (matching.length > 0) return rng.pick(matching).id;
    if (profile.relicPoolIds.length === 0) return null;
    return rng.pick(profile.relicPoolIds);
  };

  const items: Act3RolledItemMeta[] = [];
  for (let i = 0; i < profile.guaranteedTier5Count; i++) {
    items.push({ tier: 5, relicId: pickRelic(5) });
  }

  const remainingGuaranteed = Math.max(0, profile.guaranteedItemCount - profile.guaranteedTier5Count);
  for (let i = 0; i < remainingGuaranteed; i++) {
    const tier = pickTier();
    items.push({ tier, relicId: pickRelic(tier) });
  }

  if (rng.chance(profile.bonusItemChance)) {
    const tier = pickTier();
    items.push({ tier, relicId: pickRelic(tier) });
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

// ============================================================================
// Deterministic 1/60s Act III Encounter Step Harness
// ============================================================================

export interface Act3SimEnemyEntity {
  readonly id: string;
  readonly kind: Act3EnemyKind;
  readonly x: number;
  readonly y: number;
  readonly facingRad: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly shield: number;
  readonly speed: number;
  readonly damage: number;
  readonly armor: number;
  readonly radius: number;
  readonly affixId: Act3AffixId | null;
  readonly cloaked: boolean;
  readonly barrierDeployed: boolean;
  readonly attackTimerSteps: number;
}

export interface Act3SimZoneBossState {
  readonly id: Act3ZoneBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly stage: Act3ZoneBossRefractionStage;
  readonly invulnerabilitySteps: number;
  readonly summonTotal: number;
}

export interface Act3SimCapstoneBossState {
  readonly id: Act3CapstoneBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly phase: Act3BossPhase;
  readonly invulnerabilitySteps: number;
  readonly sequenceIndex: number;
  readonly telegraphTimerSteps: number;
  readonly beamSplit: Act3BeamSplitState;
}

export interface Act3EncounterSimState {
  readonly seed: number;
  readonly stepCount: number;
  readonly player: {
    readonly x: number;
    readonly y: number;
    readonly hp: number;
    readonly maxHp: number;
    readonly radius: number;
    readonly vulnerabilitySteps: number;
  };
  readonly enemies: readonly Act3SimEnemyEntity[];
  readonly barriers: readonly Act3MonolithBarrierField[];
  readonly zoneBoss: Act3SimZoneBossState;
  readonly capstoneBoss: Act3SimCapstoneBossState;
}

export interface Act3EncounterSimInput {
  readonly moveX: number;
  readonly moveY: number;
  readonly fire: boolean;
}

/** Creates a deterministic Act III Gallery & Optic simulation state for a given seed. */
export function createAct3EncounterSim(seed: number): Act3EncounterSimState {
  const rng = createRng(deriveSeed(seed, 'act3_encounter_init'));
  const eliteAffix = rollAct3EliteAffix(seed, 'bloom_gallery');

  const enemies: Act3SimEnemyEntity[] = ACT3_ENEMY_KINDS.map((kind, idx) => {
    const isElite = idx === 0;
    const stats = computeAct3EnemyStats(kind, {
      elite: isElite,
      affix: isElite ? eliteAffix.id : null,
      level: 1,
    });
    const angle = (idx * TAU) / ACT3_ENEMY_KINDS.length + rng.range(-0.2, 0.2);
    const dist = 5.5 + idx * 1.1;
    const def = ACT3_ENEMY_ROSTER[kind];
    return {
      id: `${kind}_${idx}`,
      kind,
      x: Number((Math.cos(angle) * dist).toFixed(4)),
      y: Number((Math.sin(angle) * dist).toFixed(4)),
      facingRad: normalizeAngleRad(angle + Math.PI),
      hp: stats.hp,
      maxHp: stats.hp,
      shield: stats.shield,
      speed: stats.speed,
      damage: stats.damage,
      armor: stats.armor,
      radius: stats.radius,
      affixId: isElite ? eliteAffix.id : null,
      cloaked: kind === 'optic_stalker',
      barrierDeployed: false,
      attackTimerSteps: def.telegraphSteps,
    };
  });

  const zoneBossSpec = ACT3_ZONE_BOSS_SPECS.ultraviolet_choreographer;
  const capstoneSpec = ACT3_CAPSTONE_BOSS_SPEC;

  return {
    seed,
    stepCount: 0,
    player: {
      x: 0,
      y: 0,
      hp: 400,
      maxHp: 400,
      radius: 0.45,
      vulnerabilitySteps: 0,
    },
    enemies,
    barriers: [],
    zoneBoss: {
      id: zoneBossSpec.id,
      x: 9,
      y: -3,
      hp: zoneBossSpec.maxHp,
      maxHp: zoneBossSpec.maxHp,
      stage: 0,
      invulnerabilitySteps: 0,
      summonTotal: 0,
    },
    capstoneBoss: {
      id: capstoneSpec.id,
      x: 12,
      y: 0,
      hp: capstoneSpec.maxHp,
      maxHp: capstoneSpec.maxHp,
      phase: 1,
      invulnerabilitySteps: 0,
      sequenceIndex: 0,
      telegraphTimerSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
      beamSplit: createAct3BeamSplitState({
        phase: 1,
        originX: 12,
        originY: 0,
        focusX: 0,
        focusY: 0,
      }),
    },
  };
}

/**
 * Advances the deterministic Act III Gallery & Optic encounter by one fixed simulation step (1/60s).
 */
export function stepAct3EncounterSim(
  state: Act3EncounterSimState,
  input: Act3EncounterSimInput,
  dt: number = ACT3_STEP_SECONDS,
): Act3EncounterSimState {
  const nextStep = state.stepCount + 1;
  const moveMag = Math.hypot(input.moveX, input.moveY);
  const moveNx = moveMag > 1e-6 ? input.moveX / moveMag : 0;
  const moveNy = moveMag > 1e-6 ? input.moveY / moveMag : 0;
  const playerSpeed = 5.0;

  const playerX = Number((state.player.x + moveNx * playerSpeed * dt).toFixed(4));
  const playerY = Number((state.player.y + moveNy * playerSpeed * dt).toFixed(4));
  let playerHp = state.player.hp;
  let vulnerabilitySteps = Math.max(0, state.player.vulnerabilitySteps - 1);

  const barriers: Act3MonolithBarrierField[] = state.barriers
    .map((b) => ({ ...b, remainingSteps: b.remainingSteps - 1 }))
    .filter((b) => b.remainingSteps > 0 && b.hp > 0);

  const enemies: Act3SimEnemyEntity[] = [];
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = playerX - enemy.x;
    const dy = playerY - enemy.y;
    const dist = Math.hypot(dx, dy);
    const dirX = dist > 1e-6 ? dx / dist : 1;
    const dirY = dist > 1e-6 ? dy / dist : 0;
    const facingRad = normalizeAngleRad(Math.atan2(dirY, dirX));
    const def = ACT3_ENEMY_ROSTER[enemy.kind];

    let nextX = enemy.x;
    let nextY = enemy.y;
    if (def.role === 'melee' && dist > def.attackRange * 0.85) {
      nextX = Number((enemy.x + dirX * enemy.speed * dt).toFixed(4));
      nextY = Number((enemy.y + dirY * enemy.speed * dt).toFixed(4));
    } else if (def.role === 'ranged' && dist < def.keepMin) {
      nextX = Number((enemy.x - dirX * enemy.speed * dt).toFixed(4));
      nextY = Number((enemy.y - dirY * enemy.speed * dt).toFixed(4));
    } else if (def.role === 'ranged' && dist > def.keepMax) {
      nextX = Number((enemy.x + dirX * enemy.speed * dt).toFixed(4));
      nextY = Number((enemy.y + dirY * enemy.speed * dt).toFixed(4));
    }

    let nextHp = enemy.hp;
    let nextShield = enemy.shield;
    let nextCloaked = enemy.cloaked;
    let nextBarrierDeployed = enemy.barrierDeployed;
    let nextTimer = enemy.attackTimerSteps - 1;

    if (input.fire) {
      const affix = enemy.affixId ? ACT3_AFFIX_DEFS[enemy.affixId] : null;
      const incomingTravelAngle = normalizeAngleRad(facingRad + Math.PI);
      const deflected =
        enemy.kind === 'refractive_sentinel'
          ? evaluateAct3SentinelDeflection({
              sentinelFacingRad: facingRad,
              projectileTravelAngleRad: incomingTravelAngle,
              projectileDamage: 18,
            }).deflected
          : false;

      if (!deflected) {
        const hit = applyAct3OpticMitigation({
          hp: nextHp,
          shield: nextShield,
          rawDamage: 18,
          armor: enemy.armor,
          affix,
          stepIndex: nextStep,
        });
        nextHp = hit.nextHp;
        nextShield = hit.nextShield;
      }
    }

    if (enemy.kind === 'optic_stalker' && nextCloaked && dist <= def.attackRange) {
      const ambush = resolveAct3OpticStalkerAmbush({
        cloaked: nextCloaked,
        distanceToTarget: dist,
        baseDamage: enemy.damage,
      });
      if (ambush.ambushed) {
        nextCloaked = ambush.nextCloaked;
        vulnerabilitySteps = Math.max(vulnerabilitySteps, ambush.vulnerabilityDurationSteps);
        playerHp = Math.max(0, playerHp - Math.round(ambush.burstDamage * 0.25));
      }
    }

    if (enemy.kind === 'monolith_warden' && !nextBarrierDeployed) {
      const decision = evaluateAct3MonolithBarrier({
        hp: nextHp,
        maxHp: enemy.maxHp,
        barrierActive: false,
        cooldownRemainingSteps: 0,
        wardenX: nextX,
        wardenY: nextY,
        facingRad,
      });
      if (decision.shouldDeploy && decision.barrier) {
        nextBarrierDeployed = true;
        barriers.push(decision.barrier);
      }
    }

    if (nextTimer <= 0) {
      nextTimer = def.attackCooldown;
    }

    enemies.push({
      ...enemy,
      x: nextX,
      y: nextY,
      facingRad,
      hp: nextHp,
      shield: nextShield,
      cloaked: nextCloaked,
      barrierDeployed: nextBarrierDeployed,
      attackTimerSteps: nextTimer,
    });
  }

  // Advance Zone Boss HP under player fire and handle 75/50/25% refraction transitions
  let zoneBossInvuln = Math.max(0, state.zoneBoss.invulnerabilitySteps - 1);
  let zoneBossHp = state.zoneBoss.hp;
  if (input.fire && zoneBossInvuln <= 0 && zoneBossHp > 0) {
    zoneBossHp = Math.max(0, zoneBossHp - 14);
  }
  const zoneTrans = evaluateAct3ZoneBossRefractionTransition(
    state.zoneBoss.id,
    state.zoneBoss.hp,
    zoneBossHp,
    state.zoneBoss.maxHp,
  );
  if (zoneTrans.transitioned) {
    zoneBossInvuln = zoneTrans.invulnerabilitySteps;
  }

  // Advance Capstone Boss 3-phase and multi-stage beam-split telegraph
  let capInvuln = Math.max(0, state.capstoneBoss.invulnerabilitySteps - 1);
  let capHp = state.capstoneBoss.hp;
  if (input.fire && capInvuln <= 0 && capHp > 0) {
    capHp = Math.max(0, capHp - 18);
  }
  const capTrans = evaluateAct3BossPhaseTransition(state.capstoneBoss.hp, capHp, state.capstoneBoss.maxHp);
  if (capTrans.transitioned) {
    capInvuln = capTrans.invulnerabilitySteps;
  }

  const beamStep = stepAct3BeamSplitState(state.capstoneBoss.beamSplit, [
    { id: 'player', x: playerX, y: playerY, radius: state.player.radius },
  ]);
  for (const hit of beamStep.hits) {
    if (hit.targetId === 'player' && beamStep.firedThisStep) {
      playerHp = Math.max(0, playerHp - Math.round(hit.damage * 0.35));
    }
  }

  let nextBeamSplit = beamStep.state;
  let nextSeq = state.capstoneBoss.sequenceIndex;
  if (nextBeamSplit.stage === 'complete') {
    nextSeq += 1;
    nextBeamSplit = createAct3BeamSplitState({
      phase: capTrans.nextPhase,
      originX: state.capstoneBoss.x,
      originY: state.capstoneBoss.y,
      focusX: playerX,
      focusY: playerY,
    });
  }

  const telegraphTimerSteps =
    nextBeamSplit.stage === 'telegraph'
      ? Math.max(0, nextBeamSplit.telegraphSteps - nextBeamSplit.elapsedSteps)
      : 0;

  return {
    seed: state.seed,
    stepCount: nextStep,
    player: {
      x: playerX,
      y: playerY,
      hp: playerHp,
      maxHp: state.player.maxHp,
      radius: state.player.radius,
      vulnerabilitySteps,
    },
    enemies,
    barriers,
    zoneBoss: {
      ...state.zoneBoss,
      hp: zoneBossHp,
      stage: zoneTrans.nextStage,
      invulnerabilitySteps: zoneBossInvuln,
      summonTotal: state.zoneBoss.summonTotal + zoneTrans.summonCount,
    },
    capstoneBoss: {
      ...state.capstoneBoss,
      hp: capHp,
      phase: capTrans.nextPhase,
      invulnerabilitySteps: capInvuln,
      sequenceIndex: nextSeq,
      telegraphTimerSteps,
      beamSplit: nextBeamSplit,
    },
  };
}
