export { AFFIX_BY_ID, AFFIXES, affixPool, isConditional } from './affixes';
export { BASE_BY_ID, BASES, baseIdsByKind, GEMS, PROP_BRICK_BASE } from './bases';
export { affixText, describeItem } from './describe';
export type { DropContext, DropRoll } from './drops';
export { type LootMult, NO_LOOT_MULT, rollDrops, starterInventory, wholeTimes } from './drops';
export type {
  DynamicDropSource,
  DynamicEncounterScalingOptions,
  DynamicEncounterScalingResult,
  DynamicEncounterSource,
  DynamicRarityOptions,
  DynamicRarityTierMetadata,
  RarityProbabilityTableRow,
} from './dynamicRarityScaling';
export {
  capTierForLevel,
  computeDynamicEncounterScaling,
  computeDynamicRarityDistribution,
  DYNAMIC_RARITY_TIERS,
  DYNAMIC_SOURCE_MULTIPLIERS,
  formatRarityProbabilityTable,
  maxEligibleTierForLevel,
  rollDynamicRarity,
} from './dynamicRarityScaling';
export type { GenOptions, IdSource } from './generate';
export { affixCap, generateItem, makeGem, makePropBrick, rerollAffix, scaledBaseStats } from './generate';
export { addItem, equip, findOwned, removeItem, unequip } from './inventory';
export { type RarityStatus, rarityStatusFor } from './rarityStatus';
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
  TIER_BASE_WEIGHT,
  TIER_BOSS_MULT,
  TIER_COLORS,
  TIER_ELITE_MULT,
  TIER_NAMES,
  TIER_SCRAP,
  TIER1_LEVEL_DECAY,
  TIER1_LEVEL_FLOOR,
  TIER6_PER_FRICTION,
  TIERS,
} from './tuning';
export * from './types';
