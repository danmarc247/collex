/** Act IV enemy archetypes: stat bounds, the roster table and its name aliases. */

import { DEG } from '../geometry';
import type { EnemyCombatRole, EnemyTacticalRole } from '../roster';
import type { Act4EnemyKind, Act4RewardProfileId } from './ids';
import { ACT4_DRAFTING_FIRE_INTERVAL_STEPS } from './timing';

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

export const ACT4_ENEMY_ALIASES: Readonly<Record<string, Act4EnemyKind>> = {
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
