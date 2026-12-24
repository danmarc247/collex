/**
 * Pure simulation rules for Rig Frame Lens + Cue socketing and Tier 6 Unredacted Paradox affix
 * generation. What those affixes cost is in `paradoxDownsides.ts`.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 *
 * The parts are in `craftingParadox/`; this file keeps the import path and the exports.
 */

export { SOCKET_SLOT_KINDS, type SocketSlotKind } from './craftingParadox/constants';
export { paradoxFrictionScale } from './craftingParadox/friction';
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
  type DoubleEdgedTradeoff,
  DoubleEdgedTradeoffSchema,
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
