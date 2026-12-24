/**
 * Pure simulation rules for Rig Frame Lens + Cue socketing, pair synergy resolution
 * and Tier 6 Unredacted Paradox affix generation. What those affixes cost is in `paradoxDownsides.ts`.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 *
 * The parts are in `craftingParadox/`; this file keeps the import path and the exports.
 */

export {
  CUE_EFFECT_IDS,
  type CueEffectId,
  LENS_EFFECT_IDS,
  type LensEffectId,
  SOCKET_SLOT_KINDS,
  type SocketSlotKind,
} from './craftingParadox/constants';
export { paradoxFrictionScale } from './craftingParadox/friction';
export {
  isCueEffectId,
  isLensEffectId,
  resolveGemCueEffect,
  resolveGemLensEffect,
} from './craftingParadox/gemEffects';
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
  calculateSocketExtractCost,
  calculateSocketInsertCost,
  canAffordSocketCost,
  extractSocketGem,
  insertSocketGem,
  isItemLockedForCrafting,
  type SocketActionFailureReason,
  type SocketExtractOptions,
  type SocketExtractResult,
  type SocketInsertOptions,
  type SocketInsertResult,
} from './craftingParadox/sockets';
export {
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
