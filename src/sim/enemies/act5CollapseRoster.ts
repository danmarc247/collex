/**
 * Pure simulation Act V (Signal Collapse & Wet Room Finale) Enemy Roster,
 * Paradox/Collapse Affixes, Zone & Finale Capstone Boss Multi-Phase Choreography,
 * and Friction-Gated Tier 5-6 Paradox Reward Drop Metadata.
 *
 * Zero rendering imports, zero DOM access, zero wall-clock time or unseeded randomness.
 */

import type { StatKey, Tier } from '../items/types';
import { createRng, deriveSeed } from '../rng';
import type { AilmentKind, EnemyCombatRole, EnemyTacticalRole } from './roster';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const ACT5_STEP_SECONDS = 1 / 60;
export const ACT5_TEMPORAL_DISTORTION_DURATION_STEPS = 60;
export const ACT5_SINGULARITY_COUNTDOWN_STEPS = 300;

export const ACT5_ENEMY_KINDS = ['synaptic_weaver', 'astrolabe_arbiter', 'void_fracture_hound'] as const;
export type Act5EnemyKind = (typeof ACT5_ENEMY_KINDS)[number];

export type Act5EnemyMechanicProfile =
  | {
      readonly kind: 'synaptic_tether';
      readonly blinkTriggerDistanceMeters: number;
      readonly blinkLandingDistanceMeters: number;
      readonly blinkCooldownSteps: number;
      readonly tetherRangeMeters: number;
      readonly anomalyBuildupPerHit: number;
      readonly anomalyBuildupPerStep: number;
      readonly anomalyMaxStacks: number;
      readonly anomalyThreshold: number;
    }
  | {
      readonly kind: 'astrolabe_aegis';
      readonly kineticShieldMax: number;
      readonly shieldRegenDelaySteps: number;
      readonly shieldRegenPerStep: number;
      readonly barrageProjectileCount: number;
      readonly barrageProjectileSpeed: number;
      readonly barrageDamageMult: number;
    }
  | {
      readonly kind: 'void_pounce_distortion';
      readonly pounceRangeMeters: number;
      readonly pounceMinDistanceMeters: number;
      readonly pounceCooldownSteps: number;
      readonly pounceDamageMult: number;
      readonly distortionRadiusMeters: number;
      readonly distortionDurationSteps: number;
      readonly distortionSlowPct: number;
    };

export interface Act5EnemyArchetypeDef {
  readonly id: Act5EnemyKind;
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
  readonly rewardProfileId: Act5RewardProfileId;
  readonly mechanic: Act5EnemyMechanicProfile;
}

/** Upper and lower sanity bounds for Act V Signal Collapse enemy stats. */
export const ACT5_ENEMY_STAT_BOUNDS = {
  minHp: 80,
  maxHp: 3200,
  minSpeed: 1.5,
  maxSpeed: 16,
  minDamage: 14,
  maxDamage: 320,
  minArmor: 0,
  maxArmor: 85,
  minRange: 1.2,
  maxRange: 30,
  minTelegraphSteps: 12,
  minRangedTelegraphSteps: 30,
  maxTelegraphSteps: 120,
  minAggroRadius: 10,
  maxAggroRadius: 36,
  minCooldown: 15,
  maxCooldown: 240,
  minRadius: 0.3,
  maxRadius: 2.2,
} as const;

export const ACT5_ENEMY_ROSTER: Readonly<Record<Act5EnemyKind, Act5EnemyArchetypeDef>> = {
  synaptic_weaver: {
    id: 'synaptic_weaver',
    name: 'Synaptic Weaver',
    role: 'ranged',
    tacticalRole: 'skirmisher',
    hp: 210,
    damage: 34,
    armor: 8,
    speed: 4.1,
    radius: 0.5,
    attackRange: 14.5,
    attackCooldown: 68,
    telegraphSteps: 32,
    aggroRadius: 18,
    knockback: 0.5,
    flying: true,
    keepMin: 4.5,
    keepMax: 9.5,
    projectileSpeed: 17.5,
    projectileRadius: 0.3,
    silhouette: 'synaptic_filament_weaver',
    baseColor: '#7a3cff',
    rewardProfileId: 'act5_common',
    mechanic: {
      kind: 'synaptic_tether',
      blinkTriggerDistanceMeters: 10.0,
      blinkLandingDistanceMeters: 6.2,
      blinkCooldownSteps: 120,
      tetherRangeMeters: 11.5,
      anomalyBuildupPerHit: 24,
      anomalyBuildupPerStep: 0.65,
      anomalyMaxStacks: 5,
      anomalyThreshold: 100,
    },
  },
  astrolabe_arbiter: {
    id: 'astrolabe_arbiter',
    name: 'Astrolabe Arbiter',
    role: 'ranged',
    tacticalRole: 'artillery',
    hp: 340,
    damage: 42,
    armor: 18,
    speed: 2.7,
    radius: 0.68,
    attackRange: 15.0,
    attackCooldown: 82,
    telegraphSteps: 38,
    aggroRadius: 19,
    knockback: 1.1,
    flying: true,
    keepMin: 5.5,
    keepMax: 11.5,
    projectileSpeed: 15.5,
    projectileRadius: 0.36,
    silhouette: 'gimbal_astrolabe_arbiter',
    baseColor: '#18e0d0',
    rewardProfileId: 'act5_common',
    mechanic: {
      kind: 'astrolabe_aegis',
      kineticShieldMax: 240,
      shieldRegenDelaySteps: 210,
      shieldRegenPerStep: 0.75,
      barrageProjectileCount: 8,
      barrageProjectileSpeed: 14.0,
      barrageDamageMult: 0.85,
    },
  },
  void_fracture_hound: {
    id: 'void_fracture_hound',
    name: 'Void Fracture Hound',
    role: 'melee',
    tacticalRole: 'flanker',
    hp: 175,
    damage: 38,
    armor: 6,
    speed: 7.4,
    radius: 0.46,
    attackRange: 5.8,
    attackCooldown: 44,
    telegraphSteps: 18,
    aggroRadius: 20,
    knockback: 1.2,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'fractured_void_quadruped',
    baseColor: '#ff2e88',
    rewardProfileId: 'act5_common',
    mechanic: {
      kind: 'void_pounce_distortion',
      pounceRangeMeters: 5.8,
      pounceMinDistanceMeters: 2.0,
      pounceCooldownSteps: 90,
      pounceDamageMult: 1.35,
      distortionRadiusMeters: 3.4,
      distortionDurationSteps: ACT5_TEMPORAL_DISTORTION_DURATION_STEPS,
      distortionSlowPct: 0.45,
    },
  },
};

const ACT5_ENEMY_ALIASES: Readonly<Record<string, Act5EnemyKind>> = {
  synaptic_weaver: 'synaptic_weaver',
  'synaptic weaver': 'synaptic_weaver',
  weaver: 'synaptic_weaver',
  astrolabe_arbiter: 'astrolabe_arbiter',
  'astrolabe arbiter': 'astrolabe_arbiter',
  arbiter: 'astrolabe_arbiter',
  void_fracture_hound: 'void_fracture_hound',
  'void fracture hound': 'void_fracture_hound',
  hound: 'void_fracture_hound',
};

/** Resolves an Act V enemy kind by id or alias case-insensitively. */
export function resolveAct5EnemyKind(key: string): Act5EnemyKind | undefined {
  return ACT5_ENEMY_ALIASES[key.trim().toLowerCase()];
}

