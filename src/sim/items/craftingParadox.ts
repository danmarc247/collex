/**
 * Pure simulation rules for Rig Frame Lens + Cue socketing, pair synergy resolution,
 * Rig Calibration defense curves, Dubbing affix rerolls, and Tier 6 Unredacted Paradox
 * affix generation and friction-gated double-edged modifiers.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 *
 * The parts are in `craftingParadox/`; this file keeps the import path and the exports.
 */

export {
  computeOvercritCascade,
  evaluateEffectiveCooldownPct,
  evaluateEffectiveCritChancePct,
  evaluateParadoxCombatStats,
  type OvercritCascadeResult,
  type ParadoxCombatEvaluation,
} from './craftingParadox/combatStats';
export {
  CUE_EFFECT_IDS,
  type CueEffectId,
  LENS_EFFECT_IDS,
  type LensEffectId,
  NORMAL_COOLDOWN_CAP_PCT,
  NORMAL_CRIT_CHANCE_CAP_PCT,
  NORMAL_RESIST_CAP_PCT,
  PARADOX_COOLDOWN_CAP_PCT,
  PARADOX_CRIT_CHANCE_CAP_PCT,
  PARADOX_RESIST_CAP_PCT,
  RIG_CALIBRATION_ARMOR_PER_LEVEL,
  RIG_CALIBRATION_SHIELD_PER_LEVEL,
  SOCKET_SLOT_KINDS,
  type SocketSlotKind,
} from './craftingParadox/constants';
export {
  type DubbingRerollFailureReason,
  type DubbingRerollResult,
  rerollAffixWithDubbing,
} from './craftingParadox/dubbing';
export { isParadoxFrictionEligible, paradoxFrictionScale } from './craftingParadox/friction';
export {
  isCueEffectId,
  isLensEffectId,
  resolveGemCueEffect,
  resolveGemLensEffect,
} from './craftingParadox/gemEffects';
export {
  CUE_MODIFIER_PROFILES,
  type CueModifierProfile,
  LENS_MODIFIER_PROFILES,
  type LensModifierProfile,
} from './craftingParadox/gemEffects.data';
export { roundFixed } from './craftingParadox/numbers';
export {
  PARADOX_AFFIX_BY_ID,
  PARADOX_AFFIX_CATALOG,
  type ParadoxAffixSpec,
} from './craftingParadox/paradoxAffixes.data';
export {
  createParadoxAffix,
  type GenerateParadoxAffixesOptions,
  type GenerateTier6ParadoxItemOptions,
  type GenerateTier6ParadoxItemResult,
  generateParadoxAffixes,
  generateTier6ParadoxItem,
} from './craftingParadox/paradoxItems';
export {
  type ActiveParadoxModifier,
  type ParadoxDownsideTotals,
  type ResolvedParadoxProfile,
  resolveEquippedParadoxProfile,
  resolveItemParadoxModifiers,
} from './craftingParadox/paradoxProfile';
export {
  computeRigCalibrationDefense,
  type RigCalibrationDefenseResult,
} from './craftingParadox/rigCalibration';
export {
  type CapBreakKind,
  CapBreakKindSchema,
  type CraftingConsumables,
  CraftingConsumablesSchema,
  CueEffectSchema,
  type DoubleEdgedTradeoff,
  DoubleEdgedTradeoffSchema,
  LensEffectSchema,
  ParadoxAffixSpecSchema,
  type ParadoxDownsideStat,
  ParadoxDownsideStatSchema,
  type SocketCost,
  SocketCostSchema,
  SocketSlotKindSchema,
} from './craftingParadox/schemas';
export {
  type ResolvedSocketProfile,
  resolveEquippedSocketProfile,
  resolveFrameSocketProfile,
} from './craftingParadox/socketProfile';
export {
  calculateSocketExtractCost,
  calculateSocketInsertCost,
  canAffordSocketCost,
  extractSocketGem,
  hasSocketSupport,
  insertSocketGem,
  isItemLockedForCrafting,
  type SocketActionFailureReason,
  type SocketExtractOptions,
  type SocketExtractResult,
  type SocketInsertOptions,
  type SocketInsertResult,
} from './craftingParadox/sockets';
export {
  type EquippedPairSynergySummary,
  resolveEquippedPairSynergies,
  resolveFramePairSynergy,
  resolvePairSynergy,
} from './craftingParadox/synergies';
export {
  SOCKET_PAIR_SYNERGIES,
  SOCKET_PAIR_SYNERGY_BY_KEY,
  type SocketPairSynergy,
  type SocketPairSynergyExtra,
  type SynergyGrade,
} from './craftingParadox/synergies.data';
