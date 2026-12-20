/**
 * Pure simulation Act IV (Blueprint & Bleached Space) Enemy Roster, Bleach & Overexposure Affixes,
 * Zone/Capstone Boss 3-Phase Choreography Specs, and Tier 5 Reward Drop Metadata.
 *
 * Zero Three.js, zero DOM, zero wall-clock time or unseeded randomness.
 */

import type { Tier } from '../items/types';
import { createRng, deriveSeed } from '../rng';
import type { AilmentKind, EnemyCombatRole, EnemyTacticalRole } from './roster';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const ACT4_STEP_SECONDS = 1 / 60;
export const ACT4_DRAFTING_FIRE_INTERVAL_STEPS = 60;
export const ACT4_AUDITOR_DRAIN_CHECK_STEPS = 30;
export const ACT4_OVEREXPOSURE_TELEGRAPH_STEPS = 90;
export const ACT4_OVEREXPOSURE_BEAM_COUNT = 4;

export const ACT4_ENEMY_KINDS = [
  'drafting_drone',
  'cryo_lock_warden',
  'vellum_phantom',
  'monochrome_auditor',
] as const;
export type Act4EnemyKind = (typeof ACT4_ENEMY_KINDS)[number];

export type Act4EnemyMechanicProfile =
  | {
      readonly kind: 'drafting_suppression';
      readonly patrolRadiusMeters: number;
      readonly volleyCount: number;
      readonly volleySpreadRad: number;
      readonly predictionLeadFactor: number;
      readonly maxPredictionTimeSec: number;
      readonly suppressionSlowPct: number;
    }
  | {
      readonly kind: 'cryo_lock_denial';
      readonly shieldHalfAngleRad: number;
      readonly shieldHp: number;
      readonly pulseRadiusMeters: number;
      readonly pulseIntervalSteps: number;
      readonly maxChillBuildup: number;
      readonly minChillBuildupRatio: number;
    }
  | {
      readonly kind: 'vellum_ambush';
      readonly cloakDurationSteps: number;
      readonly cloakCooldownSteps: number;
      readonly ambushRangeMeters: number;
      readonly dashSpeedMult: number;
      readonly ambushDamageMult: number;
      readonly vulnerabilityDebuffPct: number;
      readonly vulnerabilityDurationSteps: number;
    }
  | {
      readonly kind: 'monochrome_audit';
      readonly drainAuraRadiusMeters: number;
      readonly drainPerStep: number;
      readonly barrierMax: number;
      readonly barrierRegenPerStep: number;
      readonly barrierRegenPerDrainedUnit: number;
    };

export interface Act4EnemyArchetypeDef {
  readonly id: Act4EnemyKind;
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
  readonly rewardProfileId: Act4RewardProfileId;
  readonly mechanic: Act4EnemyMechanicProfile;
}

/** Upper and lower sanity bounds for Act IV Bleached Space enemy stats. */
export const ACT4_ENEMY_STAT_BOUNDS = {
  minHp: 60,
  maxHp: 2400,
  minSpeed: 1.4,
  maxSpeed: 16,
  minDamage: 12,
  maxDamage: 320,
  minArmor: 0,
  maxArmor: 80,
  minRange: 1.2,
  maxRange: 30,
  minTelegraphSteps: 12,
  minRangedTelegraphSteps: 30,
  maxTelegraphSteps: 120,
  minAggroRadius: 10,
  maxAggroRadius: 34,
  minCooldown: 15,
  maxCooldown: 240,
  minRadius: 0.25,
  maxRadius: 2.2,
} as const;

export const ACT4_ENEMY_ROSTER: Readonly<Record<Act4EnemyKind, Act4EnemyArchetypeDef>> = {
  drafting_drone: {
    id: 'drafting_drone',
    name: 'Drafting Drone',
    role: 'ranged',
    tacticalRole: 'artillery',
    hp: 165,
    damage: 28,
    armor: 6,
    speed: 4.2,
    radius: 0.46,
    attackRange: 16.0,
    attackCooldown: ACT4_DRAFTING_FIRE_INTERVAL_STEPS,
    telegraphSteps: 32,
    aggroRadius: 18,
    knockback: 0.6,
    flying: true,
    keepMin: 7.5,
    keepMax: 13.5,
    projectileSpeed: 18.0,
    projectileRadius: 0.28,
    silhouette: 'drafting_compass_drone',
    baseColor: '#e2e8f0',
    rewardProfileId: 'act4_common',
    mechanic: {
      kind: 'drafting_suppression',
      patrolRadiusMeters: 6.5,
      volleyCount: 3,
      volleySpreadRad: 12 * DEG,
      predictionLeadFactor: 1.0,
      maxPredictionTimeSec: 0.9,
      suppressionSlowPct: 0.2,
    },
  },
  cryo_lock_warden: {
    id: 'cryo_lock_warden',
    name: 'Cryo-Lock Warden',
    role: 'melee',
    tacticalRole: 'bruiser',
    hp: 420,
    damage: 52,
    armor: 22,
    speed: 2.2,
    radius: 0.88,
    attackRange: 3.6,
    attackCooldown: 84,
    telegraphSteps: 38,
    aggroRadius: 15,
    knockback: 3.6,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'cryo_lock_monolith_warden',
    baseColor: '#93c5fd',
    rewardProfileId: 'act4_common',
    mechanic: {
      kind: 'cryo_lock_denial',
      shieldHalfAngleRad: 60 * DEG,
      shieldHp: 260,
      pulseRadiusMeters: 5.5,
      pulseIntervalSteps: 150,
      maxChillBuildup: 44,
      minChillBuildupRatio: 0.2,
    },
  },
  vellum_phantom: {
    id: 'vellum_phantom',
    name: 'Vellum Phantom',
    role: 'melee',
    tacticalRole: 'flanker',
    hp: 135,
    damage: 34,
    armor: 4,
    speed: 7.2,
    radius: 0.42,
    attackRange: 3.0,
    attackCooldown: 46,
    telegraphSteps: 16,
    aggroRadius: 17,
    knockback: 1.0,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'cloaked_vellum_phantom',
    baseColor: '#f8fafc',
    rewardProfileId: 'act4_common',
    mechanic: {
      kind: 'vellum_ambush',
      cloakDurationSteps: 180,
      cloakCooldownSteps: 220,
      ambushRangeMeters: 3.0,
      dashSpeedMult: 2.2,
      ambushDamageMult: 1.95,
      vulnerabilityDebuffPct: 0.3,
      vulnerabilityDurationSteps: 180,
    },
  },
  monochrome_auditor: {
    id: 'monochrome_auditor',
    name: 'Monochrome Auditor',
    role: 'ranged',
    tacticalRole: 'skirmisher',
    hp: 260,
    damage: 30,
    armor: 14,
    speed: 2.9,
    radius: 0.62,
    attackRange: 13.5,
    attackCooldown: 74,
    telegraphSteps: 34,
    aggroRadius: 17,
    knockback: 1.1,
    flying: true,
    keepMin: 5.0,
    keepMax: 9.5,
    projectileSpeed: 15.5,
    projectileRadius: 0.32,
    silhouette: 'monochrome_ledger_auditor',
    baseColor: '#1e293b',
    rewardProfileId: 'act4_common',
    mechanic: {
      kind: 'monochrome_audit',
      drainAuraRadiusMeters: 6.0,
      drainPerStep: 0.6,
      barrierMax: 280,
      barrierRegenPerStep: 0.85,
      barrierRegenPerDrainedUnit: 0.5,
    },
  },
};

const ACT4_ENEMY_ALIASES: Readonly<Record<string, Act4EnemyKind>> = {
  drafting_drone: 'drafting_drone',
  'drafting drone': 'drafting_drone',
  drone: 'drafting_drone',
  cryo_lock_warden: 'cryo_lock_warden',
  'cryo-lock warden': 'cryo_lock_warden',
  'cryo lock warden': 'cryo_lock_warden',
  warden: 'cryo_lock_warden',
  vellum_phantom: 'vellum_phantom',
  'vellum phantom': 'vellum_phantom',
  phantom: 'vellum_phantom',
  monochrome_auditor: 'monochrome_auditor',
  'monochrome auditor': 'monochrome_auditor',
  auditor: 'monochrome_auditor',
};

