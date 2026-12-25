/** Outposts II to V: ids of hubs, services and recipes, tiers and standing gains. */

export const OUTPOST_SERVICE_HUB_IDS = ['hub_foundry', 'hub_gallery', 'hub_bleach', 'hub_collapse'] as const;
export type OutpostServiceHubId = (typeof OUTPOST_SERVICE_HUB_IDS)[number];

/** Outposts with a standing-gated catalogue shop (Outposts III–V). Outpost II sells through its merchant. */
export const CATALOG_HUB_IDS = ['hub_gallery', 'hub_bleach', 'hub_collapse'] as const;
export type CatalogHubId = (typeof CATALOG_HUB_IDS)[number];

export const OUTPOST_SERVICE_IDS = [
  'foundry_smelt_reforge',
  'gallery_optics_bench',
  'bleach_redaction_vault',
  'collapse_paradox_forge',
] as const;
export type OutpostServiceId = (typeof OUTPOST_SERVICE_IDS)[number];

export const CALIBRATION_TIERS = [1, 2, 3, 4] as const;
export type CalibrationTier = (typeof CALIBRATION_TIERS)[number];

export const STANDING_TIERS = [1, 2, 3, 4] as const;
export type StandingTier = (typeof STANDING_TIERS)[number];

export const STANDING_THRESHOLDS: Readonly<Record<StandingTier, number>> = {
  1: 0,
  2: 100,
  3: 250,
  4: 500,
};

export const OUTPOST_RECIPE_IDS = [
  'foundry_smelt_gear',
  'foundry_scrip_to_tape',
  'foundry_smelt_reforge',
  'gallery_synthesize_lens',
  'gallery_synthesize_cue',
  'gallery_socket_assemble',
  'gallery_socket_extract',
  'gallery_optics_tune',
  'bleach_mint_redaction',
  'bleach_declassify_redaction',
  'bleach_affix_scrub',
  'bleach_frame_ascend',
  'collapse_paradox_imbue',
  'collapse_paradox_forge',
  'collapse_paradox_reforge',
] as const;
export type OutpostRecipeId = (typeof OUTPOST_RECIPE_IDS)[number];

export interface CurrencyCost {
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

export const OUTPOST_TRADE_STANDING_GAIN = 35;
export const OUTPOST_CRAFT_STANDING_GAIN = 25;
export const OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP = 15;
