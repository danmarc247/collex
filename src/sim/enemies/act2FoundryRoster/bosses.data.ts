/** Sector II zone bosses and capstone boss: thresholds, name aliases, stat bounds and attack tables. */

import { DEG, TAU } from '../../math/angles';
import type { AilmentKind } from '../roster';
import {
  ACT2_CAPSTONE_BOSS_ID,
  type Act2CapstoneBossId,
  type Act2EnemyKind,
  type Act2ZoneBossId,
} from './constants';

export type Act2BossPhase = 1 | 2 | 3;

export const ACT2_BOSS_PHASE_THRESHOLDS = {
  /** Strictly above 0.66 => Phase 1; <= 0.66 => Phase 2. */
  phase2MaxRatio: 0.66,
  /** At or below 0.33 => Phase 3. */
  phase3MaxRatio: 0.33,
} as const;

export const ACT2_BOSS_ID_ALIASES: Readonly<Record<string, Act2ZoneBossId | Act2CapstoneBossId>> = {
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

/** Resolves any Sector II zone or capstone boss ID, canonical alias, or zone ID to its Sector II spec ID. */
export function resolveAct2BossId(key: string): Act2ZoneBossId | Act2CapstoneBossId | undefined {
  return ACT2_BOSS_ID_ALIASES[key.trim().toLowerCase()];
}
