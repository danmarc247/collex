/**
 * Pure simulation Act V (Signal Collapse & Wet Room Finale) Enemy Roster,
 * Paradox/Collapse Affixes, Zone & Finale Capstone Boss Multi-Phase Choreography,
 * and Friction-Gated Tier 5-6 Paradox Reward Drop Metadata.
 *
 * Zero rendering imports, zero DOM access, zero wall-clock time or unseeded randomness.
 *
 * The parts are in `act5CollapseRoster/`; this file keeps the import path and the exports.
 */

export { resolveAct5Affix, rollAct5EliteAffix } from './act5CollapseRoster/affixes';
export {
  ACT5_AFFIX_DEFS,
  ACT5_AFFIX_STAT_BOUNDS,
  ACT5_ELITE_STAT_MULTIPLIERS,
  type Act5AffixAilmentProfile,
  type Act5AffixCategory,
  type Act5AffixDef,
} from './act5CollapseRoster/affixes.data';
export {
  type Act5FinalePhaseTransition,
  evaluateAct5FinalePhaseTransition,
  resolveAct5FinaleAttack,
  resolveAct5FinaleBossPhase,
  type ScaledAct5FinaleAttackPlan,
} from './act5CollapseRoster/bosses';
export {
  ACT5_BOSS_STAT_BOUNDS,
  ACT5_FINALE_ATTACK_SPECS,
  ACT5_FINALE_BOSS_SPEC,
  ACT5_FINALE_PHASE_THRESHOLDS,
  ACT5_ZONE_BOSS_SPECS,
  type Act5FinaleArenaHazard,
  type Act5FinaleAttackSpec,
  type Act5FinaleBossPatternId,
  type Act5FinaleBossPhase,
  type Act5FinaleBossSpec,
  type Act5FinalePhaseSpec,
  type Act5FinaleTelegraphShape,
  type Act5ZoneBossSpec,
} from './act5CollapseRoster/bosses.data';
export {
  type Act5EncounterSimInput,
  type Act5EncounterSimState,
  type Act5SimEnemyEntity,
  type Act5SimFinaleBossState,
  createAct5EncounterSim,
} from './act5CollapseRoster/encounterState';
export { stepAct5EncounterSim } from './act5CollapseRoster/encounterStep';
export {
  type ComputedAct5EnemyStats,
  computeAct5EnemyStats,
  resolveAct5EnemyKind,
} from './act5CollapseRoster/enemies';
export {
  ACT5_ENEMY_ROSTER,
  ACT5_ENEMY_STAT_BOUNDS,
  type Act5EnemyArchetypeDef,
  type Act5EnemyMechanicProfile,
} from './act5CollapseRoster/enemies.data';
export { normalizeAngleRad } from './act5CollapseRoster/geometry';
export {
  ACT5_AFFIX_IDS,
  ACT5_ENEMY_KINDS,
  ACT5_FINALE_BOSS_ID,
  ACT5_ZONE_BOSS_IDS,
  type Act5AffixId,
  type Act5EnemyKind,
  type Act5FinaleBossId,
  type Act5RewardProfileId,
  type Act5ZoneBossId,
} from './act5CollapseRoster/ids';
export {
  type Act5ArbiterShieldHitInput,
  type Act5ArbiterShieldHitResult,
  type Act5OrbitalBarrageProjectile,
  evaluateAct5ArbiterShieldHit,
} from './act5CollapseRoster/orbitalArbiter';
export {
  type Act5ResonanceShockwaveRing,
  createAct5ResonanceShockwave,
  stepAct5ResonanceShockwave,
} from './act5CollapseRoster/resonanceShockwave';
export {
  type Act5RolledItemMeta,
  type Act5RolledRewardMetadata,
  resolveAct5FinaleVictoryPayout,
  rollAct5RewardDrop,
} from './act5CollapseRoster/rewards';
export {
  ACT5_RELIC_CATALOG,
  ACT5_REWARD_DROP_BOUNDS,
  ACT5_REWARD_PROFILES,
  ACT5_STAT_CATALYST_CATALOG,
  type Act5ParadoxRelicMeta,
  type Act5RewardDropProfile,
  type Act5StatCatalystMeta,
} from './act5CollapseRoster/rewards.data';
export {
  type Act5SingularityTerminalState,
  createAct5SingularityState,
  stepAct5SingularityState,
} from './act5CollapseRoster/singularity';
export {
  type Act5SweepingLaserState,
  createAct5SweepingLaser,
  stepAct5SweepingLaser,
} from './act5CollapseRoster/sweepingLaser';
export {
  type Act5WeaverBlinkTetherInput,
  type Act5WeaverBlinkTetherResult,
  evaluateAct5WeaverBlinkAndTether,
} from './act5CollapseRoster/synapticWeaver';
export {
  ACT5_SINGULARITY_COUNTDOWN_STEPS,
  ACT5_STEP_SECONDS,
  ACT5_TEMPORAL_DISTORTION_DURATION_STEPS,
} from './act5CollapseRoster/timing';
export {
  type Act5HoundPounceInput,
  type Act5HoundPounceResult,
  type Act5TemporalDistortionField,
  computeAct5PlayerSpeedWithDistortion,
  evaluateAct5HoundPounce,
  stepAct5TemporalDistortionFields,
} from './act5CollapseRoster/voidFractureHound';
