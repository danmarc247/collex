export { ACTION_GEAR } from './actionGear';
export { AFFIX_BY_ID, AFFIXES, affixCap, affixPool, isConditional } from './affixes';
export { BASE_BY_ID, BASES, basesFor, GEMS, PROP_BRICK_BASE } from './bases';
export {
  extractSocketGem,
  generateParadoxAffixes,
  generateTier6ParadoxItem,
  insertSocketGem,
  isItemLockedForCrafting,
  type SocketSlotKind,
} from './craftingParadox';
export { calculateSocketExtractCost, calculateSocketInsertCost } from './craftingParadox/sockets';
export { CURRENCY_NAMES, ONE_CIPHER_KEY } from './currencyNames';
export { affixText, describeItem } from './describe';
export type { DropContext, DropRoll } from './drops';
export { type LootMult, NO_LOOT_MULT, rollDrops, starterInventory, wholeTimes } from './drops';
export type {
  DynamicDropSource,
  DynamicRarityOptions,
  DynamicRarityTierMetadata,
} from './dynamicRarityScaling';
export {
  capTierForLevel,
  computeDynamicRarityDistribution,
  DYNAMIC_RARITY_TIERS,
  DYNAMIC_SOURCE_MULTIPLIERS,
  maxEligibleTierForLevel,
} from './dynamicRarityScaling';
export { EFFECT_TEXT, RELICS } from './flavor';
export { normalRange } from './gearBudget';
export type { GenOptions, IdSource } from './generate';
export {
  ensureGearAction,
  generateItem,
  grantTierRole,
  imbueArtifact,
  makeAffix,
  makeGem,
  makePropBrick,
  rerollAffix,
  scaledBaseStats,
} from './generate';
export {
  addItem,
  equip,
  exchangeSocketGem,
  findOwned,
  removeItem,
  toggleItemLock,
  unequip,
} from './inventory';
export {
  collectItemTreeIds,
  DEFAULT_ITEM_GRANTED_SKILLS,
  DEFAULT_ITEM_LOCKED,
  type ItemIdNode,
  ItemSchema,
  isItemOrSocketLocked,
  MAX_ITEM_SOCKET_DEPTH,
  type ResolvedSavedItem,
  type SavedItem,
  SavedItemWithDefaultsSchema,
  withItemDefaults,
} from './itemSchema';
export { OVERCLOCKS, type OverclockDef, overclockOf } from './overclocks.data';
export { type CombatDownsides, combatDownsides, noDownsides, paradoxSpec } from './paradoxDownsides';
export {
  BOSS_MILESTONE_IDS,
  type BossMilestoneId,
  createRarityPacingState,
  RarityPacingSchema,
  type RarityPacingState,
  recordBossMilestoneKill,
  recordDropForPity,
} from './rarityPacing';
export {
  affixLimit,
  affixPair,
  craftSlots,
  drawbacksOf,
  flexibleAffixes,
  isLegalAffix,
  isPeakRoll,
  legalAffixes,
  peakRollOf,
} from './rarityRoles';
export { type RarityStatus, rarityStatusFor } from './rarityStatus';
export { type RelicSwap, relicSwap } from './relicTradeoffs';
export { freezeReturns, limitPurchase, salvageYield, scrapValue } from './resale';
export { PEAK_CHANCE, peakCap } from './rollTierRole';
export { sameInventoryContents, sameItem, sameItems } from './sameItem';
export {
  payAffixes,
  recordSignatureKill,
  SIGNATURE_TIER,
  type SignatureRecord,
  type SignatureState,
  signatureChance,
  signatureRelicsOf,
} from './signatureDrops';
export { SIGNATURE_RELICS } from './signatureRelics.data';
export {
  calibratedStats,
  computeValue,
  conditionalStats,
  DETECTION_METRES,
  DODGE_BUFF_STEPS,
  itemEffects,
  recomputeValue,
  sheet,
} from './stats';
export { rollTier, tierWeights } from './tier';
export { SKILL_CHANGES } from './tierRoles.data';
export {
  AFFIX_COUNT,
  CALIBRATED_STATS,
  CALIBRATION_BONUS,
  clampLevel,
  DROP_TABLE,
  ELITE_SCRIP_MULT,
  ELITE_TAPE_BONUS,
  ELITE_TAPE_MULT,
  levelScale,
  MAX_CALIBRATION,
  MAX_LEVEL,
  PARADOX_FACTOR,
  REDACTION_CHANCE,
  REDACTION_ELITE_MULT,
  SCRAP_PER_LEVEL,
  TAPE_BASE,
  TAPE_PER_LEVEL,
  TIER_COLORS,
  TIER_NAMES,
  TIER_SCRAP,
  TIERS,
  VALUE_GROWTH,
} from './tuning';
export * from './types';
export {
  createWeaponRackState,
  MAX_RACK_CALIBRATION,
  WeaponRackSchema,
  type WeaponRackState,
} from './weaponRack';
export {
  CHOICE_COUNT,
  changeableAffixes,
  craftSlotsLeft,
  isShielded,
  REJECTS_BEFORE_CHOICE,
  rerollProgress,
  settleWorkshop,
} from './workshopRules';
