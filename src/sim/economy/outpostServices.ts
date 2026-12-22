/**
 * Pure simulation rules for Outpost II–V Hub Services, Escalating Vendor Stock Tiers,
 * Calibration Tiers (1–4), Specialized Crafting Benches, and Telemetry Terminals.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero ambient RNG.
 *
 * The parts are in `outpostServices/`; this file keeps the import path and the exports.
 */

export {
  calculateOutpostServiceCalibrationCost,
  calibrateAtOutpostService,
  calibrationTierForPip,
  getOutpostMaxCalibrationPip,
  getUnlockedCalibrationTier,
  type OutpostCalibrationCostBreakdown,
  type OutpostCalibrationFailureReason,
  type OutpostServiceCalibrationResult,
} from './outpostServices/calibration';
export { CALIBRATION_TIER_SPECS, type CalibrationTierSpec } from './outpostServices/calibration.data';
export { executeOutpostRecipe } from './outpostServices/crafting';
export type {
  OutpostCraftFailureReason,
  OutpostCraftRequest,
  OutpostCraftResult,
} from './outpostServices/crafting/kit';
export { canAffordServiceCost } from './outpostServices/currency';
export {
  getOutpost2HubHudState,
  type Outpost2HubHudOptions,
  type Outpost2ServiceHudState,
} from './outpostServices/foundryHud';
export {
  CALIBRATION_TIERS,
  type CalibrationTier,
  type CurrencyCost,
  OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP,
  OUTPOST_CRAFT_STANDING_GAIN,
  OUTPOST_RECIPE_IDS,
  OUTPOST_SERVICE_HUB_IDS,
  OUTPOST_SERVICE_IDS,
  OUTPOST_SUPPLY_TASK_DEFAULT_GAIN,
  OUTPOST_TRADE_STANDING_GAIN,
  type OutpostRecipeId,
  type OutpostServiceHubId,
  type OutpostServiceId,
  STANDING_THRESHOLDS,
  STANDING_TIERS,
  type StandingTier,
} from './outpostServices/ids';
export {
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
  OUTPOST_SERVICE_CATALOG,
  OUTPOST_SERVICES_BY_ID,
  type OutpostServiceDescriptor,
} from './outpostServices/services.data';
export {
  awardOutpostStanding,
  completeHubSupplyTask,
  isOutpostUnlocked,
  type StandingUpdateResult,
  type SupplyTaskResult,
  standingTierForPoints,
  unlockOutpostsForSector,
} from './outpostServices/standing';
export {
  createOutpostServicesState,
  parseOutpostServicesState,
  parseOutpostServicesStateOrDefault,
} from './outpostServices/state';
export {
  buildOutpostTelemetrySnapshot,
  type OutpostHazardIndicator,
  type OutpostIntelLog,
  type OutpostTelemetryEntry,
  type OutpostTelemetrySnapshot,
  type TelemetryQueryContext,
  type TelemetrySectorStatus,
  type TelemetrySeverity,
} from './outpostServices/telemetry';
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
