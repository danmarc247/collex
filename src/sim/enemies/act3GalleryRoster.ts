/**
 * Pure simulation Act III (Gallery & Optic Mirage) Enemy Roster, Optic/Refractive Affixes,
 * Zone Boss Refraction Transitions, Capstone Boss 3-Phase & Beam-Split Choreography,
 * and Tier 4-5 Reward Drop Metadata.
 *
 * Zero Three.js, zero DOM, zero wall-clock time or unseeded randomness.
 *
 * The parts are in `act3GalleryRoster/`; this file keeps the import path and the exports.
 */

export {
  type Act3OpticMitigationInput,
  type Act3OpticMitigationResult,
  applyAct3OpticMitigation,
  isAct3PrismShieldPulseActive,
  resolveAct3Affix,
  rollAct3EliteAffix,
} from './act3GalleryRoster/affixes';
export {
  ACT3_AFFIX_DEFS,
  ACT3_AFFIX_STAT_BOUNDS,
  ACT3_ELITE_STAT_MULTIPLIERS,
  type Act3AffixAilmentProfile,
  type Act3AffixCategory,
  type Act3AffixDef,
} from './act3GalleryRoster/affixes.data';
export {
  type Act3BeamHitRecord,
  type Act3BeamSplitStage,
  type Act3BeamSplitState,
  type Act3BeamSplitStepResult,
  type Act3BeamTarget,
  type Act3ConvergingBeamRay,
  createAct3BeamSplitState,
  stepAct3BeamSplitState,
} from './act3GalleryRoster/beamSplit';
export {
  type Act3BossPhaseTransition,
  type Act3ZoneBossRefractionTransition,
  evaluateAct3BossPhaseTransition,
  evaluateAct3ZoneBossRefractionTransition,
  resolveAct3BossPhase,
  resolveAct3CapstoneAttack,
  resolveAct3ZoneBossRefractionStage,
  type ScaledAct3BossAttackPlan,
} from './act3GalleryRoster/bosses';
export {
  ACT3_BOSS_PHASE_THRESHOLDS,
  ACT3_BOSS_STAT_BOUNDS,
  ACT3_CAPSTONE_ATTACK_SPECS,
  ACT3_CAPSTONE_BOSS_SPEC,
  ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS,
  ACT3_ZONE_BOSS_SPECS,
  type Act3BossAttackSpec,
  type Act3BossPatternId,
  type Act3BossPhase,
  type Act3BossPhaseSpec,
  type Act3BossTelegraphShape,
  type Act3CapstoneArenaHazard,
  type Act3CapstoneBossSpec,
  type Act3ZoneBossRefractionStage,
  type Act3ZoneBossSpec,
} from './act3GalleryRoster/bosses.data';
export {
  type Act3EncounterSimInput,
  type Act3EncounterSimState,
  type Act3SimCapstoneBossState,
  type Act3SimEnemyEntity,
  type Act3SimZoneBossState,
  createAct3EncounterSim,
} from './act3GalleryRoster/encounterState';
export { stepAct3EncounterSim } from './act3GalleryRoster/encounterStep';
export {
  type ComputedAct3EnemyStats,
  computeAct3EnemyStats,
  resolveAct3EnemyKind,
} from './act3GalleryRoster/enemies';
export {
  ACT3_ENEMY_ROSTER,
  ACT3_ENEMY_STAT_BOUNDS,
  type Act3EnemyArchetypeDef,
  type Act3EnemyMechanicProfile,
} from './act3GalleryRoster/enemies.data';
export { normalizeAngleRad } from './act3GalleryRoster/geometry';
export {
  ACT3_AFFIX_IDS,
  ACT3_CAPSTONE_BOSS_ID,
  ACT3_ENEMY_KINDS,
  ACT3_ZONE_BOSS_IDS,
  type Act3AffixId,
  type Act3CapstoneBossId,
  type Act3EnemyKind,
  type Act3RewardProfileId,
  type Act3ZoneBossId,
} from './act3GalleryRoster/ids';
export {
  type Act3MonolithBarrierDecision,
  type Act3MonolithBarrierField,
  evaluateAct3MonolithBarrier,
} from './act3GalleryRoster/monolithWarden';
export { type Act3OpticAmbushResult, resolveAct3OpticStalkerAmbush } from './act3GalleryRoster/opticStalker';
export {
  type Act3PrismRefractionResult,
  type Act3PrismScatterProjectile,
  refractAct3PrismBolt,
} from './act3GalleryRoster/prismCaster';
export {
  type Act3SentinelDeflectionInput,
  type Act3SentinelDeflectionResult,
  evaluateAct3SentinelDeflection,
} from './act3GalleryRoster/refractiveSentinel';
export {
  type Act3RolledItemMeta,
  type Act3RolledRewardMetadata,
  rollAct3RewardDrop,
} from './act3GalleryRoster/rewards';
export {
  ACT3_RELIC_CATALOG,
  ACT3_REWARD_DROP_BOUNDS,
  ACT3_REWARD_PROFILES,
  type Act3RelicMeta,
  type Act3RewardDropProfile,
} from './act3GalleryRoster/rewards.data';
export {
  ACT3_BEAM_SPLIT_CONVERGING_COUNT,
  ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
  ACT3_STEP_SECONDS,
} from './act3GalleryRoster/timing';
