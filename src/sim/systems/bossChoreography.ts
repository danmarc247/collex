/**
 * Live ECS Boss Choreography System (`src/sim/systems/bossChoreography.ts`).
 *
 * Bridges the pure 3-phase boss choreography sequencer (`src/sim/ai/bossChoreography.ts`)
 * with live Koota ECS entities (`E.kind === 'understudy'`) for all 3 Sector 1 Zone Bosses:
 *  - `corroded_noir`   -> THE RORSCHACH AUDITOR
 *  - `subdeck_media`   -> DECK-05 SOVEREIGN
 *  - `cyanotype_vault` -> PRUSSIAN ARCHITECT
 *
 * Implements:
 *  - Phase transitions at `66%` (Phase 1 -> 2) and `33%` (Phase 2 -> 3) HP thresholds.
 *  - `0.8 s` (`48` fixed ticks) invulnerable phase-shift pulse (`invulnTicks`) + radial
 *    `phaseShiftKnockback` shockwave impulse.
 *  - Walkable boss spawn placement `6–8 m` ahead of K-04.
 *
 * Pure headless simulation module: deterministic fixed-step TypeScript with no renderer, DOM, or wall-clock dependencies.
 */

export {
  BOSS_PHASE_THRESHOLDS,
  BOSS_STEP_SECONDS,
  type BossAttackInstance,
  type BossPatternId,
  type BossPhase,
  createBossAttackInstance,
  isPointInBossAttack,
  resolveBossPhase,
  resolveBossPhaseFromRatio,
  resolvePatternPlan,
} from '../ai/bossChoreography';
export { onBossDamaged } from './bossChoreography/damage';
export {
  type BossSpawnAheadOptions,
  type BossSpawnPlacementResult,
  findBossSpawnAheadOfPlayer,
} from './bossChoreography/placement';
export { type RegisterLiveBossOptions, registerLiveBoss } from './bossChoreography/register';
export {
  ACT2_TO_BASE_BOSS_PATTERN,
  BOSS_PHASE_SHIFT_INVULN_SECONDS,
  BOSS_PHASE_SHIFT_INVULN_TICKS,
  BOSS_SPAWN_AHEAD_MAX_M,
  BOSS_SPAWN_AHEAD_MIN_M,
  getSector1ZoneBossSpec,
  isSector1ZoneBossId,
  SECTOR1_ZONE_BOSS_IDS,
  SECTOR1_ZONE_BOSS_SPECS,
  SECTOR2_CAPSTONE_PATTERN_IDS,
  type Sector1ZoneBossId,
  type Sector1ZoneBossSpec,
  type Sector2CapstonePatternId,
} from './bossChoreography/specs';
export {
  clearLiveBossState,
  drainPendingBossAddSpawns,
  drainPendingBossAttackEffects,
  drainPhaseShiftKnockbacks,
  getActiveLiveBossTelegraphs,
  getActivePhaseShiftRings,
  getBossInvulnTicks,
  getBossPhase,
  getLiveBossState,
  isBossInvulnerable,
  zoneBossSoundId,
} from './bossChoreography/state';
export { stepLiveBossChoreography } from './bossChoreography/step';
export type {
  BossAttackEffect,
  LiveBossAttackTelegraph,
  LiveBossChoreographyState,
  PhaseShiftKnockbackImpulse,
  PhaseShiftRingTelegraph,
  Sector2BossAddSpawnRequest,
} from './bossChoreography/types';
