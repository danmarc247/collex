/**
 * Pure simulation Act II (Foundry & Ferrofluid) Enemy Roster, Rare Affix Packs,
 * Zone/Capstone Boss 3-Phase Choreography Specs, and Tier 3-4 Reward Drop Metadata.
 *
 * Zero Three.js, zero DOM, zero wall-clock time or unseeded randomness.
 *
 * The parts are in `act2FoundryRoster/`; this file keeps the import path and the exports.
 */

export {
  type Act2DamageResolutionInput,
  type Act2DamageResolutionResult,
  applyAct2ShieldAbsorption,
  isAct2PhaseWindowActive,
  resolveAct2Affix,
} from './act2FoundryRoster/affixes';
export {
  ACT2_AFFIX_DEFS,
  ACT2_AFFIX_STAT_BOUNDS,
  ACT2_ELITE_STAT_MULTIPLIERS,
  type Act2AffixAilmentProfile,
  type Act2AffixCategory,
  type Act2AffixDef,
} from './act2FoundryRoster/affixes.data';
export {
  type Act2BossPhaseTransition,
  evaluateAct2BossPhaseTransition,
  resolveAct2BossId,
  resolveAct2BossPhase,
  resolveAct2CapstoneAttack,
  type ScaledAct2BossAttackPlan,
} from './act2FoundryRoster/bosses';
export {
  ACT2_BOSS_PHASE_THRESHOLDS,
  ACT2_BOSS_STAT_BOUNDS,
  ACT2_CAPSTONE_ATTACK_SPECS,
  ACT2_CAPSTONE_BOSS_SPEC,
  ACT2_ZONE_BOSS_SPECS,
  type Act2BossAttackSpec,
  type Act2BossPatternId,
  type Act2BossPhase,
  type Act2BossPhaseSpec,
  type Act2BossTelegraphShape,
  type Act2CapstoneArenaHazard,
  type Act2CapstoneBossSpec,
  type Act2ZoneBossSpec,
} from './act2FoundryRoster/bosses.data';
export {
  type ComputedAct2EnemyStats,
  computeAct2EnemyStats,
  resolveAct2EnemyKind,
} from './act2FoundryRoster/enemies';
export {
  ACT2_ENEMY_ROSTER,
  ACT2_ENEMY_STAT_BOUNDS,
  type Act2EnemyArchetypeDef,
  type Act2EnemyMechanicProfile,
} from './act2FoundryRoster/enemies.data';
export {
  ACT2_AFFIX_IDS,
  ACT2_CAPSTONE_BOSS_ID,
  ACT2_ENEMY_KINDS,
  ACT2_ZONE_BOSS_IDS,
  type Act2AffixId,
  type Act2AnyBossId,
  type Act2CapstoneBossId,
  type Act2EnemyKind,
  type Act2RewardProfileId,
  type Act2ZoneBossCanonicalAlias,
  type Act2ZoneBossId,
} from './act2FoundryRoster/ids';
export {
  type Act2RolledItemMeta,
  type Act2RolledRewardMetadata,
  resolveAct2Tier4Relic,
  rollAct2RewardDrop,
} from './act2FoundryRoster/rewards';
export {
  ACT2_RELIC_ALIASES,
  ACT2_REWARD_DROP_BOUNDS,
  ACT2_REWARD_PROFILES,
  ACT2_TIER4_RELIC_CATALOG,
  type Act2RewardDropProfile,
  type Act2Tier4RelicMeta,
} from './act2FoundryRoster/rewards.data';
export { ACT2_STEP_SECONDS } from './act2FoundryRoster/units';
