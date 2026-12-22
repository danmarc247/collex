/** Act III enemy archetypes: stat bounds, the roster table and its name aliases. */

import { DEG } from '../geometry';
import type { EnemyCombatRole, EnemyTacticalRole } from '../roster';
import type { Act3EnemyKind, Act3RewardProfileId } from './ids';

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

export const ACT3_ENEMY_ALIASES: Readonly<Record<string, Act3EnemyKind>> = {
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
