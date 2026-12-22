/** Act V enemy archetypes: stat bounds, the roster table and its name aliases. */

import type { EnemyCombatRole, EnemyTacticalRole } from '../roster';
import type { Act5EnemyKind, Act5RewardProfileId } from './ids';
import { ACT5_TEMPORAL_DISTORTION_DURATION_STEPS } from './timing';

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

export const ACT5_ENEMY_ALIASES: Readonly<Record<string, Act5EnemyKind>> = {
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
