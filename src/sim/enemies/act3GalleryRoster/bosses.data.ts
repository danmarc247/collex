/** Sector III zone bosses and capstone boss: thresholds, stat bounds and attack tables. */

import { DEG, TAU } from '../../math/angles';
import type { AilmentKind } from '../roster';
import {
  ACT3_CAPSTONE_BOSS_ID,
  type Act3CapstoneBossId,
  type Act3EnemyKind,
  type Act3ZoneBossId,
} from './ids';
import { ACT3_BEAM_SPLIT_CONVERGING_COUNT, ACT3_BEAM_SPLIT_TELEGRAPH_STEPS } from './timing';

export type Act3BossPhase = 1 | 2 | 3;

export const ACT3_BOSS_PHASE_THRESHOLDS = {
  /** Strictly above 0.66 => Phase 1; <= 0.66 => Phase 2. */
  phase2MaxRatio: 0.66,
  /** At or below 0.33 => Phase 3. */
  phase3MaxRatio: 0.33,
} as const;

export const ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS = [0.75, 0.5, 0.25] as const;
export type Act3ZoneBossRefractionStage = 0 | 1 | 2 | 3;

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
    name: 'Ultraviolet Regulator',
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