/** Resolves an Act IV enemy kind by id or alias case-insensitively. */
export function resolveAct4EnemyKind(key: string): Act4EnemyKind | undefined {
  return ACT4_ENEMY_ALIASES[key.trim().toLowerCase()];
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

export interface Act4DraftingProjectile {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly angleRad: number;
  readonly speed: number;
  readonly radius: number;
  readonly damage: number;
  readonly remainingSteps: number;
}

export interface Act4DraftingVolleyResult {
  readonly predictedX: number;
  readonly predictedY: number;
  readonly leadSeconds: number;
  readonly aimAngleRad: number;
  readonly projectiles: readonly Act4DraftingProjectile[];
}

/**
 * Computes a deterministic predicted-intercept ranged suppression volley for a Drafting Drone
 * based on the player's current position and velocity vector.
 */
export function evaluateAct4DraftingDroneVolley(input: {
  readonly droneX: number;
  readonly droneY: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly playerVx: number;
  readonly playerVy: number;
  readonly projectileSpeed?: number;
  readonly projectileRadius?: number;
  readonly volleyCount?: number;
  readonly volleySpreadRad?: number;
  readonly baseDamage?: number;
  readonly maxPredictionTimeSec?: number;
}): Act4DraftingVolleyResult {
  const def = ACT4_ENEMY_ROSTER.drafting_drone;
  const mech = def.mechanic;
  const speed = Math.max(1, input.projectileSpeed ?? def.projectileSpeed);
  const radius = input.projectileRadius ?? def.projectileRadius;
  const volleyCount = Math.max(
    1,
    Math.floor(input.volleyCount ?? (mech.kind === 'drafting_suppression' ? mech.volleyCount : 3)),
  );
  const spreadRad =
    input.volleySpreadRad ?? (mech.kind === 'drafting_suppression' ? mech.volleySpreadRad : 12 * DEG);
  const leadFactor = mech.kind === 'drafting_suppression' ? mech.predictionLeadFactor : 1.0;
  const maxLeadSec =
    input.maxPredictionTimeSec ?? (mech.kind === 'drafting_suppression' ? mech.maxPredictionTimeSec : 0.9);
  const baseDamage = Math.max(1, Math.round(input.baseDamage ?? def.damage));

  const dx = input.playerX - input.droneX;
  const dy = input.playerY - input.droneY;
  const dist = Math.hypot(dx, dy);
  const leadSeconds = Number(Math.min(maxLeadSec, Math.max(0, (dist / speed) * leadFactor)).toFixed(4));

  const predictedX = Number((input.playerX + input.playerVx * leadSeconds).toFixed(4));
  const predictedY = Number((input.playerY + input.playerVy * leadSeconds).toFixed(4));
  const aimDx = predictedX - input.droneX;
  const aimDy = predictedY - input.droneY;
  const aimAngleRad = normalizeAngleRad(Math.atan2(aimDy, aimDx));

  const centerOffset = (volleyCount - 1) * 0.5;
  const projectiles: Act4DraftingProjectile[] = [];
  for (let idx = 0; idx < volleyCount; idx++) {
    const angleRad = normalizeAngleRad(aimAngleRad + (idx - centerOffset) * spreadRad);
    projectiles.push({
      index: idx,
      x: input.droneX,
      y: input.droneY,
      vx: Number((Math.cos(angleRad) * speed).toFixed(4)),
      vy: Number((Math.sin(angleRad) * speed).toFixed(4)),
      angleRad,
      speed,
      radius,
      damage: baseDamage,
      remainingSteps: 120,
    });
  }

  return {
    predictedX,
    predictedY,
    leadSeconds,
    aimAngleRad,
    projectiles,
  };
}

export interface Act4CryoShieldBlockResult {
  readonly blockedByShield: boolean;
  readonly incidenceAngleRad: number;
  readonly nextShieldHp: number;
  readonly hpDamage: number;
}

/**
 * Evaluates whether a Cryo-Lock Warden's directional energy shield intercepts an incoming attack.
 */
export function evaluateAct4CryoShieldBlock(input: {
  readonly wardenFacingRad: number;
  readonly shieldActive: boolean;
  readonly shieldHp: number;
  readonly incomingTravelAngleRad: number;
  readonly incomingDamage: number;
  readonly shieldHalfAngleRad?: number;
}): Act4CryoShieldBlockResult {
  const mech = ACT4_ENEMY_ROSTER.cryo_lock_warden.mechanic;
  const halfAngle =
    input.shieldHalfAngleRad ?? (mech.kind === 'cryo_lock_denial' ? mech.shieldHalfAngleRad : 60 * DEG);
  const incomingFromRad = normalizeAngleRad(input.incomingTravelAngleRad + Math.PI);
  const incidenceAngleRad = Math.abs(normalizeAngleRad(incomingFromRad - input.wardenFacingRad));
  const dmg = Math.max(0, input.incomingDamage);

  if (input.shieldActive && input.shieldHp > 0 && incidenceAngleRad <= halfAngle + 1e-9) {
    const absorbed = Math.min(input.shieldHp, dmg);
    const overflow = Math.max(0, dmg - absorbed);
    return {
      blockedByShield: true,
      incidenceAngleRad,
      nextShieldHp: Number((input.shieldHp - absorbed).toFixed(4)),
      hpDamage: overflow,
    };
  }

  return {
    blockedByShield: false,
    incidenceAngleRad,
    nextShieldHp: Math.max(0, input.shieldHp),
    hpDamage: dmg,
  };
}

export interface Act4CryoPulseTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly currentChill?: number;
}

export interface Act4CryoPulseHit {
  readonly targetId: string;
  readonly distance: number;
  readonly chillBuildup: number;
  readonly nextChill: number;
  readonly frozen: boolean;
}

export interface Act4CryoPulseResult {
  readonly triggered: boolean;
  readonly radiusMeters: number;
  readonly hits: readonly Act4CryoPulseHit[];
}

/**
 * Evaluates a Cryo-Lock Warden's localized freezing pulse, applying deterministic chill buildup
 * scaled inversely by distance to every entity within the pulse radius.
 */
export function evaluateAct4CryoLockPulse(input: {
  readonly wardenX: number;
  readonly wardenY: number;
  readonly shieldActive: boolean;
  readonly pulseRadiusMeters?: number;
  readonly maxChillBuildup?: number;
  readonly minChillBuildupRatio?: number;
  readonly targets: readonly Act4CryoPulseTarget[];
}): Act4CryoPulseResult {
  const mech = ACT4_ENEMY_ROSTER.cryo_lock_warden.mechanic;
  const radius = input.pulseRadiusMeters ?? (mech.kind === 'cryo_lock_denial' ? mech.pulseRadiusMeters : 5.5);
  const maxChill = input.maxChillBuildup ?? (mech.kind === 'cryo_lock_denial' ? mech.maxChillBuildup : 44);
  const minRatio =
    input.minChillBuildupRatio ?? (mech.kind === 'cryo_lock_denial' ? mech.minChillBuildupRatio : 0.2);

  if (!input.shieldActive || radius <= 0) {
    return { triggered: false, radiusMeters: radius, hits: [] };
  }

  const hits: Act4CryoPulseHit[] = [];
  for (const target of input.targets) {
    const distance = Math.hypot(target.x - input.wardenX, target.y - input.wardenY);
    if (distance <= radius + 1e-9) {
      const distanceScale = Math.max(minRatio, Math.min(1, 1 - distance / radius));
      const chillBuildup = Number((maxChill * distanceScale).toFixed(3));
      const nextChill = Number(((target.currentChill ?? 0) + chillBuildup).toFixed(3));
      hits.push({
        targetId: target.id,
        distance: Number(distance.toFixed(4)),
        chillBuildup,
        nextChill,
        frozen: nextChill >= 100,
      });
    }
  }

  return {
    triggered: true,
    radiusMeters: radius,
    hits,
  };
}

export interface Act4VellumAmbushResult {
  readonly ambushed: boolean;
  readonly nextCloaked: boolean;
  readonly burstDamage: number;
  readonly vulnerabilityApplied: boolean;
  readonly vulnerabilityPct: number;
  readonly vulnerabilityDurationSteps: number;
}

/**
 * Evaluates a Vellum Phantom dash-strike ambush from stealth within melee range,
 * dropping cloak, dealing burst damage, and applying vulnerability debuff.
 */
