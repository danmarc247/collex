export { AFFIX_BY_ID, AFFIXES, isConditional } from './affixes';
export { BASE_BY_ID, BASES, baseIdsByKind, GEMS, PROP_BRICK_BASE } from './bases';
export { describeItem } from './describe';
export type { DropContext, DropRoll } from './drops';
export { rollDrops, starterInventory } from './drops';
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
  computeDynamicEncounterScaling,
  computeDynamicRarityDistribution,
  DYNAMIC_RARITY_TIERS,
  DYNAMIC_SOURCE_MULTIPLIERS,
  formatRarityProbabilityTable,
  maxEligibleTierForLevel,
  rollDynamicRarity,
} from './dynamicRarityScaling';
export type { GenOptions } from './generate';
export { affixCap, generateItem, makeGem, makePropBrick, rerollAffix, scaledBaseStats } from './generate';
export { addItem, equip, findOwned, removeItem, unequip } from './inventory';
export {
  calibratedStats,
  computeValue,
  conditionalStats,
  itemEffects,
  recomputeValue,
  sheet,
} from './stats';
export { rollTier, tierWeights } from './tier';
export {
  CALIBRATED_STATS,
  CALIBRATION_BONUS,
  levelScale,
  MAX_CALIBRATION,
  SCRAP_PER_LEVEL,
  TIER_COLORS,
  TIER_NAMES,
  TIER_SCRAP,
} from './tuning';