/** Wraps an angle in radians into [-PI, PI]. */
export function normalizeAngleRad(angleRad: number): number {
  let a = (angleRad + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

function round4(value: number): number {
  return Number(value.toFixed(4));
}

// ============================================================================
// Pure Archetype Mechanic Evaluators
// ============================================================================

export interface Act5WeaverBlinkTetherInput {
  readonly weaverX: number;
  readonly weaverY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly blinkCooldownRemainingSteps: number;
  readonly currentAnomalyBuildup: number;
  readonly currentAnomalyStacks: number;
  readonly flankSign?: 1 | -1;
}

export interface Act5WeaverBlinkTetherResult {
  readonly blinked: boolean;
  readonly nextX: number;
  readonly nextY: number;
  readonly nextBlinkCooldownSteps: number;
  readonly tetherFired: boolean;
  readonly distanceAfterMove: number;
  readonly anomalyBuildup: number;
  readonly anomalyStacks: number;
  readonly anomalyTriggered: boolean;
}

/**
 * Evaluates Synaptic Weaver teleport blink when distance exceeds threshold,
 * followed by a tether beam that applies stacking anomaly buildup.
 */
export function evaluateAct5WeaverBlinkAndTether(
  input: Act5WeaverBlinkTetherInput,
): Act5WeaverBlinkTetherResult {
  const mech = ACT5_ENEMY_ROSTER.synaptic_weaver.mechanic;
  if (mech.kind !== 'synaptic_tether') {
    throw new Error('synaptic_weaver mechanic mismatch');
  }

  const dx = input.weaverX - input.targetX;
  const dy = input.weaverY - input.targetY;
  const initialDist = Math.hypot(dx, dy);
  const ux = initialDist > 1e-6 ? dx / initialDist : 1;
  const uy = initialDist > 1e-6 ? dy / initialDist : 0;

  let blinked = false;
  let nextX = input.weaverX;
  let nextY = input.weaverY;
  let nextBlinkCooldownSteps = Math.max(0, input.blinkCooldownRemainingSteps);

  if (initialDist > mech.blinkTriggerDistanceMeters && nextBlinkCooldownSteps === 0) {
    blinked = true;
    const flank = input.flankSign ?? 1;
    const baseAngle = Math.atan2(uy, ux);
    const blinkAngle = normalizeAngleRad(baseAngle + flank * 24 * DEG);
    nextX = round4(input.targetX + Math.cos(blinkAngle) * mech.blinkLandingDistanceMeters);
    nextY = round4(input.targetY + Math.sin(blinkAngle) * mech.blinkLandingDistanceMeters);
    nextBlinkCooldownSteps = mech.blinkCooldownSteps;
  }

  const distanceAfterMove = round4(Math.hypot(nextX - input.targetX, nextY - input.targetY));
  const tetherFired = blinked || distanceAfterMove <= mech.tetherRangeMeters;

  let anomalyBuildup = Math.max(0, input.currentAnomalyBuildup);
  let anomalyStacks = Math.max(0, Math.min(mech.anomalyMaxStacks, Math.floor(input.currentAnomalyStacks)));
  let anomalyTriggered = false;

  if (tetherFired) {
    anomalyBuildup = round4(anomalyBuildup + mech.anomalyBuildupPerHit);
    while (anomalyBuildup >= mech.anomalyThreshold) {
      anomalyBuildup = round4(anomalyBuildup - mech.anomalyThreshold);
      anomalyStacks = Math.min(mech.anomalyMaxStacks, anomalyStacks + 1);
      anomalyTriggered = true;
    }
  }

  return {
    blinked,
    nextX,
    nextY,
    nextBlinkCooldownSteps,
    tetherFired,
    distanceAfterMove,
    anomalyBuildup,
    anomalyStacks,
    anomalyTriggered,
  };
}

export interface Act5OrbitalBarrageProjectile {
  readonly index: number;
  readonly angleRad: number;
  readonly speed: number;
  readonly damage: number;
  readonly originX: number;
  readonly originY: number;
}

export interface Act5ArbiterShieldHitInput {
  readonly hp: number;
  readonly shieldHp: number;
  readonly rawDamage: number;
  readonly armor: number;
  readonly arbiterX: number;
  readonly arbiterY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly baseDamage?: number;
}

export interface Act5ArbiterShieldHitResult {
  readonly deflected: boolean;
  readonly shieldDepletedNow: boolean;
  readonly nextShieldHp: number;
  readonly nextHp: number;
  readonly shieldDamage: number;
  readonly hpDamage: number;
  readonly barrageTriggered: boolean;
  readonly barrageProjectiles: readonly Act5OrbitalBarrageProjectile[];
}

/**
 * Evaluates player attack damage against an Astrolabe Arbiter's kinetic shield.
 * Active shielding deflects HP damage until shield depletion, triggering an orbital barrage counter-attack.
 */
export function evaluateAct5ArbiterShieldHit(input: Act5ArbiterShieldHitInput): Act5ArbiterShieldHitResult {
  const mech = ACT5_ENEMY_ROSTER.astrolabe_arbiter.mechanic;
  if (mech.kind !== 'astrolabe_aegis') {
    throw new Error('astrolabe_arbiter mechanic mismatch');
  }

  const incoming = Math.max(0, input.rawDamage);
  const currentShield = Math.max(0, input.shieldHp);
  const currentHp = Math.max(0, input.hp);

  if (incoming <= 0) {
    return {
      deflected: currentShield > 0,
      shieldDepletedNow: false,
      nextShieldHp: currentShield,
      nextHp: currentHp,
      shieldDamage: 0,
      hpDamage: 0,
      barrageTriggered: false,
      barrageProjectiles: [],
    };
  }

  if (currentShield > 0) {
    const shieldDamage = Math.min(currentShield, Math.round(incoming));
    const nextShieldHp = Math.max(0, currentShield - shieldDamage);
    const shieldDepletedNow = nextShieldHp === 0;
    const barrageProjectiles: Act5OrbitalBarrageProjectile[] = [];

    if (shieldDepletedNow) {
      const baseAngle = Math.atan2(input.targetY - input.arbiterY, input.targetX - input.arbiterX);
      const count = mech.barrageProjectileCount;
      const projDamage = Math.max(
        1,
        Math.round((input.baseDamage ?? ACT5_ENEMY_ROSTER.astrolabe_arbiter.damage) * mech.barrageDamageMult),
      );
      for (let i = 0; i < count; i++) {
        barrageProjectiles.push({
          index: i,
          angleRad: normalizeAngleRad(baseAngle + (i * TAU) / count),
          speed: mech.barrageProjectileSpeed,
          damage: projDamage,
          originX: input.arbiterX,
          originY: input.arbiterY,
        });
      }
    }

    return {
      deflected: true,
      shieldDepletedNow,
      nextShieldHp,
      nextHp: currentHp,
      shieldDamage,
      hpDamage: 0,
      barrageTriggered: shieldDepletedNow,
      barrageProjectiles,
    };
  }

  const hpDamage = Math.max(1, Math.round(incoming - Math.max(0, input.armor)));
  return {
    deflected: false,
    shieldDepletedNow: false,
    nextShieldHp: 0,
    nextHp: Math.max(0, currentHp - hpDamage),
    shieldDamage: 0,
    hpDamage,
    barrageTriggered: false,
    barrageProjectiles: [],
  };
}

export interface Act5TemporalDistortionField {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radiusMeters: number;
  readonly remainingSteps: number;
  readonly slowPct: number;
}

export interface Act5HoundPounceInput {
  readonly houndId: string;
  readonly houndX: number;
  readonly houndY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly pounceCooldownRemainingSteps: number;
  readonly baseDamage?: number;
}

export interface Act5HoundPounceResult {
  readonly pounced: boolean;
  readonly nextX: number;
  readonly nextY: number;
  readonly nextPounceCooldownSteps: number;
  readonly pounceDamage: number;
  readonly distortionField: Act5TemporalDistortionField | null;
}

/**
 * Evaluates Void Fracture Hound pounce and spawns a 60-step local temporal distortion field.
 */
export function evaluateAct5HoundPounce(input: Act5HoundPounceInput): Act5HoundPounceResult {
  const def = ACT5_ENEMY_ROSTER.void_fracture_hound;
  const mech = def.mechanic;
  if (mech.kind !== 'void_pounce_distortion') {
    throw new Error('void_fracture_hound mechanic mismatch');
  }

  const dx = input.targetX - input.houndX;
  const dy = input.targetY - input.houndY;
  const dist = Math.hypot(dx, dy);
  const cooldown = Math.max(0, input.pounceCooldownRemainingSteps);

  if (cooldown > 0 || dist > mech.pounceRangeMeters || dist < mech.pounceMinDistanceMeters) {
    return {
      pounced: false,
      nextX: input.houndX,
      nextY: input.houndY,
      nextPounceCooldownSteps: cooldown,
      pounceDamage: 0,
      distortionField: null,
    };
  }

  const dirX = dist > 1e-6 ? dx / dist : 1;
  const dirY = dist > 1e-6 ? dy / dist : 0;
  const landingOffset = 0.75;
  const nextX = round4(input.targetX - dirX * landingOffset);
  const nextY = round4(input.targetY - dirY * landingOffset);

  return {
    pounced: true,
    nextX,
    nextY,
    nextPounceCooldownSteps: mech.pounceCooldownSteps,
    pounceDamage: Math.max(1, Math.round((input.baseDamage ?? def.damage) * mech.pounceDamageMult)),
    distortionField: {
      id: `${input.houndId}_distortion`,
      x: round4(input.targetX),
      y: round4(input.targetY),
      radiusMeters: mech.distortionRadiusMeters,
      remainingSteps: mech.distortionDurationSteps,
      slowPct: mech.distortionSlowPct,
    },
  };
}

/** Computes effective player movement speed after applying active local temporal distortion fields. */
export function computeAct5PlayerSpeedWithDistortion(
  baseSpeed: number,
  playerX: number,
  playerY: number,
  fields: readonly Act5TemporalDistortionField[],
): { readonly effectiveSpeed: number; readonly slowPct: number; readonly slowed: boolean } {
  let maxSlow = 0;
  for (const field of fields) {
    if (field.remainingSteps <= 0) continue;
    const dist = Math.hypot(playerX - field.x, playerY - field.y);
    if (dist <= field.radiusMeters) {
      maxSlow = Math.max(maxSlow, Math.min(0.85, Math.max(0, field.slowPct)));
    }
  }
  return {
    effectiveSpeed: round4(baseSpeed * (1 - maxSlow)),
    slowPct: maxSlow,
    slowed: maxSlow > 0,
  };
}

/** Advances all active temporal distortion fields by one fixed simulation step (1/60s). */
export function stepAct5TemporalDistortionFields(
  fields: readonly Act5TemporalDistortionField[],
): readonly Act5TemporalDistortionField[] {
  return fields
    .map((field) => ({ ...field, remainingSteps: field.remainingSteps - 1 }))
    .filter((field) => field.remainingSteps > 0);
}

// ============================================================================
// Act V Paradox / Collapse Rare Affix Packs
// ============================================================================

export const ACT5_AFFIX_IDS = [
  'paradox_tethered',
  'astrolabe_bastion',
  'temporal_fracture',
  'synaptic_overload',
  'void_echo',
  'collapse_catalyst',
] as const;
export type Act5AffixId = (typeof ACT5_AFFIX_IDS)[number];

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

const ACT5_AFFIX_ALIASES: Readonly<Record<string, Act5AffixId>> = {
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

/** Resolves an Act V affix id, display name, or alias case-insensitively. */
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

export interface ComputedAct5EnemyStats {
  readonly hp: number;
  readonly shield: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly elite: boolean;
  readonly affix: Act5AffixDef | null;
}

/** Computes effective Act V stats for an enemy archetype with optional elite/affix modifiers. */
export function computeAct5EnemyStats(
  kind: Act5EnemyKind,
  options: { elite?: boolean; affix?: string | null; level?: number } = {},
): ComputedAct5EnemyStats {
  const base = ACT5_ENEMY_ROSTER[kind];
  const level = Math.max(1, options.level ?? 1);
  const levelScale = 1 + 0.18 * (level - 1);
  const resolvedAffix = options.affix ? (resolveAct5Affix(options.affix) ?? null) : null;
  const elite = Boolean(options.elite || resolvedAffix !== null);

  const hpMult = resolvedAffix ? resolvedAffix.hpMult : elite ? ACT5_ELITE_STAT_MULTIPLIERS.hp : 1;
  const damageMult = resolvedAffix
    ? resolvedAffix.damageMult
    : elite
      ? ACT5_ELITE_STAT_MULTIPLIERS.damage
      : 1;
  const radiusMult = resolvedAffix
    ? resolvedAffix.radiusMult
    : elite
      ? ACT5_ELITE_STAT_MULTIPLIERS.radius
      : 1;
  const speedMult = resolvedAffix ? resolvedAffix.speedMult : 1;
  const armorBonus = resolvedAffix ? resolvedAffix.armorBonus : 0;

  const hp = Math.round(base.hp * levelScale * hpMult);
  const baseMechanicShield =
    base.mechanic.kind === 'astrolabe_aegis'
      ? Math.round(base.mechanic.kineticShieldMax * levelScale * (elite ? 1.5 : 1))
      : 0;
  const affixShield =
    resolvedAffix && resolvedAffix.shieldRatio > 0 ? Math.round(hp * resolvedAffix.shieldRatio) : 0;

  return {
    hp,
    shield: baseMechanicShield + affixShield,
    damage: Math.round(base.damage * levelScale * damageMult),
    armor: base.armor + armorBonus,
    speed: Number((base.speed * speedMult).toFixed(3)),
    radius: Number((base.radius * radiusMult).toFixed(3)),
    elite,
    affix: resolvedAffix,
  };
}

// ============================================================================
// Act V Zone Bosses & Wet Room Finale Capstone Boss Choreography
// ============================================================================

export const ACT5_ZONE_BOSS_IDS = ['splintered_weaver', 'celestial_parallax', 'cortex_node_zero'] as const;
export type Act5ZoneBossId = (typeof ACT5_ZONE_BOSS_IDS)[number];

export const ACT5_FINALE_BOSS_ID = 'wet_room_interlocutor' as const;
export type Act5FinaleBossId = typeof ACT5_FINALE_BOSS_ID;

/**
 * Wet Room Capstone Boss phase transitions:
 * - Phase 0: Opening engagement (> 75% HP)
 * - Phase 1: Containment breach & resonance shockwaves (<= 75% and > 40% HP)
 * - Phase 2: Dimensional folding, void hound summons & laser sweeps (<= 40% and > 0% HP)
 * - Phase 3: Terminal core singularity exposure (0% HP, 300-step countdown phase)
 */
export type Act5FinaleBossPhase = 0 | 1 | 2 | 3;

export const ACT5_FINALE_PHASE_THRESHOLDS = {
  phase1BreachRatio: 0.75,
  phase2FoldRatio: 0.4,
  phase3TerminalRatio: 0,
} as const;

export type Act5FinaleBossPatternId =
  | 'wet_room_tide_cleave'
  | 'resonance_shockwave_ring'
  | 'dimensional_fold_laser_sweep'
  | 'void_pack_summon_surge'
  | 'singularity_core_overload';

export type Act5FinaleTelegraphShape = 'arc' | 'shockwave_ring' | 'sweeping_laser' | 'summon' | 'singularity';

export interface Act5FinaleAttackSpec {
  readonly id: Act5FinaleBossPatternId;
  readonly callout: string;
  readonly shape: Act5FinaleTelegraphShape;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly rangeMeters: number;
  readonly innerRadiusMeters: number;
  readonly ringThicknessMeters: number;
  readonly requiresJump: boolean;
  readonly arcRad: number;
  readonly beamWidthMeters: number;
  readonly beamCount: number;
  readonly damageMult: number;
  readonly knockbackMeters: number;
}

export type Act5FinaleArenaHazard =
  'wet_floor_conduction' | 'resonance_shockwaves' | 'dimensional_folding_lasers' | 'singularity_overload';

export interface Act5FinalePhaseSpec {
  readonly phase: Act5FinaleBossPhase;
  readonly title: string;
  readonly hpRatioUpper: number;
  readonly hpRatioLower: number;
  readonly invulnerabilityStepsOnEntry: number;
  readonly damageMultiplier: number;
  readonly speedMultiplier: number;
  readonly cadenceMultiplier: number;
  readonly addSpawnCount: number;
  readonly addKind: Act5EnemyKind | null;
  readonly arenaHazard: Act5FinaleArenaHazard;
  readonly singularityCountdownSteps: number;
  readonly attackSequence: readonly Act5FinaleBossPatternId[];
}

export interface Act5ZoneBossSpec {
  readonly id: Act5ZoneBossId;
  readonly name: string;
  readonly tilesetId: 'splintered_web' | 'astrolabe_abyss' | 'synaptic_cortex';
  readonly bossArchetype: 'masked_wraith';
  readonly maxHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly summonKind: Act5EnemyKind;
  readonly summonCount: number;
  readonly patterns: readonly Act5FinaleBossPatternId[];
  readonly rewardProfileId: 'act5_zone_boss';
}

export interface Act5FinaleBossSpec {
  readonly id: Act5FinaleBossId;
  readonly name: string;
  readonly title: string;
  readonly tilesetId: 'wet_room_finale';
  readonly bossArchetype: 'pale_sovereign';
  readonly maxHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly arenaRadiusMeters: number;
  readonly singularityCountdownSteps: number;
  readonly rewardProfileId: 'act5_finale_boss';
  readonly phases: Readonly<Record<Act5FinaleBossPhase, Act5FinalePhaseSpec>>;
}

export const ACT5_BOSS_STAT_BOUNDS = {
  minZoneBossHp: 1400,
  maxZoneBossHp: 4600,
  minFinaleHp: 4200,
  maxFinaleHp: 14000,
  minDamage: 32,
  maxDamage: 240,
  minArmor: 10,
  maxArmor: 60,
  minSpeed: 2.0,
  maxSpeed: 10.0,
  minRadius: 1.2,
  maxRadius: 3.6,
  minWindupSteps: 20,
  maxWindupSteps: 120,
  minActiveSteps: 8,
  maxActiveSteps: 90,
  minRecoverySteps: 14,
  maxRecoverySteps: 60,
  minCooldownSteps: 28,
  maxCooldownSteps: 180,
} as const;

export const ACT5_FINALE_ATTACK_SPECS: Readonly<Record<Act5FinaleBossPatternId, Act5FinaleAttackSpec>> = {
  wet_room_tide_cleave: {
    id: 'wet_room_tide_cleave',
    callout: 'WET ROOM MONOCHROME CLEAVE',
    shape: 'arc',
    windupSteps: 38,
    activeSteps: 10,
    recoverySteps: 26,
    cooldownSteps: 64,
    rangeMeters: 6.4,
    innerRadiusMeters: 0,
    ringThicknessMeters: 0,
    requiresJump: false,
    arcRad: 210 * DEG,
    beamWidthMeters: 1.0,
    beamCount: 1,
    damageMult: 1.15,
    knockbackMeters: 3.2,
  },
  resonance_shockwave_ring: {
    id: 'resonance_shockwave_ring',
    callout: 'CONTAINMENT BREACH RESONANCE SHOCKWAVE',
    shape: 'shockwave_ring',
    windupSteps: 42,
    activeSteps: 48,
    recoverySteps: 24,
    cooldownSteps: 76,
    rangeMeters: 18.0,
    innerRadiusMeters: 1.2,
    ringThicknessMeters: 1.35,
    requiresJump: true,
    arcRad: TAU,
    beamWidthMeters: 1.35,
    beamCount: 1,
    damageMult: 1.35,
    knockbackMeters: 3.5,
  },
  dimensional_fold_laser_sweep: {
    id: 'dimensional_fold_laser_sweep',
    callout: 'DIMENSIONAL FOLD LASER SWEEP',
    shape: 'sweeping_laser',
    windupSteps: 48,
    activeSteps: 60,
    recoverySteps: 28,
    cooldownSteps: 88,
    rangeMeters: 20.0,
    innerRadiusMeters: 0,
    ringThicknessMeters: 0,
    requiresJump: false,
    arcRad: 150 * DEG,
    beamWidthMeters: 1.15,
    beamCount: 2,
    damageMult: 1.48,
    knockbackMeters: 2.8,
  },
  void_pack_summon_surge: {
    id: 'void_pack_summon_surge',
    callout: 'VOID FRACTURE PACK SUMMON',
    shape: 'summon',
    windupSteps: 44,
    activeSteps: 12,
    recoverySteps: 26,
    cooldownSteps: 110,
    rangeMeters: 12.0,
    innerRadiusMeters: 2.0,
    ringThicknessMeters: 0,
    requiresJump: false,
    arcRad: TAU,
    beamWidthMeters: 0.8,
    beamCount: 0,
    damageMult: 1.0,
    knockbackMeters: 2.0,
  },
  singularity_core_overload: {
    id: 'singularity_core_overload',
    callout: 'TERMINAL SINGULARITY OVERLOAD',
    shape: 'singularity',
    windupSteps: 60,
    activeSteps: 60,
    recoverySteps: 30,
    cooldownSteps: 90,
    rangeMeters: 20.0,
    innerRadiusMeters: 2.4,
    ringThicknessMeters: 1.5,
    requiresJump: true,
    arcRad: TAU,
    beamWidthMeters: 1.4,
    beamCount: 3,
    damageMult: 1.65,
    knockbackMeters: 4.0,
  },
};

export const ACT5_ZONE_BOSS_SPECS: Readonly<Record<Act5ZoneBossId, Act5ZoneBossSpec>> = {
  splintered_weaver: {
    id: 'splintered_weaver',
    name: 'Splintered Weaver',
    tilesetId: 'splintered_web',
    bossArchetype: 'masked_wraith',
    maxHp: 2100,
    baseDamage: 48,
    armor: 14,
    speed: 3.9,
    radius: 1.55,
    aggroRadius: 22,
    summonKind: 'synaptic_weaver',
    summonCount: 2,
    patterns: ['wet_room_tide_cleave', 'resonance_shockwave_ring', 'void_pack_summon_surge'],
    rewardProfileId: 'act5_zone_boss',
  },
  celestial_parallax: {
    id: 'celestial_parallax',
    name: 'Celestial Parallax',
    tilesetId: 'astrolabe_abyss',
    bossArchetype: 'masked_wraith',
    maxHp: 2350,
    baseDamage: 52,
    armor: 18,
    speed: 3.5,
    radius: 1.62,
    aggroRadius: 23,
    summonKind: 'astrolabe_arbiter',
    summonCount: 2,
    patterns: ['dimensional_fold_laser_sweep', 'resonance_shockwave_ring', 'wet_room_tide_cleave'],
    rewardProfileId: 'act5_zone_boss',
  },
  cortex_node_zero: {
    id: 'cortex_node_zero',
    name: 'Cortex Node Zero',
    tilesetId: 'synaptic_cortex',
    bossArchetype: 'masked_wraith',
    maxHp: 2550,
    baseDamage: 56,
    armor: 16,
    speed: 3.8,
    radius: 1.68,
    aggroRadius: 24,
    summonKind: 'void_fracture_hound',
    summonCount: 3,
    patterns: ['dimensional_fold_laser_sweep', 'void_pack_summon_surge', 'resonance_shockwave_ring'],
    rewardProfileId: 'act5_zone_boss',
  },
};

export const ACT5_FINALE_BOSS_SPEC: Act5FinaleBossSpec = {
  id: ACT5_FINALE_BOSS_ID,
  name: 'The Interlocutor',
  title: 'THE INTERLOCUTOR // WET ROOM FINALE CAPSTONE',
  tilesetId: 'wet_room_finale',
  bossArchetype: 'pale_sovereign',
  maxHp: 6400,
  baseDamage: 64,
  armor: 22,
  speed: 3.6,
  radius: 2.2,
  aggroRadius: 26,
  arenaRadiusMeters: 20,
  singularityCountdownSteps: ACT5_SINGULARITY_COUNTDOWN_STEPS,
  rewardProfileId: 'act5_finale_boss',
  phases: {
    0: {
      phase: 0,
      title: 'Opening: Wet Room Containment Protocol',
      hpRatioUpper: 1.0,
      hpRatioLower: ACT5_FINALE_PHASE_THRESHOLDS.phase1BreachRatio,
      invulnerabilityStepsOnEntry: 0,
      damageMultiplier: 1.0,
      speedMultiplier: 1.0,
      cadenceMultiplier: 1.0,
      addSpawnCount: 0,
      addKind: null,
      arenaHazard: 'wet_floor_conduction',
      singularityCountdownSteps: 0,
      attackSequence: ['wet_room_tide_cleave', 'resonance_shockwave_ring'],
    },
    1: {
      phase: 1,
      title: 'Phase I: Containment Breach & Resonance Shockwaves',
      hpRatioUpper: ACT5_FINALE_PHASE_THRESHOLDS.phase1BreachRatio,
      hpRatioLower: ACT5_FINALE_PHASE_THRESHOLDS.phase2FoldRatio,
      invulnerabilityStepsOnEntry: 45,
      damageMultiplier: 1.18,
      speedMultiplier: 1.1,
      cadenceMultiplier: 0.9,
      addSpawnCount: 1,
      addKind: 'synaptic_weaver',
      arenaHazard: 'resonance_shockwaves',
      singularityCountdownSteps: 0,
      attackSequence: ['resonance_shockwave_ring', 'wet_room_tide_cleave', 'resonance_shockwave_ring'],
    },
    2: {
      phase: 2,
      title: 'Phase II: Dimensional Folding & Void Shard Summons',
      hpRatioUpper: ACT5_FINALE_PHASE_THRESHOLDS.phase2FoldRatio,
      hpRatioLower: ACT5_FINALE_PHASE_THRESHOLDS.phase3TerminalRatio,
      invulnerabilityStepsOnEntry: 75,
      damageMultiplier: 1.42,
      speedMultiplier: 1.24,
      cadenceMultiplier: 0.78,
      addSpawnCount: 3,
      addKind: 'void_fracture_hound',
      arenaHazard: 'dimensional_folding_lasers',
      singularityCountdownSteps: 0,
      attackSequence: [
        'dimensional_fold_laser_sweep',
        'void_pack_summon_surge',
        'resonance_shockwave_ring',
        'wet_room_tide_cleave',
      ],
    },
    3: {
      phase: 3,
      title: 'Phase III: Terminal Core Exposure & Final Overload',
      hpRatioUpper: ACT5_FINALE_PHASE_THRESHOLDS.phase3TerminalRatio,
      hpRatioLower: 0,
      invulnerabilityStepsOnEntry: 0,
      damageMultiplier: 1.65,
      speedMultiplier: 0,
      cadenceMultiplier: 0.7,
      addSpawnCount: 2,
      addKind: 'astrolabe_arbiter',
      arenaHazard: 'singularity_overload',
      singularityCountdownSteps: ACT5_SINGULARITY_COUNTDOWN_STEPS,
      attackSequence: [
        'singularity_core_overload',
        'resonance_shockwave_ring',
        'dimensional_fold_laser_sweep',
      ],
    },
  },
};

/** Resolves the Wet Room Finale Capstone Boss phase (0, 1, 2, or 3) from current and max HP. */
export function resolveAct5FinaleBossPhase(hp: number, maxHp: number): Act5FinaleBossPhase {
  if (maxHp <= 0 || hp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > ACT5_FINALE_PHASE_THRESHOLDS.phase1BreachRatio) return 0;
  if (ratio > ACT5_FINALE_PHASE_THRESHOLDS.phase2FoldRatio) return 1;
  return 2;
}

export interface Act5FinalePhaseTransition {
  readonly previousPhase: Act5FinaleBossPhase;
  readonly nextPhase: Act5FinaleBossPhase;
  readonly transitioned: boolean;
  readonly invulnerabilitySteps: number;
  readonly resonanceShockwavesActive: boolean;
  readonly dimensionalFoldActive: boolean;
  readonly sweepingLasersActive: boolean;
  readonly singularityExposed: boolean;
  readonly singularityCountdownSteps: number;
  readonly addSpawnCount: number;
  readonly addKind: Act5EnemyKind | null;
  readonly arenaHazard: Act5FinaleArenaHazard;
}

/** Computes deterministic phase transition metadata when damage changes Finale Boss HP. */
export function evaluateAct5FinalePhaseTransition(
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act5FinalePhaseTransition {
  const previousPhase = resolveAct5FinaleBossPhase(prevHp, maxHp);
  const nextPhase = resolveAct5FinaleBossPhase(nextHp, maxHp);
  const transitioned = nextPhase > previousPhase;
  const targetSpec = ACT5_FINALE_BOSS_SPEC.phases[nextPhase];

  return {
    previousPhase,
    nextPhase,
    transitioned,
    invulnerabilitySteps: transitioned ? targetSpec.invulnerabilityStepsOnEntry : 0,
    resonanceShockwavesActive: nextPhase >= 1,
    dimensionalFoldActive: nextPhase >= 2,
    sweepingLasersActive: nextPhase >= 2,
    singularityExposed: nextPhase === 3,
    singularityCountdownSteps: nextPhase === 3 ? targetSpec.singularityCountdownSteps : 0,
    addSpawnCount: transitioned ? targetSpec.addSpawnCount : 0,
    addKind: transitioned ? targetSpec.addKind : null,
    arenaHazard: targetSpec.arenaHazard,
  };
}

export interface ScaledAct5FinaleAttackPlan {
  readonly phase: Act5FinaleBossPhase;
  readonly patternId: Act5FinaleBossPatternId;
  readonly spec: Act5FinaleAttackSpec;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly damage: number;
}

/** Resolves the deterministic Finale Boss attack pattern and phase-scaled timings. */
export function resolveAct5FinaleAttack(
  phase: Act5FinaleBossPhase,
  sequenceIndex: number,
): ScaledAct5FinaleAttackPlan {
  const phaseSpec = ACT5_FINALE_BOSS_SPEC.phases[phase];
  const idx = Math.abs(Math.floor(sequenceIndex)) % phaseSpec.attackSequence.length;
  const patternId = phaseSpec.attackSequence[idx] ?? 'resonance_shockwave_ring';
  const spec = ACT5_FINALE_ATTACK_SPECS[patternId];
  const cadence = phaseSpec.cadenceMultiplier;

  return {
    phase,
    patternId,
    spec,
    windupSteps: Math.max(ACT5_BOSS_STAT_BOUNDS.minWindupSteps, Math.round(spec.windupSteps * cadence)),
    activeSteps: spec.activeSteps,
    recoverySteps: Math.max(ACT5_BOSS_STAT_BOUNDS.minRecoverySteps, Math.round(spec.recoverySteps * cadence)),
    cooldownSteps: Math.max(ACT5_BOSS_STAT_BOUNDS.minCooldownSteps, Math.round(spec.cooldownSteps * cadence)),
    damage: Math.round(ACT5_FINALE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
  };
}

// ============================================================================
// Wet Room Resonance Shockwaves, Sweeping Lasers, & Terminal Singularity State
// ============================================================================

export interface Act5ResonanceShockwaveRing {
  readonly originX: number;
  readonly originY: number;
  readonly currentRadiusMeters: number;
  readonly thicknessMeters: number;
  readonly maxRadiusMeters: number;
  readonly speedMetersPerStep: number;
  readonly damage: number;
  readonly requiresJump: true;
  readonly active: boolean;
}

/** Creates an expanding Wet Room resonance shockwave ring that requires jumping to clear. */
export function createAct5ResonanceShockwave(
  originX: number,
  originY: number,
  phase: Act5FinaleBossPhase = 1,
): Act5ResonanceShockwaveRing {
  const spec = ACT5_FINALE_ATTACK_SPECS.resonance_shockwave_ring;
  const phaseSpec = ACT5_FINALE_BOSS_SPEC.phases[phase];
  return {
    originX,
    originY,
    currentRadiusMeters: spec.innerRadiusMeters,
    thicknessMeters: spec.ringThicknessMeters,
    maxRadiusMeters: spec.rangeMeters,
    speedMetersPerStep: round4((spec.rangeMeters - spec.innerRadiusMeters) / spec.activeSteps),
    damage: Math.round(ACT5_FINALE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
    requiresJump: true,
    active: true,
  };
}

/** Advances an expanding resonance shockwave ring by one step and checks grounded vs jumped player collision. */
export function stepAct5ResonanceShockwave(
  ring: Act5ResonanceShockwaveRing,
  player: { readonly x: number; readonly y: number; readonly radius: number; readonly jumping: boolean },
): { readonly ring: Act5ResonanceShockwaveRing; readonly hitPlayer: boolean; readonly damage: number } {
  if (!ring.active) {
    return { ring, hitPlayer: false, damage: 0 };
  }

  const nextRadius = round4(ring.currentRadiusMeters + ring.speedMetersPerStep);
  const stillActive = nextRadius <= ring.maxRadiusMeters;
  const dist = Math.hypot(player.x - ring.originX, player.y - ring.originY);
  const halfBand = ring.thicknessMeters * 0.5 + player.radius;
  const inRingBand = Math.abs(dist - nextRadius) <= halfBand;
  const hitPlayer = stillActive && inRingBand && !player.jumping;

  return {
    ring: {
      ...ring,
      currentRadiusMeters: nextRadius,
      active: stillActive,
    },
    hitPlayer,
    damage: hitPlayer ? ring.damage : 0,
  };
}

export interface Act5SweepingLaserState {
  readonly originX: number;
  readonly originY: number;
  readonly angleRad: number;
  readonly angularVelocityRadPerStep: number;
  readonly beamCount: number;
  readonly rangeMeters: number;
  readonly beamWidthMeters: number;
  readonly remainingSteps: number;
  readonly damage: number;
}

/** Creates a Phase 2+ sweeping laser state across the folded Wet Room chamber. */
export function createAct5SweepingLaser(
  originX: number,
  originY: number,
  startAngleRad: number,
  phase: Act5FinaleBossPhase = 2,
): Act5SweepingLaserState {
  const spec = ACT5_FINALE_ATTACK_SPECS.dimensional_fold_laser_sweep;
  const phaseSpec = ACT5_FINALE_BOSS_SPEC.phases[phase];
  return {
    originX,
    originY,
    angleRad: normalizeAngleRad(startAngleRad),
    angularVelocityRadPerStep: round4(spec.arcRad / spec.activeSteps),
    beamCount: spec.beamCount,
    rangeMeters: spec.rangeMeters,
    beamWidthMeters: spec.beamWidthMeters,
    remainingSteps: spec.activeSteps,
    damage: Math.round(ACT5_FINALE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
  };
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
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-9) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

/** Advances sweeping lasers by one step and checks intersection with the target. */
export function stepAct5SweepingLaser(
  laser: Act5SweepingLaserState,
  target: { readonly x: number; readonly y: number; readonly radius: number },
): { readonly laser: Act5SweepingLaserState; readonly hitPlayer: boolean; readonly damage: number } {
  if (laser.remainingSteps <= 0) {
    return { laser, hitPlayer: false, damage: 0 };
  }

  const nextAngle = normalizeAngleRad(laser.angleRad + laser.angularVelocityRadPerStep);
  const nextRemaining = laser.remainingSteps - 1;
  let hitPlayer = false;

  for (let i = 0; i < laser.beamCount; i++) {
    const beamAngle = normalizeAngleRad(nextAngle + (i * TAU) / Math.max(1, laser.beamCount));
    const endX = laser.originX + Math.cos(beamAngle) * laser.rangeMeters;
    const endY = laser.originY + Math.sin(beamAngle) * laser.rangeMeters;
    const dist = pointToSegmentDistance(target.x, target.y, laser.originX, laser.originY, endX, endY);
    if (dist <= laser.beamWidthMeters * 0.5 + target.radius) {
      hitPlayer = true;
      break;
    }
  }

  return {
    laser: {
      ...laser,
      angleRad: nextAngle,
      remainingSteps: nextRemaining,
    },
    hitPlayer,
    damage: hitPlayer ? laser.damage : 0,
  };
}

export interface Act5SingularityTerminalState {
  readonly exposed: boolean;
  readonly countdownStepsRemaining: number;
  readonly totalCountdownSteps: number;
  readonly singularityHp: number;
  readonly maxSingularityHp: number;
  readonly overloaded: boolean;
  readonly victoryTriggered: boolean;
  readonly endingSequenceReady: boolean;
}

/** Creates the Phase 3 terminal core singularity state with a 300-step countdown interval. */
export function createAct5SingularityState(maxSingularityHp = 900): Act5SingularityTerminalState {
  return {
    exposed: true,
    countdownStepsRemaining: ACT5_SINGULARITY_COUNTDOWN_STEPS,
    totalCountdownSteps: ACT5_SINGULARITY_COUNTDOWN_STEPS,
    singularityHp: maxSingularityHp,
    maxSingularityHp,
    overloaded: false,
    victoryTriggered: false,
    endingSequenceReady: false,
  };
}

/**
 * Steps the Phase 3 exposed singularity core for 1 fixed step (1/60s).
 * Completing the 300-step countdown interval triggers the final overload & victory sequence.
 */
export function stepAct5SingularityState(
  state: Act5SingularityTerminalState,
  singularityDamage = 0,
): Act5SingularityTerminalState {
  if (!state.exposed || state.victoryTriggered) {
    return state;
  }

  const nextHp = Math.max(0, state.singularityHp - Math.max(0, Math.round(singularityDamage)));
  const nextCountdown = Math.max(0, state.countdownStepsRemaining - 1);
  const completedCountdown = nextCountdown === 0;

  return {
    ...state,
    singularityHp: nextHp,
    countdownStepsRemaining: nextCountdown,
    overloaded: completedCountdown,
    victoryTriggered: completedCountdown,
    endingSequenceReady: completedCountdown,
  };
}

// ============================================================================
// Friction-Gated Tier 5-6 Paradox Reward Drop Metadata
// ============================================================================

export type Act5RewardProfileId = 'act5_common' | 'act5_elite' | 'act5_zone_boss' | 'act5_finale_boss';

export interface Act5ParadoxRelicMeta {
  readonly id: string;
  readonly name: string;
  readonly slot: 'weapon' | 'chest' | 'head' | 'lanyard';
  readonly tier: 5 | 6;
  readonly minFriction: number;
  readonly sourceBossId: Act5ZoneBossId | Act5FinaleBossId;
  readonly paradoxAffixId: string | null;
  readonly summary: string;
}

export interface Act5StatCatalystMeta {
  readonly id: string;
  readonly name: string;
  readonly stat: StatKey;
  readonly permanentBonus: number;
  readonly minFriction: number;
  readonly description: string;
}

export const ACT5_RELIC_CATALOG: readonly Act5ParadoxRelicMeta[] = [
  {
    id: 'splintered_weaver_filament',
    name: 'Splintered Weaver Filament',
    slot: 'lanyard',
    tier: 5,
    minFriction: 0,
    sourceBossId: 'splintered_weaver',
    paradoxAffixId: null,
    summary: 'Converts synaptic tether pulses into reduced dash cooldown.',
  },
  {
    id: 'celestial_parallax_gimbal',
    name: 'Celestial Parallax Gimbal',
    slot: 'head',
    tier: 5,
    minFriction: 0,
    sourceBossId: 'celestial_parallax',
    paradoxAffixId: null,
    summary: 'Projects an astrolabe micro-barrier that fires counter-bolts on shatter.',
  },
  {
    id: 'cortex_node_zero_carapace',
    name: 'Cortex Node Zero Carapace',
    slot: 'chest',
    tier: 5,
    minFriction: 0,
    sourceBossId: 'cortex_node_zero',
    paradoxAffixId: null,
    summary: 'Stabilizes temporal distortion slow effects into bonus armor.',
  },
  {
    id: 'interlocutor_cut_polearm',
    name: "Interlocutor's Pale Pole-Cannon",
    slot: 'weapon',
    tier: 5,
    minFriction: 0,
    sourceBossId: 'wet_room_interlocutor',
    paradoxAffixId: null,
    summary: "Director's Cut finale pole-cannon radiating wet-room shockwave cleaves.",
  },
  {
    id: 'unredacted_wet_room_singularity',
    name: 'Unredacted Wet Room Singularity',
    slot: 'weapon',
    tier: 6,
    minFriction: 1,
    sourceBossId: 'wet_room_interlocutor',
    paradoxAffixId: 'paradox_crit_overload',
    summary: 'Tier 6 Paradox pole-cannon breaking crit caps while amplifying resonance strikes.',
  },
  {
    id: 'paradox_interlocutor_shroud',
    name: 'Paradox Interlocutor Shroud',
    slot: 'chest',
    tier: 6,
    minFriction: 25,
    sourceBossId: 'wet_room_interlocutor',
    paradoxAffixId: 'paradox_phase_tempo',
    summary: 'Tier 6 Paradox carapace breaking cooldown caps at the cost of thin plating.',
  },
  {
    id: 'paradox_astrolabe_crown',
    name: 'Unredacted Astrolabe Gimbal',
    slot: 'head',
    tier: 6,
    minFriction: 50,
    sourceBossId: 'celestial_parallax',
    paradoxAffixId: 'paradox_blood_resonance',
    summary: 'Tier 6 Paradox cranial rig unlocking overcap leech and wide splatter geometry.',
  },
] as const;

export const ACT5_STAT_CATALYST_CATALOG: readonly Act5StatCatalystMeta[] = [
  {
    id: 'catalyst_wet_room_retention',
    name: 'Catalyst: Wet Room Continuity',
    stat: 'retention',
    permanentBonus: 35,
    minFriction: 0,
    description: 'Permanently increases Audience Retention (Max HP) by 35.',
  },
  {
    id: 'catalyst_signal_collapse_damage',
    name: 'Catalyst: Unredacted Edge',
    stat: 'damagePct',
    permanentBonus: 10,
    minFriction: 0,
    description: 'Permanently increases total damage by 10%.',
  },
  {
    id: 'catalyst_paradox_precision',
    name: 'Catalyst: Singularity Calibration',
    stat: 'critDamagePct',
    permanentBonus: 25,
    minFriction: 1,
    description: 'Friction-unlocked catalyst permanently adding +25% critical damage.',
  },
] as const;

export interface Act5RewardDropProfile {
  readonly id: Act5RewardProfileId;
  readonly minItemTier: Tier;
  readonly maxItemTier: Tier;
  readonly frictionGatedMaxTier: Tier;
  readonly guaranteedItemCount: number;
  readonly bonusItemChance: number;
  readonly guaranteedTier5Count: number;
  readonly guaranteedTier6CountWhenFriction: number;
  readonly baseTierWeights: Readonly<Partial<Record<Tier, number>>>;
  readonly frictionTier6WeightBonus: number;
  readonly scripMin: number;
  readonly scripMax: number;
  readonly tapeMin: number;
  readonly tapeMax: number;
  readonly redactionMin: number;
  readonly redactionMax: number;
  readonly grantsCatalysts: boolean;
  readonly relicPoolIds: readonly string[];
}

export const ACT5_REWARD_DROP_BOUNDS = {
  minTier: 4 as Tier,
  maxTier: 6 as Tier,
  maxGuaranteedItems: 6,
  maxScrip: 1500,
  maxTape: 120,
} as const;

export const ACT5_REWARD_PROFILES: Readonly<Record<Act5RewardProfileId, Act5RewardDropProfile>> = {
  act5_common: {
    id: 'act5_common',
    minItemTier: 4,
    maxItemTier: 5,
    frictionGatedMaxTier: 5,
    guaranteedItemCount: 0,
    bonusItemChance: 0.42,
    guaranteedTier5Count: 0,
    guaranteedTier6CountWhenFriction: 0,
    baseTierWeights: { 4: 68, 5: 32 },
    frictionTier6WeightBonus: 0,
    scripMin: 36,
    scripMax: 72,
    tapeMin: 4,
    tapeMax: 9,
    redactionMin: 0,
    redactionMax: 1,
    grantsCatalysts: false,
    relicPoolIds: [],
  },
  act5_elite: {
    id: 'act5_elite',
    minItemTier: 4,
    maxItemTier: 5,
    frictionGatedMaxTier: 6,
    guaranteedItemCount: 1,
    bonusItemChance: 0.55,
    guaranteedTier5Count: 0,
    guaranteedTier6CountWhenFriction: 0,
    baseTierWeights: { 4: 45, 5: 55 },
    frictionTier6WeightBonus: 22,
    scripMin: 110,
    scripMax: 195,
    tapeMin: 10,
    tapeMax: 20,
    redactionMin: 0,
    redactionMax: 1,
    grantsCatalysts: false,
    relicPoolIds: ['splintered_weaver_filament', 'celestial_parallax_gimbal', 'paradox_astrolabe_crown'],
  },
  act5_zone_boss: {
    id: 'act5_zone_boss',
    minItemTier: 5,
    maxItemTier: 5,
    frictionGatedMaxTier: 6,
    guaranteedItemCount: 2,
    bonusItemChance: 0.8,
    guaranteedTier5Count: 1,
    guaranteedTier6CountWhenFriction: 0,
    baseTierWeights: { 5: 100 },
    frictionTier6WeightBonus: 36,
    scripMin: 260,
    scripMax: 420,
    tapeMin: 22,
    tapeMax: 40,
    redactionMin: 1,
    redactionMax: 2,
    grantsCatalysts: false,
    relicPoolIds: [
      'splintered_weaver_filament',
      'celestial_parallax_gimbal',
      'cortex_node_zero_carapace',
      'paradox_astrolabe_crown',
    ],
  },
  act5_finale_boss: {
    id: 'act5_finale_boss',
    minItemTier: 5,
    maxItemTier: 5,
    frictionGatedMaxTier: 6,
    guaranteedItemCount: 4,
    bonusItemChance: 1.0,
    guaranteedTier5Count: 2,
    guaranteedTier6CountWhenFriction: 1,
    baseTierWeights: { 5: 100 },
    frictionTier6WeightBonus: 55,
    scripMin: 600,
    scripMax: 950,
    tapeMin: 45,
    tapeMax: 80,
    redactionMin: 2,
    redactionMax: 4,
    grantsCatalysts: true,
    relicPoolIds: [
      'unredacted_wet_room_singularity',
      'paradox_interlocutor_shroud',
      'interlocutor_cut_polearm',
      'paradox_astrolabe_crown',
    ],
  },
};

export interface Act5RolledItemMeta {
  readonly tier: Tier;
  readonly relicId: string | null;
  readonly paradox: boolean;
  readonly paradoxAffixId: string | null;
}

export interface Act5RolledRewardMetadata {
  readonly profileId: Act5RewardProfileId;
  readonly seed: number;
  readonly friction: number;
  readonly tier6Unlocked: boolean;
  readonly paradoxGateReason: 'friction_required' | null;
  readonly items: readonly Act5RolledItemMeta[];
  readonly catalysts: readonly Act5StatCatalystMeta[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
  readonly triggersEndingTransition: boolean;
}

/**
 * Deterministically rolls Act V Tier 5-6 Paradox reward metadata.
 * Tier 6 Unredacted Paradox items are strictly gated behind `friction > 0`.
 */
export function rollAct5RewardDrop(
  profileId: Act5RewardProfileId,
  seed: number,
  options: { bossId?: Act5ZoneBossId | Act5FinaleBossId; friction?: number } = {},
): Act5RolledRewardMetadata {
  const profile = ACT5_REWARD_PROFILES[profileId];
  const friction = Math.max(0, Math.min(100, Math.round(options.friction ?? 0)));
  const tier6Unlocked = friction > 0 && profile.frictionGatedMaxTier === 6;
  const rng = createRng(
    deriveSeed(seed, `act5_reward:${profileId}:${options.bossId ?? 'default'}:f${friction}`),
  );

  const weightedTiers: { tier: Tier; weight: number }[] = [];
  for (const [tierStr, weight] of Object.entries(profile.baseTierWeights)) {
    if (weight && weight > 0) {
      weightedTiers.push({ tier: Number(tierStr) as Tier, weight });
    }
  }
  if (tier6Unlocked && profile.frictionTier6WeightBonus > 0) {
    weightedTiers.push({
      tier: 6,
      weight: Math.round(profile.frictionTier6WeightBonus * (0.6 + (friction / 100) * 0.8)),
    });
  }

  const pickTier = (): Tier => rng.weighted(weightedTiers, (entry) => entry.weight).tier;
  const pickRelicForTier = (tier: Tier): Act5ParadoxRelicMeta | null => {
    const eligible = ACT5_RELIC_CATALOG.filter(
      (relic) =>
        relic.tier === tier &&
        relic.minFriction <= friction &&
        (profile.relicPoolIds.length === 0 || profile.relicPoolIds.includes(relic.id)),
    );
    if (options.bossId) {
      const bossSpecific = eligible.filter((relic) => relic.sourceBossId === options.bossId);
      if (bossSpecific.length > 0) return rng.pick(bossSpecific);
    }
    if (eligible.length > 0) return rng.pick(eligible);
    const anyTierMatch = ACT5_RELIC_CATALOG.filter(
      (relic) => relic.tier === tier && relic.minFriction <= friction,
    );
    return anyTierMatch.length > 0 ? rng.pick(anyTierMatch) : null;
  };

  const toItemMeta = (tier: Tier): Act5RolledItemMeta => {
    const relic = pickRelicForTier(tier);
    return {
      tier,
      relicId: relic ? relic.id : null,
      paradox: tier === 6,
      paradoxAffixId: tier === 6 ? (relic?.paradoxAffixId ?? 'paradox_crit_overload') : null,
    };
  };

  const items: Act5RolledItemMeta[] = [];
  const guaranteedT6 = tier6Unlocked ? profile.guaranteedTier6CountWhenFriction : 0;
  for (let i = 0; i < guaranteedT6; i++) {
    items.push(toItemMeta(6));
  }

  const guaranteedT5 = Math.max(0, profile.guaranteedTier5Count);
  for (let i = 0; i < guaranteedT5; i++) {
    items.push(toItemMeta(5));
  }

  const remainingGuaranteed = Math.max(0, profile.guaranteedItemCount - items.length);
  for (let i = 0; i < remainingGuaranteed; i++) {
    items.push(toItemMeta(pickTier()));
  }

  if (rng.chance(profile.bonusItemChance)) {
    items.push(toItemMeta(pickTier()));
  }

  const catalysts = profile.grantsCatalysts
    ? ACT5_STAT_CATALYST_CATALOG.filter((c) => c.minFriction <= friction)
    : [];

  const scrip = rng.int(profile.scripMin, profile.scripMax);
  const tape = rng.int(profile.tapeMin, profile.tapeMax);
  const redactions = rng.int(profile.redactionMin, profile.redactionMax);

  return {
    profileId,
    seed,
    friction,
    tier6Unlocked,
    paradoxGateReason: profile.frictionGatedMaxTier === 6 && !tier6Unlocked ? 'friction_required' : null,
    items,
    catalysts,
    scrip,
    tape,
    redactions,
    triggersEndingTransition: profileId === 'act5_finale_boss',
  };
}

/** Resolves the Wet Room Finale Capstone Boss victory payout once the 300-step singularity completes. */
export function resolveAct5FinaleVictoryPayout(seed: number, friction = 0): Act5RolledRewardMetadata {
  return rollAct5RewardDrop('act5_finale_boss', seed, {
    bossId: ACT5_FINALE_BOSS_ID,
    friction,
  });
}

// ============================================================================
// Deterministic 1/60s Act V Collapse & Wet Room Finale Simulation Harness
// ============================================================================

export interface Act5SimEnemyEntity {
  readonly id: string;
  readonly kind: Act5EnemyKind;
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
  readonly affixId: Act5AffixId | null;
  readonly mechanicCooldownSteps: number;
  readonly attackTimerSteps: number;
}

export interface Act5SimFinaleBossState {
  readonly id: Act5FinaleBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly phase: Act5FinaleBossPhase;
  readonly invulnerabilitySteps: number;
  readonly sequenceIndex: number;
  readonly activeShockwave: Act5ResonanceShockwaveRing | null;
  readonly activeLaser: Act5SweepingLaserState | null;
  readonly singularity: Act5SingularityTerminalState | null;
  readonly summonedAddTotal: number;
}

export interface Act5EncounterSimState {
  readonly seed: number;
  readonly friction: number;
  readonly stepCount: number;
  readonly player: {
    readonly x: number;
    readonly y: number;
    readonly hp: number;
    readonly maxHp: number;
    readonly baseSpeed: number;
    readonly effectiveSpeed: number;
    readonly radius: number;
    readonly jumping: boolean;
    readonly jumpRemainingSteps: number;
    readonly anomalyBuildup: number;
    readonly anomalyStacks: number;
  };
  readonly enemies: readonly Act5SimEnemyEntity[];
  readonly distortionFields: readonly Act5TemporalDistortionField[];
  readonly finaleBoss: Act5SimFinaleBossState;
  readonly victoryPayout: Act5RolledRewardMetadata | null;
  readonly endingTransitionTriggered: boolean;
}

export interface Act5EncounterSimInput {
  readonly moveX: number;
  readonly moveY: number;
  readonly fire: boolean;
  readonly jump?: boolean;
}

/** Creates a deterministic Act V Signal Collapse & Wet Room Finale simulation state for a seed. */
export function createAct5EncounterSim(
  seed: number,
  options: { friction?: number } = {},
): Act5EncounterSimState {
  const friction = Math.max(0, Math.min(100, Math.round(options.friction ?? 25)));
  const rng = createRng(deriveSeed(seed, 'act5_encounter_init'));
  const eliteAffix = rollAct5EliteAffix(seed, 'synaptic_cortex');

  const enemies: Act5SimEnemyEntity[] = ACT5_ENEMY_KINDS.map((kind, idx) => {
    const isElite = idx === 1;
    const stats = computeAct5EnemyStats(kind, {
      elite: isElite,
      affix: isElite ? eliteAffix.id : null,
      level: 1,
    });
    const angle = (idx * TAU) / ACT5_ENEMY_KINDS.length + rng.range(-0.18, 0.18);
    const dist = kind === 'synaptic_weaver' ? 12.5 : kind === 'void_fracture_hound' ? 4.4 : 8.5;
    const def = ACT5_ENEMY_ROSTER[kind];
    return {
      id: `${kind}_${idx}`,
      kind,
      x: round4(Math.cos(angle) * dist),
      y: round4(Math.sin(angle) * dist),
      facingRad: normalizeAngleRad(angle + Math.PI),
      hp: stats.hp,
      maxHp: stats.hp,
      shield: stats.shield,
      speed: stats.speed,
      damage: stats.damage,
      armor: stats.armor,
      radius: stats.radius,
      affixId: isElite ? eliteAffix.id : null,
      mechanicCooldownSteps: 0,
      attackTimerSteps: def.telegraphSteps,
    };
  });

  const finaleSpec = ACT5_FINALE_BOSS_SPEC;
  return {
    seed,
    friction,
    stepCount: 0,
    player: {
      x: 0,
      y: 0,
      hp: 650,
      maxHp: 650,
      baseSpeed: 5.5,
      effectiveSpeed: 5.5,
      radius: 0.45,
      jumping: false,
      jumpRemainingSteps: 0,
      anomalyBuildup: 0,
      anomalyStacks: 0,
    },
    enemies,
    distortionFields: [],
    finaleBoss: {
      id: finaleSpec.id,
      x: 11,
      y: 0,
      hp: finaleSpec.maxHp,
      maxHp: finaleSpec.maxHp,
      phase: 0,
      invulnerabilitySteps: 0,
      sequenceIndex: 0,
      activeShockwave: null,
      activeLaser: null,
      singularity: null,
      summonedAddTotal: 0,
    },
    victoryPayout: null,
    endingTransitionTriggered: false,
  };
}

/**
 * Advances the deterministic Act V Collapse & Wet Room Finale encounter by one fixed step (1/60s).
 */
export function stepAct5EncounterSim(
  state: Act5EncounterSimState,
  input: Act5EncounterSimInput,
  dt: number = ACT5_STEP_SECONDS,
): Act5EncounterSimState {
  const nextStep = state.stepCount + 1;
  const distortionFields = [...stepAct5TemporalDistortionFields(state.distortionFields)];

  let jumpRemainingSteps = Math.max(0, state.player.jumpRemainingSteps - 1);
  if (input.jump && jumpRemainingSteps === 0) {
    jumpRemainingSteps = 24;
  }
  const jumping = jumpRemainingSteps > 0;

  const speedStatus = computeAct5PlayerSpeedWithDistortion(
    state.player.baseSpeed,
    state.player.x,
    state.player.y,
    distortionFields,
  );
  const moveMag = Math.hypot(input.moveX, input.moveY);
  const moveNx = moveMag > 1e-6 ? input.moveX / moveMag : 0;
  const moveNy = moveMag > 1e-6 ? input.moveY / moveMag : 0;
  const playerX = round4(state.player.x + moveNx * speedStatus.effectiveSpeed * dt);
  const playerY = round4(state.player.y + moveNy * speedStatus.effectiveSpeed * dt);

  let playerHp = state.player.hp;
  let anomalyBuildup = state.player.anomalyBuildup;
  let anomalyStacks = state.player.anomalyStacks;

  const enemies: Act5SimEnemyEntity[] = [];
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    let nextX = enemy.x;
    let nextY = enemy.y;
    let nextHp = enemy.hp;
    let nextShield = enemy.shield;
    let nextMechCd = Math.max(0, enemy.mechanicCooldownSteps - 1);
    let nextTimer = enemy.attackTimerSteps - 1;
    const def = ACT5_ENEMY_ROSTER[enemy.kind];

    const dx = playerX - nextX;
    const dy = playerY - nextY;
    const dist = Math.hypot(dx, dy);
    const dirX = dist > 1e-6 ? dx / dist : 1;
    const dirY = dist > 1e-6 ? dy / dist : 0;
    const facingRad = normalizeAngleRad(Math.atan2(dirY, dirX));

    if (enemy.kind === 'synaptic_weaver') {
      const weaverRes = evaluateAct5WeaverBlinkAndTether({
        weaverX: nextX,
        weaverY: nextY,
        targetX: playerX,
        targetY: playerY,
        blinkCooldownRemainingSteps: nextMechCd,
        currentAnomalyBuildup: anomalyBuildup,
        currentAnomalyStacks: anomalyStacks,
      });
      if (weaverRes.blinked) {
        nextX = weaverRes.nextX;
        nextY = weaverRes.nextY;
        nextMechCd = weaverRes.nextBlinkCooldownSteps;
      }
      if (nextTimer <= 0 && weaverRes.tetherFired) {
        anomalyBuildup = weaverRes.anomalyBuildup;
        anomalyStacks = weaverRes.anomalyStacks;
      }
    } else if (enemy.kind === 'void_fracture_hound') {
      const houndRes = evaluateAct5HoundPounce({
        houndId: enemy.id,
        houndX: nextX,
        houndY: nextY,
        targetX: playerX,
        targetY: playerY,
        pounceCooldownRemainingSteps: nextMechCd,
        baseDamage: enemy.damage,
      });
      if (houndRes.pounced && houndRes.distortionField) {
        nextX = houndRes.nextX;
        nextY = houndRes.nextY;
        nextMechCd = houndRes.nextPounceCooldownSteps;
        distortionFields.push(houndRes.distortionField);
      } else if (dist > def.attackRange * 0.65) {
        nextX = round4(nextX + dirX * enemy.speed * dt);
        nextY = round4(nextY + dirY * enemy.speed * dt);
      }
    } else if (def.role === 'ranged') {
      if (dist < def.keepMin) {
        nextX = round4(nextX - dirX * enemy.speed * dt);
        nextY = round4(nextY - dirY * enemy.speed * dt);
      } else if (dist > def.keepMax) {
        nextX = round4(nextX + dirX * enemy.speed * dt);
        nextY = round4(nextY + dirY * enemy.speed * dt);
      }
    }

    if (input.fire) {
      if (enemy.kind === 'astrolabe_arbiter') {
        const hit = evaluateAct5ArbiterShieldHit({
          hp: nextHp,
          shieldHp: nextShield,
          rawDamage: 32,
          armor: enemy.armor,
          arbiterX: nextX,
          arbiterY: nextY,
          targetX: playerX,
          targetY: playerY,
          baseDamage: enemy.damage,
        });
        nextHp = hit.nextHp;
        nextShield = hit.nextShieldHp;
      } else {
        const dmg = Math.max(1, 32 - enemy.armor);
        const absorbed = Math.min(nextShield, dmg);
        nextShield -= absorbed;
        nextHp = Math.max(0, nextHp - (dmg - absorbed));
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
      mechanicCooldownSteps: nextMechCd,
      attackTimerSteps: nextTimer,
    });
  }

  // Advance Wet Room Finale Capstone Boss
  let bossInvuln = Math.max(0, state.finaleBoss.invulnerabilitySteps - 1);
  let bossHp = state.finaleBoss.hp;
  let singularity = state.finaleBoss.singularity;
  if (input.fire && bossInvuln <= 0 && bossHp > 0) {
    bossHp = Math.max(0, bossHp - 28);
  }

  const transition = evaluateAct5FinalePhaseTransition(state.finaleBoss.hp, bossHp, state.finaleBoss.maxHp);
  if (transition.transitioned) {
    bossInvuln = transition.invulnerabilitySteps;
    if (transition.nextPhase === 3 && singularity === null) {
      singularity = createAct5SingularityState();
    }
  }

  let activeShockwave = state.finaleBoss.activeShockwave;
  if (transition.resonanceShockwavesActive && !activeShockwave?.active) {
    activeShockwave = createAct5ResonanceShockwave(
      state.finaleBoss.x,
      state.finaleBoss.y,
      transition.nextPhase,
    );
  }
  if (activeShockwave?.active) {
    const swStep = stepAct5ResonanceShockwave(activeShockwave, {
      x: playerX,
      y: playerY,
      radius: state.player.radius,
      jumping,
    });
    activeShockwave = swStep.ring.active ? swStep.ring : null;
    if (swStep.hitPlayer) {
      playerHp = Math.max(0, playerHp - Math.round(swStep.damage * 0.25));
    }
  }

  let activeLaser = state.finaleBoss.activeLaser;
  if (transition.sweepingLasersActive && (!activeLaser || activeLaser.remainingSteps <= 0)) {
    activeLaser = createAct5SweepingLaser(
      state.finaleBoss.x,
      state.finaleBoss.y,
      Math.atan2(playerY - state.finaleBoss.y, playerX - state.finaleBoss.x),
      transition.nextPhase,
    );
  }
  if (activeLaser && activeLaser.remainingSteps > 0) {
    const laserStep = stepAct5SweepingLaser(activeLaser, {
      x: playerX,
      y: playerY,
      radius: state.player.radius,
    });
    activeLaser = laserStep.laser.remainingSteps > 0 ? laserStep.laser : null;
    if (laserStep.hitPlayer) {
      playerHp = Math.max(0, playerHp - Math.round(laserStep.damage * 0.1));
    }
  }

  let victoryPayout = state.victoryPayout;
  let endingTransitionTriggered = state.endingTransitionTriggered;
  if (singularity) {
    singularity = stepAct5SingularityState(singularity, input.fire ? 12 : 0);
    if (singularity.victoryTriggered && !victoryPayout) {
      victoryPayout = resolveAct5FinaleVictoryPayout(state.seed, state.friction);
      endingTransitionTriggered = victoryPayout.triggersEndingTransition;
    }
  }

  return {
    seed: state.seed,
    friction: state.friction,
    stepCount: nextStep,
    player: {
      x: playerX,
      y: playerY,
      hp: playerHp,
      maxHp: state.player.maxHp,
      baseSpeed: state.player.baseSpeed,
      effectiveSpeed: speedStatus.effectiveSpeed,
      radius: state.player.radius,
      jumping,
      jumpRemainingSteps,
      anomalyBuildup,
      anomalyStacks,
    },
    enemies,
    distortionFields,
    finaleBoss: {
      ...state.finaleBoss,
      hp: bossHp,
      phase: transition.nextPhase,
      invulnerabilitySteps: bossInvuln,
      sequenceIndex: state.finaleBoss.sequenceIndex + (transition.transitioned ? 1 : 0),
      activeShockwave,
      activeLaser,
      singularity,
      summonedAddTotal: state.finaleBoss.summonedAddTotal + transition.addSpawnCount,
    },
    victoryPayout,
    endingTransitionTriggered,
  };
}
