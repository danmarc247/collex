export { ACTION_GEAR } from './actionGear';
export { AFFIX_BY_ID, AFFIXES, affixPool, isConditional } from './affixes';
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
export type { GenOptions, IdSource } from './generate';
export {
  affixCap,
  ensureGearAction,
  generateItem,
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
export { type CombatDownsides, combatDownsides, noDownsides } from './paradoxDownsides';
export {
  BOSS_MILESTONE_IDS,
  type BossMilestoneId,
  createRarityPacingState,
  RarityPacingSchema,
  type RarityPacingState,
  recordBossMilestoneKill,
  recordDropForPity,
} from './rarityPacing';
export { type RarityStatus, rarityStatusFor } from './rarityStatus';
export { freezeReturns, limitPurchase, scrapValue } from './resale';
export { sameItem, sameItems } from './sameItem';
export {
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
export {
  AFFIX_COUNT,
  CALIBRATED_STATS,
  CALIBRATION_BONUS,
  clampLevel,
  levelScale,
  MAX_CALIBRATION,
  MAX_LEVEL,
  PARADOX_FACTOR,
  SCRAP_PER_LEVEL,
  TIER_COLORS,
  TIER_NAMES,
  TIER_SCRAP,
  TIERS,
} from './tuning';
export * from './types';
export {
  createWeaponRackState,
  MAX_RACK_CALIBRATION,
  WeaponRackSchema,
  type WeaponRackState,
} from './weaponRack';
