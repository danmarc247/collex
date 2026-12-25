/** Sector V zone bosses and finale boss: thresholds, stat bounds and attack tables. */

import { DEG, TAU } from '../../math/angles';
import {
  ACT5_FINALE_BOSS_ID,
  ACT5_SINGULARITY_COUNTDOWN_STEPS,
  type Act5EnemyKind,
  type Act5FinaleBossId,
  type Act5ZoneBossId,
} from './constants';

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
  name: 'The Pale Sovereign',
  title: 'THE PALE SOVEREIGN // WET ROOM FINALE CAPSTONE',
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
