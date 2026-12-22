/** Act II enemy archetypes: stat bounds, the roster table and its name aliases. */

import type { EnemyCombatRole, EnemyTacticalRole } from '../roster';
import type { Act2EnemyKind, Act2RewardProfileId } from './ids';
import { DEG } from './units';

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

export const ACT2_ENEMY_ALIASES: Readonly<Record<string, Act2EnemyKind>> = {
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
