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
