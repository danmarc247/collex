/**
 * Pure simulation rules for Outpost II–V Hub Services, Escalating Vendor Stock Tiers,
 * Calibration Tiers (1–4) and Specialized Crafting Benches.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero ambient RNG.
 *
 * The parts are in `outpostServices/`; this file keeps the import path and the exports.
 */
export type { OutpostCraftOrder, OutpostCraftRequest } from '../world/craftOrder';

export {
  getOutpostMaxCalibrationPip,
  getUnlockedCalibrationTier,
} from './outpostServices/calibration';
export { CALIBRATION_TIER_SPECS, type CalibrationTierSpec } from './outpostServices/calibration.data';
export { executeOutpostRecipe } from './outpostServices/crafting';
export type { OutpostCraftFailureReason, OutpostCraftResult } from './outpostServices/crafting/kit';
export { canAffordServiceCost } from './outpostServices/currency';
export {
  getOutpost2HubHudState,
  type Outpost2HubHudOptions,
  type Outpost2ServiceHudState,
} from './outpostServices/foundryHud';
export {
  CALIBRATION_TIERS,
  CATALOG_HUB_IDS,
  type CalibrationTier,
  type CatalogHubId,
  type CurrencyCost,
  OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP,
  OUTPOST_CRAFT_STANDING_GAIN,
  OUTPOST_RECIPE_IDS,
  OUTPOST_SERVICE_HUB_IDS,
  OUTPOST_SERVICE_IDS,
  OUTPOST_TRADE_STANDING_GAIN,
  type OutpostRecipeId,
  type OutpostServiceHubId,
  type OutpostServiceId,
  STANDING_THRESHOLDS,
  STANDING_TIERS,
  type StandingTier,
} from './outpostServices/ids';
export {
  DECLASSIFY_GAIN,
  OUTPOST_RECIPE_CATALOG,
  type OutpostRecipeKind,
  type OutpostRecipeSpec,
} from './outpostServices/recipes.data';
export {
  CalibrationTierSchema,
  CurrencyCostSchema,
  type OutpostHubProgress,
  OutpostHubProgressSchema,
  OutpostRecipeIdSchema,
  OutpostServiceHubIdSchema,
  OutpostServiceIdSchema,
  type OutpostServicesState,
  OutpostServicesStateSchema,
  StandingTierSchema,
} from './outpostServices/schemas';
export {
  isCatalogHub,
  OUTPOST_SERVICE_CATALOG,
  OUTPOST_SERVICES_BY_ID,
  type OutpostServiceCatalog,
  type OutpostServiceDescriptor,
} from './outpostServices/services.data';
export {
  awardOutpostStanding,
  isOutpostUnlocked,
  type StandingUpdateResult,
  standingTierForPoints,
  unlockOutpostsForSector,
} from './outpostServices/standing';
export {
  createOutpostServicesState,
  parseOutpostServicesState,
} from './outpostServices/state';
export {
  buyOutpostVendorOffer,
  generateOutpostVendorStock,
  type OutpostVendorBuyFailureReason,
  type OutpostVendorBuyResult,
  type OutpostVendorInventory,
  type OutpostVendorOffer,
  triggerOutpostRestock,
  type VendorGenerationContext,
} from './outpostServices/vendor';
