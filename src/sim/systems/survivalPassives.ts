/**
 * Pure deterministic Survival Passive Skills System (`src/sim/systems/survivalPassives.ts`).
 *
 * Pure headless deterministic simulation (no renderer, DOM, wall clock, or ambient RNG).
 * All timers, windows, and cooldowns advance in fixed `1/60 s` steps (`60` steps = `1 s`).
 *
 * The parts are in `survivalPassives/`; this file keeps the import path and the exports.
 */

export { isNearCover } from './survivalPassives/cover';
export {
  applySurvivalIncomingDamage,
  type SurvivalDamageInput,
  type SurvivalDamageResult,
  thermalGroundingBuildupMult,
  thermalGroundingDotMult,
} from './survivalPassives/damage';
export type { PassiveEventSink, PassiveProcEvent, PassiveProcPhase } from './survivalPassives/events';
export {
  PASSIVE_DEFS,
  type PassiveDefBase,
  type PassiveUnlockSource,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from './survivalPassives/passives.data';
export {
  createPassiveSkillsState,
  getPassiveSkillsState,
  type PassiveSkillsState,
  resetPassiveTransientState,
} from './survivalPassives/state';
export {
  type SurvivalStepInput,
  type SurvivalStepResult,
  survivalPassiveStep,
} from './survivalPassives/step';
export {
  onSurvivalCritOrKill,
  onSurvivalDodge,
  type SurvivalCritOrKillInput,
  type SurvivalCritOrKillResult,
} from './survivalPassives/triggers';
export {
  type PassiveGrantItemLike,
  type PassiveUnlockInput,
  recomputePassiveUnlocks,
} from './survivalPassives/unlocks';
