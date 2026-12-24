/** Sector IV zone bosses and capstone boss: thresholds, stat bounds and attack tables. */

import { DEG, TAU } from '../../math/angles';
import type { AilmentKind } from '../roster';
import {
  ACT4_CAPSTONE_BOSS_ID,
  type Act4CapstoneBossId,
  type Act4EnemyKind,
  type Act4ZoneBossId,
} from './ids';
import { ACT4_OVEREXPOSURE_BEAM_COUNT, ACT4_OVEREXPOSURE_TELEGRAPH_STEPS } from './timing';

export type Act4BossPhase = 1 | 2 | 3;

export const ACT4_BOSS_PHASE_THRESHOLDS = {
  /** Strictly above 0.50 => Phase 1; <= 0.50 => Phase 2. */
  phase2MaxRatio: 0.5,
  /** At or below 0.25 => Phase 3. */
  phase3MaxRatio: 0.25,
} as const;

export const ACT4_ZONE_BOSS_THRESHOLDS = [0.75, 0.5, 0.25] as const;
export type Act4ZoneBossStage = 0 | 1 | 2 | 3;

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
