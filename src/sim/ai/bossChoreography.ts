/**
 * Pure Headless End Boss Choreography & Phase Sequencer (`src/sim/ai/`).
 *
 * Implements the deterministic `1/60 s` fixed-step combat choreography for THE PALE SOVEREIGN
 * (`ref-65` / `ref-66`):
 *  - 3 HP phases (`1: >66%`, `2: 33–66%`, `3: <=33%`) with escalating cadence and geometry.
 *  - 4 telegraphed attack patterns (`cleave_sweep`, `halo_charge`, `piercing_lance`, `ground_fissure`)
 *    with exact windup, active, and recovery tick windows and world-space telegraph/hit segments.
 *
 * Zero Three.js, zero DOM, zero wall-clock or unseeded randomness.
 */

export { BOSS_PHASE_CADENCE, type BossPhase, type BossPhaseCadence } from './bossCadence';
export {
  buildAttackSegments,
  createBossAttackInstance,
  isPointInBossAttack,
} from './bossChoreography/geometry';
export {
  BOSS_PATTERN_IDS,
  BOSS_PATTERN_SPECS,
  BOSS_PHASE_THRESHOLDS,
  BOSS_STEP_SECONDS,
  type BossPatternBaseSpec,
  type BossPatternId,
  type BossPatternPlan,
  type BossSequencerStatus,
  type BossTelegraphShape,
  resolveBossPhase,
  resolveBossPhaseFromRatio,
  resolvePatternPlan,
} from './bossChoreography/patterns';
export {
  createBossChoreography,
  snapshotBossChoreography,
  stepBossChoreography,
} from './bossChoreography/sequencer';
export type {
  BossAttackInstance,
  BossChoreographyEvent,
  BossChoreographySnapshot,
  BossChoreographyState,
  BossChoreographyStepInput,
  BossChoreographyStepResult,
  BossTelegraphSegment,
} from './bossChoreography/types';
export {
  createSector1BossRewardItem,
  isPlayerInSector1HazardZone,
  isPointInSector1BossTelegraph,
} from './bossChoreography/vulcArena';
export {
  createSector1BossEncounter,
  snapshotSector1BossEncounter,
  stepSector1BossEncounter,
} from './bossChoreography/vulcEncounter';
export {
  resolveSector1BossPatternTiming,
  resolveSector1BossPhase,
  SECTOR1_BOSS_ID,
  SECTOR1_BOSS_INTRO_STEPS,
  SECTOR1_BOSS_MAX_HP,
  SECTOR1_BOSS_NAME,
  SECTOR1_BOSS_OUTPOST_DEBRIEF,
  SECTOR1_BOSS_PATTERN_SPECS,
  SECTOR1_BOSS_PAYOUT,
  SECTOR1_BOSS_PHASE_THRESHOLDS,
  SECTOR1_BOSS_PHASE3_ADD_COUNT,
  SECTOR1_BOSS_PHASE3_CADENCE_SCALE,
  SECTOR1_BOSS_SLAM_WINDUP_STEPS,
  SECTOR1_BOSS_STAGGER_DURATION_STEPS,
  SECTOR1_BOSS_STAGGER_GAIN,
  SECTOR1_BOSS_STAGGER_MAX,
  SECTOR1_BOSS_VULNERABILITY_MULT,
  SECTOR1_PHASE_PATTERNS,
  type Sector1BossCombatPhase,
  type Sector1BossPatternId,
  type Sector1BossPatternSpec,
  type Sector1BossPhase,
  type Sector1BossStatus,
} from './bossChoreography/vulcPatterns';
export type {
  Sector1BossAddUnit,
  Sector1BossEncounterConfig,
  Sector1BossEncounterState,
  Sector1BossEvent,
  Sector1BossRewardPayload,
  Sector1BossSnapshot,
  Sector1BossStepInput,
  Sector1BossTelegraph,
  Sector1HazardZone,
} from './bossChoreography/vulcTypes';
