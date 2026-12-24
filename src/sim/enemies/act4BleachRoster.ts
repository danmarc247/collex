/**
 * Pure simulation Sector IV (Blueprint & Bleached Space) Enemy Roster, Bleach & Overexposure Affixes,
 * Zone/Capstone Boss 3-Phase Choreography Specs, and Tier 5 Reward Drop Metadata.
 *
 * Zero Three.js, zero DOM, zero wall-clock time or unseeded randomness.
 *
 * The parts are in `act4BleachRoster/`; this file keeps the import path and the exports.
 */

export { normalizeAngleRad } from '../math/angles';
export {
  resolveAct4Affix,
  rollAct4EliteAffix,
} from './act4BleachRoster/affixes';
export {
  ACT4_AFFIX_DEFS,
  ACT4_AFFIX_STAT_BOUNDS,
  ACT4_ELITE_STAT_MULTIPLIERS,
  type Act4AffixAilmentProfile,
  type Act4AffixCategory,
  type Act4AffixDef,
} from './act4BleachRoster/affixes.data';
export {
  type Act4BossPhaseTransition,
  type Act4ZoneBossTransition,
  evaluateAct4BossPhaseTransition,
  evaluateAct4ZoneBossTransition,
  resolveAct4BossPhase,
  resolveAct4ZoneBossStage,
} from './act4BleachRoster/bosses';
export {
  ACT4_BOSS_PHASE_THRESHOLDS,
  ACT4_BOSS_STAT_BOUNDS,
  ACT4_CAPSTONE_ATTACK_SPECS,
  ACT4_CAPSTONE_BOSS_SPEC,
  ACT4_ZONE_BOSS_SPECS,
  ACT4_ZONE_BOSS_THRESHOLDS,
  type Act4BossAttackSpec,
  type Act4BossPatternId,
  type Act4BossPhase,
  type Act4BossPhaseSpec,
  type Act4BossTelegraphShape,
  type Act4CapstoneArenaHazard,
  type Act4CapstoneBossSpec,
  type Act4ZoneBossSpec,
  type Act4ZoneBossStage,
} from './act4BleachRoster/bosses.data';
export {
  type Act4CryoPulseHit,
  type Act4CryoPulseResult,
  type Act4CryoPulseTarget,
  type Act4CryoShieldBlockResult,
  evaluateAct4CryoLockPulse,
  evaluateAct4CryoShieldBlock,
} from './act4BleachRoster/cryoShield';
export {
  type Act4DraftingProjectile,
  type Act4DraftingVolleyResult,
  evaluateAct4DraftingDroneVolley,
} from './act4BleachRoster/draftingDrone';
export {
  ACT4_ENEMY_ROSTER,
  ACT4_ENEMY_STAT_BOUNDS,
  type Act4EnemyArchetypeDef,
  type Act4EnemyMechanicProfile,
} from './act4BleachRoster/enemies.data';
export {
  ACT4_AFFIX_IDS,
  ACT4_CAPSTONE_BOSS_ID,
  ACT4_ENEMY_KINDS,
  ACT4_ZONE_BOSS_IDS,
  type Act4AffixId,
  type Act4CapstoneBossId,
  type Act4EnemyKind,
  type Act4RewardProfileId,
  type Act4ZoneBossId,
} from './act4BleachRoster/ids';
export {
  type Act4MonochromeAuditStepResult,
  evaluateAct4MonochromeAuditStep,
} from './act4BleachRoster/monochromeAuditor';
export {
  type Act4BeamHitRecord,
  type Act4BeamTarget,
  type Act4OverexposureRay,
  type Act4OverexposureSweepStage,
  type Act4OverexposureSweepState,
  type Act4OverexposureSweepStepResult,
  createAct4OverexposureSweepState,
  stepAct4OverexposureSweepState,
} from './act4BleachRoster/overexposureSweep';
export {
  ACT4_DRAFTING_FIRE_INTERVAL_STEPS,
  ACT4_OVEREXPOSURE_BEAM_COUNT,
  ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
} from './act4BleachRoster/timing';
export {
  type Act4VellumAmbushResult,
  resolveAct4VellumPhantomAmbush,
} from './act4BleachRoster/vellumPhantom';
export { isInvulnPulseActive as isAct4BleachPulseActive } from './affixPulse';