export function resolveAct4VellumPhantomAmbush(input: {
  readonly cloaked: boolean;
  readonly distanceToTarget: number;
  readonly baseDamage: number;
  readonly ambushRangeMeters?: number;
}): Act4VellumAmbushResult {
  const def = ACT4_ENEMY_ROSTER.vellum_phantom;
  const mech = def.mechanic;
  const ambushRange =
    input.ambushRangeMeters ?? (mech.kind === 'vellum_ambush' ? mech.ambushRangeMeters : def.attackRange);
  const ambushMult = mech.kind === 'vellum_ambush' ? mech.ambushDamageMult : 1.95;
  const vulnPct = mech.kind === 'vellum_ambush' ? mech.vulnerabilityDebuffPct : 0.3;
  const vulnSteps = mech.kind === 'vellum_ambush' ? mech.vulnerabilityDurationSteps : 180;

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

export interface Act4MonochromeAuditStepResult {
  readonly inDrainField: boolean;
  readonly distance: number;
  readonly drainedAmount: number;
  readonly nextPlayerResource: number;
  readonly barrierRegenerated: number;
  readonly nextAuditorBarrier: number;
}

/**
 * Evaluates one fixed simulation step of a Monochrome Auditor's drain aura,
 * consuming the player's resource meter while regenerating the auditor's defensive barrier.
 */
export function evaluateAct4MonochromeAuditStep(input: {
  readonly auditorX: number;
  readonly auditorY: number;
  readonly auditorBarrier: number;
  readonly auditorBarrierMax?: number;
  readonly drainAuraRadiusMeters?: number;
  readonly drainPerStep?: number;
  readonly barrierRegenPerStep?: number;
  readonly barrierRegenPerDrainedUnit?: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly playerResource: number;
}): Act4MonochromeAuditStepResult {
  const mech = ACT4_ENEMY_ROSTER.monochrome_auditor.mechanic;
  const radius =
    input.drainAuraRadiusMeters ?? (mech.kind === 'monochrome_audit' ? mech.drainAuraRadiusMeters : 6.0);
  const drainPerStep = input.drainPerStep ?? (mech.kind === 'monochrome_audit' ? mech.drainPerStep : 0.6);
  const barrierMax = input.auditorBarrierMax ?? (mech.kind === 'monochrome_audit' ? mech.barrierMax : 280);
  const baseRegen =
    input.barrierRegenPerStep ?? (mech.kind === 'monochrome_audit' ? mech.barrierRegenPerStep : 0.85);
  const drainRegenRatio =
    input.barrierRegenPerDrainedUnit ??
    (mech.kind === 'monochrome_audit' ? mech.barrierRegenPerDrainedUnit : 0.5);

  const distance = Math.hypot(input.playerX - input.auditorX, input.playerY - input.auditorY);
  const currentBarrier = Math.max(0, Math.min(barrierMax, input.auditorBarrier));
  const currentResource = Math.max(0, input.playerResource);

  if (distance > radius + 1e-9) {
    return {
      inDrainField: false,
      distance: Number(distance.toFixed(4)),
      drainedAmount: 0,
      nextPlayerResource: currentResource,
      barrierRegenerated: 0,
      nextAuditorBarrier: currentBarrier,
    };
  }

  const drainedAmount = Number(Math.min(currentResource, drainPerStep).toFixed(4));
  const nextPlayerResource = Number(Math.max(0, currentResource - drainedAmount).toFixed(4));
  const rawGain = baseRegen + drainedAmount * drainRegenRatio;
  const nextAuditorBarrier = Number(Math.min(barrierMax, currentBarrier + rawGain).toFixed(4));
  const barrierRegenerated = Number((nextAuditorBarrier - currentBarrier).toFixed(4));

  return {
    inDrainField: true,
    distance: Number(distance.toFixed(4)),
    drainedAmount,
    nextPlayerResource,
    barrierRegenerated,
    nextAuditorBarrier,
  };
}

// ============================================================================
// Act IV Bleach / Overexposure Rare Affix Packs
// ============================================================================

export const ACT4_AFFIX_IDS = [
  'refracted',
  'volatile',
  'reinforced',
  'silencing',
  'overexposed',
  'bleached_stasis',
] as const;
export type Act4AffixId = (typeof ACT4_AFFIX_IDS)[number];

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

const ACT4_AFFIX_ALIASES: Readonly<Record<string, Act4AffixId>> = {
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

/** Resolves an Act IV affix id, display name, or alias case-insensitively. */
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

export interface ComputedAct4EnemyStats {
  readonly hp: number;
  readonly shield: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly elite: boolean;
  readonly affix: Act4AffixDef | null;
}

/** Computes effective Act IV stats for an enemy archetype with optional elite/affix modifiers. */
export function computeAct4EnemyStats(
  kind: Act4EnemyKind,
  options: { elite?: boolean; affix?: string | null; level?: number } = {},
): ComputedAct4EnemyStats {
  const base = ACT4_ENEMY_ROSTER[kind];
  const level = Math.max(1, options.level ?? 1);
  const levelScale = 1 + 0.18 * (level - 1);
  const resolvedAffix = options.affix ? (resolveAct4Affix(options.affix) ?? null) : null;
  const elite = Boolean(options.elite || resolvedAffix !== null);

  const hpMult = resolvedAffix ? resolvedAffix.hpMult : elite ? ACT4_ELITE_STAT_MULTIPLIERS.hp : 1;
  const damageMult = resolvedAffix
    ? resolvedAffix.damageMult
    : elite
      ? ACT4_ELITE_STAT_MULTIPLIERS.damage
      : 1;
  const radiusMult = resolvedAffix
    ? resolvedAffix.radiusMult
    : elite
      ? ACT4_ELITE_STAT_MULTIPLIERS.radius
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

/** Deterministic check whether a Bleached Stasis invulnerability pulse is active at the given step. */
export function isAct4BleachPulseActive(affix: Act4AffixDef | null, stepIndex: number): boolean {
  if (!affix || affix.pulseCycleSteps <= 0 || affix.pulseInvulnSteps <= 0) return false;
  const normalizedStep = Math.max(0, Math.floor(stepIndex));
  return normalizedStep % affix.pulseCycleSteps < affix.pulseInvulnSteps;
}

export interface Act4BleachMitigationInput {
  readonly hp: number;
  readonly shield: number;
  readonly rawDamage: number;
  readonly armor: number;
  readonly affix: Act4AffixDef | null;
  readonly stepIndex: number;
  readonly incomingStatusKind?: AilmentKind | null;
  readonly incomingStatusBuildup?: number;
}

export interface Act4BleachMitigationResult {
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
 * Resolves incoming damage and status buildup against Act IV Bleached Stasis pulses,
 * Reinforced damage reduction, armor, and shield absorption.
 */
export function applyAct4BleachMitigation(input: Act4BleachMitigationInput): Act4BleachMitigationResult {
  const pulseActive = isAct4BleachPulseActive(input.affix, input.stepIndex);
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
  const drMult = 1 - Math.max(0, Math.min(0.8, input.affix?.damageReductionPct ?? 0));
  const afterDr = positiveDamage * drMult;
  const mitigatedDamage =
    positiveDamage <= 0 ? 0 : Math.max(1, Math.round(afterDr - Math.max(0, input.armor)));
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

export interface Act4VolatileBurstState {
  readonly sourceId: string;
  readonly x: number;
  readonly y: number;
  readonly radiusMeters: number;
  readonly damage: number;
  readonly remainingSteps: number;
  readonly totalDelaySteps: number;
  readonly detonated: boolean;
}

export interface Act4VolatileTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface Act4VolatileHitRecord {
  readonly targetId: string;
  readonly distance: number;
  readonly damage: number;
}

export interface Act4VolatileBurstStepResult {
  readonly state: Act4VolatileBurstState;
  readonly detonatedThisStep: boolean;
  readonly hits: readonly Act4VolatileHitRecord[];
}

/** Creates a delayed deterministic explosive burst when an elite with the volatile affix reaches 0 HP. */
export function createAct4VolatileDeathBurst(input: {
  readonly sourceId: string;
  readonly x: number;
  readonly y: number;
  readonly baseDamage: number;
  readonly affix: Act4AffixDef;
}): Act4VolatileBurstState | null {
  if (input.affix.deathExplosionRadius <= 0 || input.affix.deathExplosionDamageMult <= 0) {
    return null;
  }
  const delaySteps = Math.max(1, input.affix.deathExplosionDelaySteps);
  return {
    sourceId: input.sourceId,
    x: input.x,
    y: input.y,
    radiusMeters: input.affix.deathExplosionRadius,
    damage: Math.max(1, Math.round(input.baseDamage * input.affix.deathExplosionDamageMult)),
    remainingSteps: delaySteps,
    totalDelaySteps: delaySteps,
    detonated: false,
  };
}

/** Advances a volatile death burst timer by one fixed simulation step and evaluates radial hits upon detonation. */
export function stepAct4VolatileDeathBurst(
  state: Act4VolatileBurstState,
  targets: readonly Act4VolatileTarget[] = [],
): Act4VolatileBurstStepResult {
  if (state.detonated) {
    return { state, detonatedThisStep: false, hits: [] };
  }

  const nextRemaining = Math.max(0, state.remainingSteps - 1);
  if (nextRemaining > 0) {
    return {
      state: { ...state, remainingSteps: nextRemaining },
      detonatedThisStep: false,
      hits: [],
    };
  }

  const hits: Act4VolatileHitRecord[] = [];
  for (const target of targets) {
    const distance = Math.hypot(target.x - state.x, target.y - state.y);
    if (distance <= state.radiusMeters + target.radius + 1e-9) {
      hits.push({
        targetId: target.id,
        distance: Number(distance.toFixed(4)),
        damage: state.damage,
      });
    }
  }

  return {
    state: { ...state, remainingSteps: 0, detonated: true },
    detonatedThisStep: true,
    hits,
  };
}

// ============================================================================
// Act IV Bleached Space Zone Mini-Bosses and Capstone Boss Choreography
// ============================================================================

export type Act4BossPhase = 1 | 2 | 3;

export const ACT4_BOSS_PHASE_THRESHOLDS = {
  /** Strictly above 0.50 => Phase 1; <= 0.50 => Phase 2. */
  phase2MaxRatio: 0.5,
  /** At or below 0.25 => Phase 3. */
  phase3MaxRatio: 0.25,
} as const;

export const ACT4_ZONE_BOSS_THRESHOLDS = [0.75, 0.5, 0.25] as const;
export type Act4ZoneBossStage = 0 | 1 | 2 | 3;

export const ACT4_ZONE_BOSS_IDS = ['alabaster_coral', 'compass_vector', 'gold_veined_titan'] as const;
export type Act4ZoneBossId = (typeof ACT4_ZONE_BOSS_IDS)[number];

export const ACT4_CAPSTONE_BOSS_ID = 'ink_colossus' as const;
export type Act4CapstoneBossId = typeof ACT4_CAPSTONE_BOSS_ID;

export type Act4BossPatternId =
  | 'high_voltage_ink_arc'
  | 'overexposure_sweep'
  | 'drafting_grid_salvo'
  | 'cryo_monolith_pulse'
  | 'vellum_shear_cross'
  | 'colossus_whiteout_cataclysm';

export type Act4BossTelegraphShape = 'beam_sweep' | 'arc' | 'salvo' | 'pulse' | 'cross' | 'cataclysm';

export interface Act4BossAttackSpec {
  readonly id: Act4BossPatternId;
  readonly callout: string;
  readonly shape: Act4BossTelegraphShape;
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

export type Act4CapstoneArenaHazard = 'ink_draft_lines' | 'overexposure_grid' | 'cryo_void_collapse';

export interface Act4BossPhaseSpec {
  readonly phase: Act4BossPhase;
  readonly title: string;
  readonly hpRatioUpper: number;
  readonly hpRatioLower: number;
  readonly invulnerabilityStepsOnEntry: number;
  readonly clearsHazardsOnEntry: boolean;
  readonly damageMultiplier: number;
  readonly speedMultiplier: number;
  readonly cadenceMultiplier: number;
  readonly addSpawnCount: number;
  readonly addKind: Act4EnemyKind | null;
  readonly arenaHazard: Act4CapstoneArenaHazard;
  readonly attackSequence: readonly Act4BossPatternId[];
}

export interface Act4ZoneBossSpec {
  readonly id: Act4ZoneBossId;
  readonly name: string;
  readonly tilesetId: 'white_void' | 'schematic_vellum' | 'frost_monolith';
  readonly tacticalBehavior: 'bleached_coral_pulse' | 'drafting_vector_barrage' | 'cryo_gold_fissure';
  readonly maxHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly phaseThresholds: readonly [0.75, 0.5, 0.25];
  readonly transitionInvulnerabilitySteps: number;
  readonly summonCount: number;
  readonly summonKind: Act4EnemyKind;
  readonly hazardKind: Act4CapstoneArenaHazard;
  readonly patterns: readonly Act4BossPatternId[];
  readonly rewardProfileId: 'act4_zone_boss';
}

export interface Act4CapstoneBossSpec {
  readonly id: Act4CapstoneBossId;
  readonly name: string;
  readonly title: string;
  readonly tilesetId: 'hub_bleach' | 'white_void';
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
  readonly rewardProfileId: 'act4_capstone_boss';
  readonly phases: Readonly<Record<Act4BossPhase, Act4BossPhaseSpec>>;
}

export const ACT4_BOSS_STAT_BOUNDS = {
  minZoneBossHp: 1100,
  maxZoneBossHp: 3800,
  minCapstoneHp: 3200,
  maxCapstoneHp: 12000,
  minDamage: 32,
  maxDamage: 220,
  minArmor: 10,
  maxArmor: 60,
  minSpeed: 2.0,
  maxSpeed: 10.0,
  minRadius: 1.1,
  maxRadius: 3.6,
  minWindupSteps: 20,
  maxWindupSteps: 110,
  minActiveSteps: 6,
  maxActiveSteps: 48,
  minRecoverySteps: 14,
  maxRecoverySteps: 60,
  minCooldownSteps: 30,
  maxCooldownSteps: 180,
  maxInvulnerabilitySteps: 180,
} as const;

export const ACT4_CAPSTONE_ATTACK_SPECS: Readonly<Record<Act4BossPatternId, Act4BossAttackSpec>> = {
  high_voltage_ink_arc: {
    id: 'high_voltage_ink_arc',
    callout: 'HIGH-VOLTAGE INK DISCHARGE',
    shape: 'arc',
    windupSteps: 36,
    activeSteps: 12,
    recoverySteps: 24,
    cooldownSteps: 62,
    rangeMeters: 6.8,
    innerRadiusMeters: 0,
    arcRad: 190 * DEG,
    widthMeters: 1.05,
    subCount: 2,
    damageMult: 1.16,
    knockbackMeters: 3.4,
    ailment: 'arc_shock',
  },
  overexposure_sweep: {
    id: 'overexposure_sweep',
    callout: 'BLEACHED OVEREXPOSURE QUAD-BEAM',
    shape: 'beam_sweep',
    windupSteps: ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
    activeSteps: 26,
    recoverySteps: 30,
    cooldownSteps: 86,
    rangeMeters: 20.0,
    innerRadiusMeters: 0,
    arcRad: 360 * DEG,
    widthMeters: 1.15,
    subCount: ACT4_OVEREXPOSURE_BEAM_COUNT,
    damageMult: 1.45,
    knockbackMeters: 2.8,
    ailment: 'thermal_burn',
  },
  drafting_grid_salvo: {
    id: 'drafting_grid_salvo',
    callout: 'SCHEMATIC DRAFTING SALVO',
    shape: 'salvo',
    windupSteps: 46,
    activeSteps: 16,
    recoverySteps: 26,
    cooldownSteps: 76,
    rangeMeters: 16.5,
    innerRadiusMeters: 1.5,
    arcRad: TAU,
    widthMeters: 1.4,
    subCount: 6,
    damageMult: 1.3,
    knockbackMeters: 2.9,
    ailment: 'arc_shock',
  },
  cryo_monolith_pulse: {
    id: 'cryo_monolith_pulse',
    callout: 'CRYO-LOCK MONOLITH PULSE',
    shape: 'pulse',
    windupSteps: 44,
    activeSteps: 14,
    recoverySteps: 28,
    cooldownSteps: 78,
    rangeMeters: 9.0,
    innerRadiusMeters: 0,
    arcRad: TAU,
    widthMeters: 1.3,
    subCount: 1,
    damageMult: 1.24,
    knockbackMeters: 3.2,
    ailment: null,
  },
  vellum_shear_cross: {
    id: 'vellum_shear_cross',
    callout: 'VELLUM ORTHOGONAL SHEAR',
    shape: 'cross',
    windupSteps: 40,
    activeSteps: 14,
    recoverySteps: 24,
    cooldownSteps: 70,
    rangeMeters: 15.0,
    innerRadiusMeters: 0.8,
    arcRad: 90 * DEG,
    widthMeters: 1.2,
    subCount: 4,
    damageMult: 1.36,
    knockbackMeters: 3.4,
    ailment: 'thermal_burn',
  },
  colossus_whiteout_cataclysm: {
    id: 'colossus_whiteout_cataclysm',
    callout: 'COLOSSUS WHITEOUT CATACLYSM',
    shape: 'cataclysm',
    windupSteps: ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
    activeSteps: 30,
    recoverySteps: 34,
    cooldownSteps: 94,
    rangeMeters: 22.0,
    innerRadiusMeters: 0,
    arcRad: TAU,
    widthMeters: 1.35,
    subCount: ACT4_OVEREXPOSURE_BEAM_COUNT,
    damageMult: 1.68,
    knockbackMeters: 3.8,
    ailment: 'arc_shock',
  },
};

export const ACT4_ZONE_BOSS_SPECS: Readonly<Record<Act4ZoneBossId, Act4ZoneBossSpec>> = {
  alabaster_coral: {
    id: 'alabaster_coral',
    name: 'Alabaster Coral',
    tilesetId: 'white_void',
    tacticalBehavior: 'bleached_coral_pulse',
    maxHp: 1850,
    baseDamage: 44,
    armor: 14,
    speed: 3.3,
    radius: 1.52,
    aggroRadius: 21,
    phaseThresholds: ACT4_ZONE_BOSS_THRESHOLDS,
    transitionInvulnerabilitySteps: 60,
    summonCount: 2,
    summonKind: 'drafting_drone',
    hazardKind: 'overexposure_grid',
    patterns: ['overexposure_sweep', 'cryo_monolith_pulse', 'high_voltage_ink_arc'],
    rewardProfileId: 'act4_zone_boss',
  },
  compass_vector: {
    id: 'compass_vector',
    name: 'The Compass Vector',
    tilesetId: 'schematic_vellum',
    tacticalBehavior: 'drafting_vector_barrage',
    maxHp: 2050,
    baseDamage: 48,
    armor: 16,
    speed: 3.7,
    radius: 1.48,
    aggroRadius: 22,
    phaseThresholds: ACT4_ZONE_BOSS_THRESHOLDS,
    transitionInvulnerabilitySteps: 64,
    summonCount: 3,
    summonKind: 'drafting_drone',
    hazardKind: 'ink_draft_lines',
    patterns: ['drafting_grid_salvo', 'vellum_shear_cross', 'overexposure_sweep'],
    rewardProfileId: 'act4_zone_boss',
  },
  gold_veined_titan: {
    id: 'gold_veined_titan',
    name: 'Gold-Veined Monolith',
    tilesetId: 'frost_monolith',
    tacticalBehavior: 'cryo_gold_fissure',
    maxHp: 2350,
    baseDamage: 54,
    armor: 22,
    speed: 2.8,
    radius: 1.72,
    aggroRadius: 20,
    phaseThresholds: ACT4_ZONE_BOSS_THRESHOLDS,
    transitionInvulnerabilitySteps: 72,
    summonCount: 2,
    summonKind: 'cryo_lock_warden',
    hazardKind: 'cryo_void_collapse',
    patterns: ['cryo_monolith_pulse', 'high_voltage_ink_arc', 'vellum_shear_cross'],
    rewardProfileId: 'act4_zone_boss',
  },
};

/** Resolves the Zone Boss stage (0..3) corresponding to 75%, 50%, 25% HP thresholds. */
export function resolveAct4ZoneBossStage(hp: number, maxHp: number): Act4ZoneBossStage {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > 0.75) return 0;
  if (ratio > 0.5) return 1;
  if (ratio > 0.25) return 2;
  return 3;
}

export interface Act4ZoneBossTransition {
  readonly bossId: Act4ZoneBossId;
  readonly previousStage: Act4ZoneBossStage;
  readonly nextStage: Act4ZoneBossStage;
  readonly transitioned: boolean;
  readonly crossedThresholds: readonly (0.75 | 0.5 | 0.25)[];
  readonly invulnerable: boolean;
  readonly invulnerabilitySteps: number;
  readonly clearsExistingHazards: boolean;
  readonly hazardKind: Act4CapstoneArenaHazard;
  readonly summonKind: Act4EnemyKind;
  readonly summonCount: number;
}

/**
 * Evaluates a Bleached Space Zone Boss crossing 75%, 50%, or 25% HP thresholds,
 * clearing transient hazards, entering invulnerability, and spawning reinforcements.
 */
export function evaluateAct4ZoneBossTransition(
  bossId: Act4ZoneBossId,
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act4ZoneBossTransition {
  const spec = ACT4_ZONE_BOSS_SPECS[bossId];
  const previousStage = resolveAct4ZoneBossStage(prevHp, maxHp);
  const nextStage = resolveAct4ZoneBossStage(nextHp, maxHp);
  const crossedThresholds: (0.75 | 0.5 | 0.25)[] = [];

  if (nextStage > previousStage) {
    for (let idx = previousStage; idx < nextStage; idx++) {
      const t = (ACT4_ZONE_BOSS_THRESHOLDS as readonly (0.75 | 0.5 | 0.25)[])[idx];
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
    invulnerabilitySteps: transitioned ? spec.transitionInvulnerabilitySteps : 0,
    clearsExistingHazards: transitioned,
    hazardKind: spec.hazardKind,
    summonKind: spec.summonKind,
    summonCount: transitioned ? spec.summonCount * crossedThresholds.length : 0,
  };
}

export const ACT4_CAPSTONE_BOSS_SPEC: Act4CapstoneBossSpec = {
  id: ACT4_CAPSTONE_BOSS_ID,
  name: 'Ink Colossus',
  title: 'INK COLOSSUS // BLEACHED SPACE CAPSTONE',
  tilesetId: 'white_void',
  maxHp: 4800,
  baseDamage: 58,
  armor: 20,
  speed: 3.5,
  radius: 2.15,
  aggroRadius: 24,
  introSteps: 90,
  staggerThreshold: 260,
  staggerDurationSteps: 90,
  vulnerabilityMult: 1.55,
  rewardProfileId: 'act4_capstone_boss',
  phases: {
    1: {
      phase: 1,
      title: 'Phase I: Schematic Ledger',
      hpRatioUpper: 1.0,
      hpRatioLower: ACT4_BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
      invulnerabilityStepsOnEntry: 0,
      clearsHazardsOnEntry: false,
      damageMultiplier: 1.0,
      speedMultiplier: 1.0,
      cadenceMultiplier: 1.0,
      addSpawnCount: 0,
      addKind: null,
      arenaHazard: 'ink_draft_lines',
      attackSequence: ['high_voltage_ink_arc', 'overexposure_sweep', 'drafting_grid_salvo'],
    },
    2: {
      phase: 2,
      title: 'Phase II: High-Voltage Overexposure',
      hpRatioUpper: ACT4_BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
      hpRatioLower: ACT4_BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
      invulnerabilityStepsOnEntry: 75,
      clearsHazardsOnEntry: true,
      damageMultiplier: 1.28,
      speedMultiplier: 1.16,
      cadenceMultiplier: 0.85,
      addSpawnCount: 2,
      addKind: 'drafting_drone',
      arenaHazard: 'overexposure_grid',
      attackSequence: [
        'overexposure_sweep',
        'drafting_grid_salvo',
        'vellum_shear_cross',
        'high_voltage_ink_arc',
      ],
    },
    3: {
      phase: 3,
      title: 'Phase III: Absolute Bleached Void',
      hpRatioUpper: ACT4_BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
      hpRatioLower: 0,
      invulnerabilityStepsOnEntry: 90,
      clearsHazardsOnEntry: true,
      damageMultiplier: 1.56,
      speedMultiplier: 1.32,
      cadenceMultiplier: 0.72,
      addSpawnCount: 3,
      addKind: 'vellum_phantom',
      arenaHazard: 'cryo_void_collapse',
      attackSequence: [
        'colossus_whiteout_cataclysm',
        'vellum_shear_cross',
        'cryo_monolith_pulse',
        'drafting_grid_salvo',
      ],
    },
  },
};

/** Resolves the Act IV Capstone Boss phase (1, 2, or 3) from current and maximum HP. */
export function resolveAct4BossPhase(hp: number, maxHp: number): Act4BossPhase {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > ACT4_BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 1;
  if (ratio > ACT4_BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 2;
  return 3;
}

export interface Act4BossPhaseTransition {
  readonly previousPhase: Act4BossPhase;
  readonly nextPhase: Act4BossPhase;
  readonly transitioned: boolean;
  readonly invulnerabilitySteps: number;
  readonly clearsExistingHazards: boolean;
  readonly addSpawnCount: number;
  readonly addKind: Act4EnemyKind | null;
  readonly arenaHazard: Act4CapstoneArenaHazard;
}

/** Computes deterministic phase transition metadata when damage crosses Capstone Boss HP thresholds. */
export function evaluateAct4BossPhaseTransition(
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act4BossPhaseTransition {
  const previousPhase = resolveAct4BossPhase(prevHp, maxHp);
  const nextPhase = resolveAct4BossPhase(nextHp, maxHp);
  const transitioned = nextPhase > previousPhase;
  const targetSpec = ACT4_CAPSTONE_BOSS_SPEC.phases[nextPhase];

  return {
    previousPhase,
    nextPhase,
    transitioned,
    invulnerabilitySteps: transitioned ? targetSpec.invulnerabilityStepsOnEntry : 0,
    clearsExistingHazards: transitioned && targetSpec.clearsHazardsOnEntry,
    addSpawnCount: transitioned ? targetSpec.addSpawnCount : 0,
    addKind: transitioned ? targetSpec.addKind : null,
    arenaHazard: targetSpec.arenaHazard,
  };
}

export interface ScaledAct4BossAttackPlan {
  readonly phase: Act4BossPhase;
  readonly patternId: Act4BossPatternId;
  readonly spec: Act4BossAttackSpec;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly damage: number;
}

/** Resolves the deterministic attack pattern and phase-scaled timings for a Capstone sequence index. */
export function resolveAct4CapstoneAttack(
  phase: Act4BossPhase,
  sequenceIndex: number,
): ScaledAct4BossAttackPlan {
  const phaseSpec = ACT4_CAPSTONE_BOSS_SPEC.phases[phase];
  const idx = Math.abs(Math.floor(sequenceIndex)) % phaseSpec.attackSequence.length;
  const patternId = phaseSpec.attackSequence[idx] ?? 'high_voltage_ink_arc';
  const spec = ACT4_CAPSTONE_ATTACK_SPECS[patternId];
  const cadence = phaseSpec.cadenceMultiplier;
  const windupSteps =
    spec.shape === 'beam_sweep' || spec.shape === 'cataclysm'
      ? spec.windupSteps
      : Math.max(ACT4_BOSS_STAT_BOUNDS.minWindupSteps, Math.round(spec.windupSteps * cadence));

  return {
    phase,
    patternId,
    spec,
    windupSteps,
    activeSteps: spec.activeSteps,
    recoverySteps: Math.max(ACT4_BOSS_STAT_BOUNDS.minRecoverySteps, Math.round(spec.recoverySteps * cadence)),
    cooldownSteps: Math.max(ACT4_BOSS_STAT_BOUNDS.minCooldownSteps, Math.round(spec.cooldownSteps * cadence)),
    damage: Math.round(ACT4_CAPSTONE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
  };
}

// ============================================================================
// Capstone Boss Multi-Stage Overexposure Sweep State Machine
// ============================================================================

export type Act4OverexposureSweepStage = 'telegraph' | 'firing' | 'recovery' | 'complete';

export interface Act4OverexposureRay {
  readonly index: 0 | 1 | 2 | 3;
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly widthMeters: number;
  readonly damage: number;
}

export interface Act4OverexposureSweepState {
  readonly stage: Act4OverexposureSweepStage;
  readonly phase: Act4BossPhase;
  readonly elapsedSteps: number;
  readonly telegraphSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly originX: number;
  readonly originY: number;
  readonly baseAngleRad: number;
  readonly sweepRateRadPerStep: number;
  readonly rangeMeters: number;
  readonly beamWidthMeters: number;
  readonly beamDamage: number;
  readonly beams: readonly Act4OverexposureRay[];
}

export interface Act4BeamTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface Act4BeamHitRecord {
  readonly targetId: string;
  readonly damage: number;
  readonly beamIndices: readonly number[];
}

export interface Act4OverexposureSweepStepResult {
  readonly state: Act4OverexposureSweepState;
  readonly firedThisStep: boolean;
  readonly hits: readonly Act4BeamHitRecord[];
}

function buildQuadOverexposureBeams(
  originX: number,
  originY: number,
  baseAngleRad: number,
  rangeMeters: number,
  widthMeters: number,
  damage: number,
): readonly Act4OverexposureRay[] {
  const indices: readonly [0, 1, 2, 3] = [0, 1, 2, 3];
  return indices.map((index) => {
    const angle = baseAngleRad + (index * TAU) / ACT4_OVEREXPOSURE_BEAM_COUNT;
    return {
      index,
      startX: Number(originX.toFixed(4)),
      startY: Number(originY.toFixed(4)),
      endX: Number((originX + Math.cos(angle) * rangeMeters).toFixed(4)),
      endY: Number((originY + Math.sin(angle) * rangeMeters).toFixed(4)),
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

/** Creates the initial 1.5s (90-step) multi-stage overexposure quad-beam telegraph state. */
export function createAct4OverexposureSweepState(input: {
  readonly phase?: Act4BossPhase;
  readonly originX: number;
  readonly originY: number;
  readonly baseAngleRad?: number;
  readonly sweepRateRadPerStep?: number;
}): Act4OverexposureSweepState {
  const phase = input.phase ?? 1;
  const spec = ACT4_CAPSTONE_ATTACK_SPECS.overexposure_sweep;
  const phaseSpec = ACT4_CAPSTONE_BOSS_SPEC.phases[phase];
  const beamDamage = Math.round(
    ACT4_CAPSTONE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier,
  );

  return {
    stage: 'telegraph',
    phase,
    elapsedSteps: 0,
    telegraphSteps: ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
    activeSteps: spec.activeSteps,
    recoverySteps: spec.recoverySteps,
    originX: input.originX,
    originY: input.originY,
    baseAngleRad: normalizeAngleRad(input.baseAngleRad ?? 0),
    sweepRateRadPerStep: input.sweepRateRadPerStep ?? 1.5 * DEG,
    rangeMeters: spec.rangeMeters,
    beamWidthMeters: spec.widthMeters,
    beamDamage,
    beams: [],
  };
}

/**
 * Advances the Capstone Boss overexposure sweep attack by one fixed simulation step.
 * After the 90-step telegraph completes, four rotating bleached beams fire across the arena.
 */
export function stepAct4OverexposureSweepState(
  state: Act4OverexposureSweepState,
  targets: readonly Act4BeamTarget[] = [],
): Act4OverexposureSweepStepResult {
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

    const beams = buildQuadOverexposureBeams(
      state.originX,
      state.originY,
      state.baseAngleRad,
      state.rangeMeters,
      state.beamWidthMeters,
      state.beamDamage,
    );
    const hits = evaluateOverexposureBeamHits(beams, targets);
    return {
      state: {
        ...state,
        stage: 'firing',
        elapsedSteps: nextElapsed,
        beams,
      },
      firedThisStep: true,
      hits,
    };
  }

  if (state.stage === 'firing') {
    const firingEnd = state.telegraphSteps + state.activeSteps;
    if (nextElapsed < firingEnd) {
      const nextAngle = normalizeAngleRad(state.baseAngleRad + state.sweepRateRadPerStep);
      const beams = buildQuadOverexposureBeams(
        state.originX,
        state.originY,
        nextAngle,
        state.rangeMeters,
        state.beamWidthMeters,
        state.beamDamage,
      );
      const hits = evaluateOverexposureBeamHits(beams, targets);
      return {
        state: {
          ...state,
          elapsedSteps: nextElapsed,
          baseAngleRad: nextAngle,
          beams,
        },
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
  const nextStage: Act4OverexposureSweepStage = nextElapsed >= recoveryEnd ? 'complete' : 'recovery';
  return {
    state: { ...state, stage: nextStage, elapsedSteps: nextElapsed, beams: [] },
    firedThisStep: false,
    hits: [],
  };
}

function evaluateOverexposureBeamHits(
  beams: readonly Act4OverexposureRay[],
  targets: readonly Act4BeamTarget[],
): readonly Act4BeamHitRecord[] {
  const hits: Act4BeamHitRecord[] = [];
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
// Tier 5 Reward Drop Metadata (Blueprint & Bleached Space)
// ============================================================================

export type Act4RewardProfileId = 'act4_common' | 'act4_elite' | 'act4_zone_boss' | 'act4_capstone_boss';

export interface Act4RelicMeta {
  readonly id: string;
  readonly name: string;
  readonly slot: 'weapon' | 'chest' | 'gloves' | 'lanyard';
  readonly tier: 5;
  readonly sourceBossId: Act4ZoneBossId | Act4CapstoneBossId;
  readonly summary: string;
}

export const ACT4_RELIC_CATALOG: readonly Act4RelicMeta[] = [
  {
    id: 'alabaster_coral_aperture',
    name: 'Alabaster Coral Aperture',
    slot: 'lanyard',
    tier: 5,
    sourceBossId: 'alabaster_coral',
    summary: 'Converts excess Compliance buildup into bleached overexposure shockwaves.',
  },
  {
    id: 'compass_vector_drafting_rig',
    name: 'Compass Vector Drafting Rig',
    slot: 'gloves',
    tier: 5,
    sourceBossId: 'compass_vector',
    summary: 'Projects predictive intercept markers and accelerates ranged volley cadence.',
  },
  {
    id: 'gold_veined_cryo_plate',
    name: 'Gold-Veined Cryo Plate',
    slot: 'chest',
    tier: 5,
    sourceBossId: 'gold_veined_titan',
    summary: 'Surrounds the rig with a regenerating cryo-lock barrier that chills attackers.',
  },
  {
    id: 'ink_colossus_overexposure_cannon',
    name: 'Ink Colossus Overexposure Cannon',
    slot: 'weapon',
    tier: 5,
    sourceBossId: 'ink_colossus',
    summary: "Director's Cut high-voltage rail-cannon firing sweeping bleached-ink arcs.",
  },
] as const;

export interface Act4RewardDropProfile {
  readonly id: Act4RewardProfileId;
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

export const ACT4_REWARD_DROP_BOUNDS = {
  minTier: 4 as Tier,
  maxTier: 5 as Tier,
  maxGuaranteedItems: 5,
  maxScrip: 1100,
  maxTape: 90,
} as const;

export const ACT4_REWARD_PROFILES: Readonly<Record<Act4RewardProfileId, Act4RewardDropProfile>> = {
  act4_common: {
    id: 'act4_common',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 0,
    bonusItemChance: 0.38,
    guaranteedTier5Count: 0,
    tierWeights: { 4: 75, 5: 25 },
    scripMin: 32,
    scripMax: 68,
    tapeMin: 3,
    tapeMax: 8,
    redactionChance: 0.1,
    relicPoolIds: [],
  },
  act4_elite: {
    id: 'act4_elite',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 1,
    bonusItemChance: 0.56,
    guaranteedTier5Count: 0,
    tierWeights: { 4: 55, 5: 45 },
    scripMin: 110,
    scripMax: 195,
    tapeMin: 9,
    tapeMax: 19,
    redactionChance: 0.34,
    relicPoolIds: ['alabaster_coral_aperture', 'compass_vector_drafting_rig', 'gold_veined_cryo_plate'],
  },
  act4_zone_boss: {
    id: 'act4_zone_boss',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 2,
    bonusItemChance: 0.8,
    guaranteedTier5Count: 1,
    tierWeights: { 4: 35, 5: 65 },
    scripMin: 260,
    scripMax: 420,
    tapeMin: 22,
    tapeMax: 38,
    redactionChance: 0.65,
    relicPoolIds: ['alabaster_coral_aperture', 'compass_vector_drafting_rig', 'gold_veined_cryo_plate'],
  },
  act4_capstone_boss: {
    id: 'act4_capstone_boss',
    minItemTier: 5,
    maxItemTier: 5,
    guaranteedItemCount: 3,
    bonusItemChance: 1.0,
    guaranteedTier5Count: 3,
    tierWeights: { 5: 100 },
    scripMin: 520,
    scripMax: 860,
    tapeMin: 38,
    tapeMax: 68,
    redactionChance: 0.95,
    relicPoolIds: [
      'ink_colossus_overexposure_cannon',
      'alabaster_coral_aperture',
      'compass_vector_drafting_rig',
      'gold_veined_cryo_plate',
    ],
  },
};

export interface Act4RolledItemMeta {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Act4RolledRewardMetadata {
  readonly profileId: Act4RewardProfileId;
  readonly seed: number;
  readonly items: readonly Act4RolledItemMeta[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/** Deterministically rolls Act IV Tier 5 reward metadata for a given profile and seed. */
export function rollAct4RewardDrop(
  profileId: Act4RewardProfileId,
  seed: number,
  options: { bossId?: Act4ZoneBossId | Act4CapstoneBossId } = {},
): Act4RolledRewardMetadata {
  const profile = ACT4_REWARD_PROFILES[profileId];
  const rng = createRng(deriveSeed(seed, `act4_reward:${profileId}:${options.bossId ?? 'default'}`));

  const weightedTiers = (Object.entries(profile.tierWeights) as [string, number | undefined][])
    .filter((entry): entry is [string, number] => (entry[1] ?? 0) > 0)
    .map(([tierStr, weight]) => ({ tier: Number(tierStr) as Tier, weight }));

  const pickTier = (): Tier => rng.weighted(weightedTiers, (entry) => entry.weight).tier;
  const pickRelic = (tier: Tier): string | null => {
    if (tier < 5) return null;
    if (options.bossId) {
      const bossRelic = ACT4_RELIC_CATALOG.find((relic) => relic.sourceBossId === options.bossId);
      if (bossRelic) return bossRelic.id;
    }
    const matching = ACT4_RELIC_CATALOG.filter(
      (relic) => relic.tier === tier && profile.relicPoolIds.includes(relic.id),
    );
    if (matching.length > 0) return rng.pick(matching).id;
    if (profile.relicPoolIds.length === 0) return null;
    return rng.pick(profile.relicPoolIds);
  };

  const items: Act4RolledItemMeta[] = [];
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
// Deterministic 1/60s Act IV Encounter Step Harness
// ============================================================================

export interface Act4SimEnemyEntity {
  readonly id: string;
  readonly kind: Act4EnemyKind;
  readonly x: number;
  readonly y: number;
  readonly facingRad: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly shield: number;
  readonly barrier: number;
  readonly speed: number;
  readonly damage: number;
  readonly armor: number;
  readonly radius: number;
  readonly affixId: Act4AffixId | null;
  readonly cloaked: boolean;
  readonly attackTimerSteps: number;
}

export interface Act4SimArenaHazard {
  readonly id: string;
  readonly kind: Act4CapstoneArenaHazard;
  readonly x: number;
  readonly y: number;
  readonly radiusMeters: number;
  readonly remainingSteps: number;
}

export interface Act4SimZoneBossState {
  readonly id: Act4ZoneBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly stage: Act4ZoneBossStage;
  readonly invulnerabilitySteps: number;
  readonly summonTotal: number;
}

export interface Act4SimCapstoneBossState {
  readonly id: Act4CapstoneBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly phase: Act4BossPhase;
  readonly invulnerabilitySteps: number;
  readonly sequenceIndex: number;
  readonly telegraphTimerSteps: number;
  readonly sweepState: Act4OverexposureSweepState;
}

export interface Act4EncounterSimState {
  readonly seed: number;
  readonly stepCount: number;
  readonly player: {
    readonly x: number;
    readonly y: number;
    readonly vx: number;
    readonly vy: number;
    readonly hp: number;
    readonly maxHp: number;
    readonly resource: number;
    readonly maxResource: number;
    readonly radius: number;
    readonly chillStacks: number;
    readonly vulnerabilitySteps: number;
  };
  readonly enemies: readonly Act4SimEnemyEntity[];
  readonly projectiles: readonly Act4DraftingProjectile[];
  readonly volatileBursts: readonly Act4VolatileBurstState[];
  readonly hazards: readonly Act4SimArenaHazard[];
  readonly zoneBoss: Act4SimZoneBossState;
  readonly capstoneBoss: Act4SimCapstoneBossState;
}

export interface Act4EncounterSimInput {
  readonly moveX: number;
  readonly moveY: number;
  readonly fire: boolean;
}

/** Creates a deterministic Act IV Bleached Space simulation state for a given seed. */
export function createAct4EncounterSim(seed: number): Act4EncounterSimState {
  const rng = createRng(deriveSeed(seed, 'act4_encounter_init'));
  const eliteAffix = rollAct4EliteAffix(seed, 'white_void');

  const enemies: Act4SimEnemyEntity[] = ACT4_ENEMY_KINDS.map((kind, idx) => {
    const isElite = idx === 1;
    const stats = computeAct4EnemyStats(kind, {
      elite: isElite,
      affix: isElite ? eliteAffix.id : null,
      level: 1,
    });
    const angle = (idx * TAU) / ACT4_ENEMY_KINDS.length + rng.range(-0.18, 0.18);
    const dist = 5.0 + idx * 1.2;
    const def = ACT4_ENEMY_ROSTER[kind];
    const initialBarrier =
      kind === 'monochrome_auditor' && def.mechanic.kind === 'monochrome_audit'
        ? Math.round(def.mechanic.barrierMax * 0.5)
        : 0;
    const initialShield =
      kind === 'cryo_lock_warden' && def.mechanic.kind === 'cryo_lock_denial'
        ? Math.max(stats.shield, def.mechanic.shieldHp)
        : stats.shield;
    return {
      id: `${kind}_${idx}`,
      kind,
      x: Number((Math.cos(angle) * dist).toFixed(4)),
      y: Number((Math.sin(angle) * dist).toFixed(4)),
      facingRad: normalizeAngleRad(angle + Math.PI),
      hp: stats.hp,
      maxHp: stats.hp,
      shield: initialShield,
      barrier: initialBarrier,
      speed: stats.speed,
      damage: stats.damage,
      armor: stats.armor,
      radius: stats.radius,
      affixId: isElite ? eliteAffix.id : null,
      cloaked: kind === 'vellum_phantom',
      attackTimerSteps: def.attackCooldown,
    };
  });

  const zoneBossSpec = ACT4_ZONE_BOSS_SPECS.alabaster_coral;
  const capstoneSpec = ACT4_CAPSTONE_BOSS_SPEC;

  return {
    seed,
    stepCount: 0,
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      hp: 500,
      maxHp: 500,
      resource: 100,
      maxResource: 100,
      radius: 0.45,
      chillStacks: 0,
      vulnerabilitySteps: 0,
    },
    enemies,
    projectiles: [],
    volatileBursts: [],
    hazards: [
      {
        id: 'initial_ink_line_0',
        kind: 'ink_draft_lines',
        x: 6,
        y: 2,
        radiusMeters: 2.2,
        remainingSteps: 600,
      },
    ],
    zoneBoss: {
      id: zoneBossSpec.id,
      x: 10,
      y: -4,
      hp: zoneBossSpec.maxHp,
      maxHp: zoneBossSpec.maxHp,
      stage: 0,
      invulnerabilitySteps: 0,
      summonTotal: 0,
    },
    capstoneBoss: {
      id: capstoneSpec.id,
      x: 14,
      y: 0,
      hp: capstoneSpec.maxHp,
      maxHp: capstoneSpec.maxHp,
      phase: 1,
      invulnerabilitySteps: 0,
      sequenceIndex: 0,
      telegraphTimerSteps: ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
      sweepState: createAct4OverexposureSweepState({
        phase: 1,
        originX: 14,
        originY: 0,
        baseAngleRad: 0,
      }),
    },
  };
}

/**
 * Advances the deterministic Act IV Bleached Space encounter by one fixed simulation step (1/60s).
 */
export function stepAct4EncounterSim(
  state: Act4EncounterSimState,
  input: Act4EncounterSimInput,
  dt: number = ACT4_STEP_SECONDS,
): Act4EncounterSimState {
  const nextStep = state.stepCount + 1;
  const moveMag = Math.hypot(input.moveX, input.moveY);
  const moveNx = moveMag > 1e-6 ? input.moveX / moveMag : 0;
  const moveNy = moveMag > 1e-6 ? input.moveY / moveMag : 0;
  const playerSpeed = 5.2;
  const playerVx = Number((moveNx * playerSpeed).toFixed(4));
  const playerVy = Number((moveNy * playerSpeed).toFixed(4));
  const playerX = Number((state.player.x + playerVx * dt).toFixed(4));
  const playerY = Number((state.player.y + playerVy * dt).toFixed(4));

  let playerHp = state.player.hp;
  let playerResource = state.player.resource;
  let chillStacks = Math.max(0, Number((state.player.chillStacks - 0.05).toFixed(3)));
  let vulnerabilitySteps = Math.max(0, state.player.vulnerabilitySteps - 1);

  // Advance active projectiles
  const projectiles: Act4DraftingProjectile[] = [];
  for (const proj of state.projectiles) {
    const nextRem = proj.remainingSteps - 1;
    if (nextRem <= 0) continue;
    const nx = Number((proj.x + proj.vx * dt).toFixed(4));
    const ny = Number((proj.y + proj.vy * dt).toFixed(4));
    if (Math.hypot(nx - playerX, ny - playerY) <= proj.radius + state.player.radius) {
      playerHp = Math.max(0, playerHp - Math.round(proj.damage * 0.2));
      continue;
    }
    projectiles.push({ ...proj, x: nx, y: ny, remainingSteps: nextRem });
  }

  // Advance active volatile death bursts
  const volatileBursts: Act4VolatileBurstState[] = [];
  for (const burst of state.volatileBursts) {
    const res = stepAct4VolatileDeathBurst(burst, [
      { id: 'player', x: playerX, y: playerY, radius: state.player.radius },
    ]);
    for (const hit of res.hits) {
      if (hit.targetId === 'player') {
        playerHp = Math.max(0, playerHp - Math.round(hit.damage * 0.25));
      }
    }
    if (!res.state.detonated) {
      volatileBursts.push(res.state);
    }
  }

  // Advance existing hazards
  let hazards: Act4SimArenaHazard[] = state.hazards
    .map((h) => ({ ...h, remainingSteps: h.remainingSteps - 1 }))
    .filter((h) => h.remainingSteps > 0);

  const enemies: Act4SimEnemyEntity[] = [];
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = playerX - enemy.x;
    const dy = playerY - enemy.y;
    const dist = Math.hypot(dx, dy);
    const dirX = dist > 1e-6 ? dx / dist : 1;
    const dirY = dist > 1e-6 ? dy / dist : 0;
    const facingRad = normalizeAngleRad(Math.atan2(dirY, dirX));
    const def = ACT4_ENEMY_ROSTER[enemy.kind];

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
    let nextBarrier = enemy.barrier;
    let nextCloaked = enemy.cloaked;
    let nextTimer = enemy.attackTimerSteps - 1;

    if (input.fire) {
      const affix = enemy.affixId ? ACT4_AFFIX_DEFS[enemy.affixId] : null;
      const incomingAngle = normalizeAngleRad(facingRad + Math.PI);
      let rawDmg = 24;
      if (enemy.kind === 'cryo_lock_warden' && nextShield > 0) {
        const shieldBlock = evaluateAct4CryoShieldBlock({
          wardenFacingRad: facingRad,
          shieldActive: true,
          shieldHp: nextShield,
          incomingTravelAngleRad: incomingAngle,
          incomingDamage: rawDmg,
        });
        nextShield = shieldBlock.nextShieldHp;
        rawDmg = shieldBlock.hpDamage;
      }
      if (rawDmg > 0) {
        const hit = applyAct4BleachMitigation({
          hp: nextHp,
          shield: nextShield,
          rawDamage: rawDmg,
          armor: enemy.armor,
          affix,
          stepIndex: nextStep,
        });
        nextHp = hit.nextHp;
        nextShield = hit.nextShield;
      }
      if (nextHp <= 0 && affix && affix.deathExplosionRadius > 0) {
        const burst = createAct4VolatileDeathBurst({
          sourceId: enemy.id,
          x: nextX,
          y: nextY,
          baseDamage: enemy.damage,
          affix,
        });
        if (burst) volatileBursts.push(burst);
      }
    }

    if (enemy.kind === 'drafting_drone' && nextTimer <= 0) {
      const volley = evaluateAct4DraftingDroneVolley({
        droneX: nextX,
        droneY: nextY,
        playerX,
        playerY,
        playerVx,
        playerVy,
        baseDamage: enemy.damage,
      });
      projectiles.push(...volley.projectiles);
      nextTimer = def.attackCooldown;
    } else if (enemy.kind === 'cryo_lock_warden' && nextTimer <= 0) {
      const pulse = evaluateAct4CryoLockPulse({
        wardenX: nextX,
        wardenY: nextY,
        shieldActive: nextShield > 0,
        targets: [{ id: 'player', x: playerX, y: playerY, currentChill: chillStacks }],
      });
      if (pulse.triggered && pulse.hits[0]) {
        chillStacks = pulse.hits[0].nextChill;
      }
      nextTimer = def.attackCooldown;
    } else if (enemy.kind === 'vellum_phantom' && nextCloaked && dist <= def.attackRange) {
      const ambush = resolveAct4VellumPhantomAmbush({
        cloaked: nextCloaked,
        distanceToTarget: dist,
        baseDamage: enemy.damage,
      });
      if (ambush.ambushed) {
        nextCloaked = ambush.nextCloaked;
        vulnerabilitySteps = Math.max(vulnerabilitySteps, ambush.vulnerabilityDurationSteps);
        playerHp = Math.max(0, playerHp - Math.round(ambush.burstDamage * 0.2));
      }
    } else if (enemy.kind === 'monochrome_auditor') {
      const audit = evaluateAct4MonochromeAuditStep({
        auditorX: nextX,
        auditorY: nextY,
        auditorBarrier: nextBarrier,
        playerX,
        playerY,
        playerResource,
      });
      playerResource = audit.nextPlayerResource;
      nextBarrier = audit.nextAuditorBarrier;
    }

    if (nextTimer <= 0) {
      nextTimer = def.attackCooldown;
    }

    if (nextHp > 0) {
      enemies.push({
        ...enemy,
        x: nextX,
        y: nextY,
        facingRad,
        hp: nextHp,
        shield: nextShield,
        barrier: nextBarrier,
        cloaked: nextCloaked,
        attackTimerSteps: nextTimer,
      });
    }
  }

  // Advance Zone Boss HP and 75/50/25% threshold transitions
  let zoneBossInvuln = Math.max(0, state.zoneBoss.invulnerabilitySteps - 1);
  let zoneBossHp = state.zoneBoss.hp;
  if (input.fire && zoneBossInvuln <= 0 && zoneBossHp > 0) {
    zoneBossHp = Math.max(0, zoneBossHp - 18);
  }
  const zoneTrans = evaluateAct4ZoneBossTransition(
    state.zoneBoss.id,
    state.zoneBoss.hp,
    zoneBossHp,
    state.zoneBoss.maxHp,
  );
  if (zoneTrans.transitioned) {
    zoneBossInvuln = zoneTrans.invulnerabilitySteps;
  }

  // Advance Capstone Boss 3-phase transitions and multi-stage overexposure sweep
  let capInvuln = Math.max(0, state.capstoneBoss.invulnerabilitySteps - 1);
  let capHp = state.capstoneBoss.hp;
  if (input.fire && capInvuln <= 0 && capHp > 0) {
    capHp = Math.max(0, capHp - 24);
  }
  const capTrans = evaluateAct4BossPhaseTransition(state.capstoneBoss.hp, capHp, state.capstoneBoss.maxHp);
  if (capTrans.transitioned) {
    capInvuln = capTrans.invulnerabilitySteps;
    if (capTrans.clearsExistingHazards) {
      hazards = [
        {
          id: `phase_${capTrans.nextPhase}_${capTrans.arenaHazard}_${nextStep}`,
          kind: capTrans.arenaHazard,
          x: state.capstoneBoss.x,
          y: state.capstoneBoss.y,
          radiusMeters: 4.5,
          remainingSteps: 480,
        },
      ];
    }
    if (capTrans.addKind && capTrans.addSpawnCount > 0) {
      const addDef = ACT4_ENEMY_ROSTER[capTrans.addKind];
      const addStats = computeAct4EnemyStats(capTrans.addKind);
      for (let i = 0; i < capTrans.addSpawnCount; i++) {
        const angle = (i * TAU) / capTrans.addSpawnCount;
        enemies.push({
          id: `boss_add_p${capTrans.nextPhase}_${capTrans.addKind}_${nextStep}_${i}`,
          kind: capTrans.addKind,
          x: Number((state.capstoneBoss.x + Math.cos(angle) * 3.5).toFixed(4)),
          y: Number((state.capstoneBoss.y + Math.sin(angle) * 3.5).toFixed(4)),
          facingRad: normalizeAngleRad(angle + Math.PI),
          hp: addStats.hp,
          maxHp: addStats.hp,
          shield: addStats.shield,
          barrier: 0,
          speed: addStats.speed,
          damage: addStats.damage,
          armor: addStats.armor,
          radius: addStats.radius,
          affixId: null,
          cloaked: capTrans.addKind === 'vellum_phantom',
          attackTimerSteps: addDef.attackCooldown,
        });
      }
    }
  }

  const sweepStep = stepAct4OverexposureSweepState(state.capstoneBoss.sweepState, [
    { id: 'player', x: playerX, y: playerY, radius: state.player.radius },
  ]);
  for (const hit of sweepStep.hits) {
    if (hit.targetId === 'player' && sweepStep.firedThisStep) {
      playerHp = Math.max(0, playerHp - Math.round(hit.damage * 0.3));
    }
  }

  let nextSweepState = sweepStep.state;
  let nextSeq = state.capstoneBoss.sequenceIndex;
  if (nextSweepState.stage === 'complete') {
    nextSeq += 1;
    nextSweepState = createAct4OverexposureSweepState({
      phase: capTrans.nextPhase,
      originX: state.capstoneBoss.x,
      originY: state.capstoneBoss.y,
      baseAngleRad: nextSeq * 0.4,
    });
  }

  const telegraphTimerSteps =
    nextSweepState.stage === 'telegraph'
      ? Math.max(0, nextSweepState.telegraphSteps - nextSweepState.elapsedSteps)
      : 0;

  return {
    seed: state.seed,
    stepCount: nextStep,
    player: {
      x: playerX,
      y: playerY,
      vx: playerVx,
      vy: playerVy,
      hp: playerHp,
      maxHp: state.player.maxHp,
      resource: playerResource,
      maxResource: state.player.maxResource,
      radius: state.player.radius,
      chillStacks,
      vulnerabilitySteps,
    },
    enemies,
    projectiles,
    volatileBursts,
    hazards,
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
      sweepState: nextSweepState,
    },
  };
}
