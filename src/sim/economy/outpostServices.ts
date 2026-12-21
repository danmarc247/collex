/**
 * Pure simulation rules for Outpost II–V Hub Services, Escalating Vendor Stock Tiers,
 * Calibration Tiers (1–4), Specialized Crafting Benches, and Telemetry Terminals.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero ambient RNG.
 */

import { z } from 'zod';
import { rounded } from '../curves';
import { affixPool } from '../items/affixes';
import { BASE_BY_ID, GEMS } from '../items/bases';
import {
  extractSocketGem,
  generateParadoxAffixes,
  generateTier6ParadoxItem,
  insertSocketGem,
  isItemLockedForCrafting,
  type SocketSlotKind,
} from '../items/craftingParadox';
import { generateItem, makeGem, rerollAffix, scaledBaseStats } from '../items/generate';
import { addItem, findOwned, removeItem } from '../items/inventory';
import { recomputeValue } from '../items/stats';
import { AFFIX_COUNT, clampLevel, levelScale, MAX_CALIBRATION } from '../items/tuning';
import {
  type Affix,
  type Currencies,
  INVENTORY_CAPACITY,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  type Tier,
  type WeaponClass,
} from '../items/types';
import { HUB_BLEACH, HUB_COLLAPSE, HUB_FOUNDRY, HUB_GALLERY } from '../level/hubs';
import { createRng, deriveSeed, type Rng } from '../rng';
import type { StockEntry } from '../traits';
import {
  calibrationStatMultiplier,
  isCalibratableItem,
  isValidCalibrationPip,
  outpostCalibrationPipScripCost,
  outpostItemEconomy,
  scaleStatsForCalibration,
} from './outpost';

/* ---------- Identifiers & Constants ---------- */

export const OUTPOST_SERVICE_HUB_IDS = ['hub_foundry', 'hub_gallery', 'hub_bleach', 'hub_collapse'] as const;
export type OutpostServiceHubId = (typeof OUTPOST_SERVICE_HUB_IDS)[number];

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
export const OUTPOST_SUPPLY_TASK_DEFAULT_GAIN = 100;

/* ---------- Zod Schemas ---------- */

export const OutpostServiceHubIdSchema: z.ZodType<OutpostServiceHubId> = z.enum(OUTPOST_SERVICE_HUB_IDS);
export const OutpostServiceIdSchema: z.ZodType<OutpostServiceId> = z.enum(OUTPOST_SERVICE_IDS);
export const CalibrationTierSchema: z.ZodType<CalibrationTier> = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export const StandingTierSchema: z.ZodType<StandingTier> = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export const OutpostRecipeIdSchema: z.ZodType<OutpostRecipeId> = z.enum(OUTPOST_RECIPE_IDS);

export const CurrencyCostSchema: z.ZodType<CurrencyCost> = z.object({
  scrip: z.number().int().min(0),
  tape: z.number().int().min(0),
  redactions: z.number().int().min(0),
});

export interface OutpostHubProgress {
  hubId: OutpostServiceHubId;
  unlocked: boolean;
  standingPoints: number;
  standingTier: StandingTier;
  restockCycle: number;
  tradesCompleted: number;
  craftsCompleted: number;
  supplyTasksCompleted: string[];
  purchasedOfferIndices: number[];
}

export const OutpostHubProgressSchema: z.ZodType<OutpostHubProgress> = z.object({
  hubId: OutpostServiceHubIdSchema,
  unlocked: z.boolean(),
  standingPoints: z.number().int().min(0),
  standingTier: StandingTierSchema,
  restockCycle: z.number().int().min(0),
  tradesCompleted: z.number().int().min(0),
  craftsCompleted: z.number().int().min(0),
  supplyTasksCompleted: z.array(z.string().min(1)),
  purchasedOfferIndices: z.array(z.number().int().min(0)),
});

export interface OutpostServicesState {
  seed: number;
  maxSector: 1 | 2 | 3 | 4 | 5;
  hubs: Record<OutpostServiceHubId, OutpostHubProgress>;
}

export const OutpostServicesStateSchema: z.ZodType<OutpostServicesState> = z.object({
  seed: z.number().int(),
  maxSector: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  hubs: z.object({
    hub_foundry: OutpostHubProgressSchema,
    hub_gallery: OutpostHubProgressSchema,
    hub_bleach: OutpostHubProgressSchema,
    hub_collapse: OutpostHubProgressSchema,
  }),
});

/* ---------- Calibration Tiers ---------- */

export interface CalibrationTierSpec {
  readonly tier: CalibrationTier;
  readonly id: 'field_forge' | 'optic_precision' | 'archival_vault' | 'paradox_overclock';
  readonly name: string;
  readonly hubId: OutpostServiceHubId;
  readonly minSector: 2 | 3 | 4 | 5;
  readonly minPip: number;
  readonly maxPip: number;
  readonly scripMultiplier: number;
  readonly statMultiplierAtCap: number;
}

export const CALIBRATION_TIER_SPECS: Readonly<Record<CalibrationTier, CalibrationTierSpec>> = Object.freeze({
  1: Object.freeze({
    tier: 1,
    id: 'field_forge',
    name: 'Tier I // Field Foundry',
    hubId: 'hub_foundry',
    minSector: 2,
    minPip: 0,
    maxPip: 5,
    scripMultiplier: 1.0,
    statMultiplierAtCap: calibrationStatMultiplier(5),
  }),
  2: Object.freeze({
    tier: 2,
    id: 'optic_precision',
    name: 'Tier II // Optic Precision',
    hubId: 'hub_gallery',
    minSector: 3,
    minPip: 0,
    maxPip: 9,
    scripMultiplier: 1.15,
    statMultiplierAtCap: calibrationStatMultiplier(9),
  }),
  3: Object.freeze({
    tier: 3,
    id: 'archival_vault',
    name: 'Tier III // Archival Vault',
    hubId: 'hub_bleach',
    minSector: 4,
    minPip: 0,
    maxPip: 12,
    scripMultiplier: 1.3,
    statMultiplierAtCap: calibrationStatMultiplier(12),
  }),
  4: Object.freeze({
    tier: 4,
    id: 'paradox_overclock',
    name: 'Tier IV // Paradox Overclock',
    hubId: 'hub_collapse',
    minSector: 5,
    minPip: 0,
    maxPip: MAX_CALIBRATION,
    scripMultiplier: 1.5,
    statMultiplierAtCap: calibrationStatMultiplier(MAX_CALIBRATION),
  }),
});

/** Returns the CalibrationTier (`1..4`) required for a given target pip (`1..15`). */
export function calibrationTierForPip(targetPip: number): CalibrationTier {
  if (targetPip <= 5) return 1;
  if (targetPip <= 9) return 2;
  if (targetPip <= 12) return 3;
  return 4;
}

/* ---------- Service Catalog ---------- */

export interface OutpostServiceDescriptor {
  readonly hubId: OutpostServiceHubId;
  readonly sector: 2 | 3 | 4 | 5;
  readonly outpostNumber: 'II' | 'III' | 'IV' | 'V';
  readonly label: string;
  readonly serviceId: OutpostServiceId;
  readonly serviceName: string;
  readonly vendorTitle: string;
  readonly benchTitle: string;
  readonly terminalTitle: string;
  readonly sectorName: string;
  readonly calibrationTier: CalibrationTier;
  readonly maxCalibrationPip: number;
  readonly maxStockTier: Tier;
  readonly requiresFrictionForParadox: boolean;
  readonly hazardTag: string;
  readonly recipeIds: readonly OutpostRecipeId[];
}

export const OUTPOST_SERVICE_CATALOG: Readonly<Record<OutpostServiceHubId, OutpostServiceDescriptor>> =
  Object.freeze({
    hub_foundry: Object.freeze({
      hubId: 'hub_foundry',
      sector: 2,
      outpostNumber: 'II',
      label: HUB_FOUNDRY.label,
      serviceId: 'foundry_smelt_reforge',
      serviceName: 'Foundry Smelt-Reforge',
      vendorTitle: 'Sodium Quartermaster Kiosk',
      benchTitle: 'Smelt-Reforge Furnace',
      terminalTitle: 'Foundry Telemetry Terminal',
      sectorName: 'Sector 02 // Ferrofluid Foundry',
      calibrationTier: 1,
      maxCalibrationPip: CALIBRATION_TIER_SPECS[1].maxPip,
      maxStockTier: 4,
      requiresFrictionForParadox: false,
      hazardTag: 'thermal_slag_surge',
      recipeIds: Object.freeze([
        'foundry_smelt_gear',
        'foundry_scrip_to_tape',
        'foundry_smelt_reforge',
      ] as const),
    }),
    hub_gallery: Object.freeze({
      hubId: 'hub_gallery',
      sector: 3,
      outpostNumber: 'III',
      label: HUB_GALLERY.label,
      serviceId: 'gallery_optics_bench',
      serviceName: 'Gallery Optics Bench',
      vendorTitle: 'Optic Requisition Counter',
      benchTitle: 'Optics & Socket Alignment Bench',
      terminalTitle: 'Optic Wing Telemetry Terminal',
      sectorName: 'Sector 03 // Refraction Galleries',
      calibrationTier: 2,
      maxCalibrationPip: CALIBRATION_TIER_SPECS[2].maxPip,
      maxStockTier: 5,
      requiresFrictionForParadox: false,
      hazardTag: 'chromatic_refraction',
      recipeIds: Object.freeze([
        'gallery_synthesize_lens',
        'gallery_synthesize_cue',
        'gallery_socket_assemble',
        'gallery_socket_extract',
        'gallery_optics_tune',
      ] as const),
    }),
    hub_bleach: Object.freeze({
      hubId: 'hub_bleach',
      sector: 4,
      outpostNumber: 'IV',
      label: HUB_BLEACH.label,
      serviceId: 'bleach_redaction_vault',
      serviceName: 'Bleach-Space Redaction Vault',
      vendorTitle: 'Archival Redaction Desk',
      benchTitle: 'Redaction & Frame Elevation Vault',
      terminalTitle: 'Bleached Sector Telemetry Terminal',
      sectorName: 'Sector 04 // Bleached Drafting Void',
      calibrationTier: 3,
      maxCalibrationPip: CALIBRATION_TIER_SPECS[3].maxPip,
      maxStockTier: 5,
      requiresFrictionForParadox: false,
      hazardTag: 'bleach_exposure',
      recipeIds: Object.freeze([
        'bleach_mint_redaction',
        'bleach_declassify_redaction',
        'bleach_affix_scrub',
        'bleach_frame_ascend',
      ] as const),
    }),
    hub_collapse: Object.freeze({
      hubId: 'hub_collapse',
      sector: 5,
      outpostNumber: 'V',
      label: HUB_COLLAPSE.label,
      serviceId: 'collapse_paradox_forge',
      serviceName: 'Collapse-Zone Paradox Foundry',
      vendorTitle: 'Unredacted Contraband Terminal',
      benchTitle: 'Paradox Calibration Press',
      terminalTitle: 'Collapse-Zone Telemetry Terminal',
      sectorName: 'Sector 05 // Signal Collapse Core',
      calibrationTier: 4,
      maxCalibrationPip: CALIBRATION_TIER_SPECS[4].maxPip,
      maxStockTier: 6,
      requiresFrictionForParadox: true,
      hazardTag: 'paradox_fracture',
      recipeIds: Object.freeze([
        'collapse_paradox_imbue',
        'collapse_paradox_forge',
        'collapse_paradox_reforge',
      ] as const),
    }),
  });

export const OUTPOST_SERVICES_BY_ID: Readonly<Record<OutpostServiceId, OutpostServiceDescriptor>> =
  Object.freeze({
    foundry_smelt_reforge: OUTPOST_SERVICE_CATALOG.hub_foundry,
    gallery_optics_bench: OUTPOST_SERVICE_CATALOG.hub_gallery,
    bleach_redaction_vault: OUTPOST_SERVICE_CATALOG.hub_bleach,
    collapse_paradox_forge: OUTPOST_SERVICE_CATALOG.hub_collapse,
  });

/* ---------- Crafting Recipe Catalog ---------- */

export type OutpostRecipeKind = 'conversion' | 'upgrade' | 'socket' | 'synthesis' | 'paradox';

export interface OutpostRecipeSpec {
  readonly id: OutpostRecipeId;
  readonly hubId: OutpostServiceHubId;
  readonly serviceId: OutpostServiceId;
  readonly kind: OutpostRecipeKind;
  readonly label: string;
  readonly description: string;
  readonly minSector: 2 | 3 | 4 | 5;
  readonly minStandingTier: StandingTier;
  readonly minFriction: number;
  readonly baseCost: CurrencyCost;
}

export const OUTPOST_RECIPE_CATALOG: Readonly<Record<OutpostRecipeId, OutpostRecipeSpec>> = Object.freeze({
  foundry_smelt_gear: Object.freeze({
    id: 'foundry_smelt_gear',
    hubId: 'hub_foundry',
    serviceId: 'foundry_smelt_reforge',
    kind: 'conversion',
    label: 'Smelt Surplus Gear',
    description: 'Smelts an unlocked bag item into Tape & Bolts plus reclaimed scrip.',
    minSector: 2,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 0, tape: 0, redactions: 0 }),
  }),
  foundry_scrip_to_tape: Object.freeze({
    id: 'foundry_scrip_to_tape',
    hubId: 'hub_foundry',
    serviceId: 'foundry_smelt_reforge',
    kind: 'conversion',
    label: 'Press Scrip into Tape & Bolts',
    description: 'Converts 60 Scrip into 6 Tape & Bolts at the Foundry press.',
    minSector: 2,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 60, tape: 0, redactions: 0 }),
  }),
  foundry_smelt_reforge: Object.freeze({
    id: 'foundry_smelt_reforge',
    hubId: 'hub_foundry',
    serviceId: 'foundry_smelt_reforge',
    kind: 'upgrade',
    label: 'Smelt-Reforge Armament',
    description:
      'Reforges an unlocked item, upgrading Tier 1–2 up to Tier 3 and adding +1 calibration (cap 5).',
    minSector: 2,
    minStandingTier: 2,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 75, tape: 6, redactions: 0 }),
  }),
  gallery_synthesize_lens: Object.freeze({
    id: 'gallery_synthesize_lens',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'synthesis',
    label: 'Synthesize Optic Lens',
    description: 'Grinds a fresh Optic Lens calibrated to sector level and Gallery standing.',
    minSector: 3,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 90, tape: 5, redactions: 0 }),
  }),
  gallery_synthesize_cue: Object.freeze({
    id: 'gallery_synthesize_cue',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'synthesis',
    label: 'Synthesize Cue Core',
    description: 'Encodes a fresh Cue Core for Rig Frame socketing.',
    minSector: 3,
    minStandingTier: 2,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 110, tape: 6, redactions: 1 }),
  }),
  gallery_socket_assemble: Object.freeze({
    id: 'gallery_socket_assemble',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'socket',
    label: 'Optics Bench Socket Assembly',
    description: 'Aligns and inserts an Optic Lens or Cue Core into a Tier 5–6 Rig Frame.',
    minSector: 3,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 25, tape: 3, redactions: 0 }),
  }),
  gallery_socket_extract: Object.freeze({
    id: 'gallery_socket_extract',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'socket',
    label: 'Optics Bench Module Extraction',
    description: 'Safely unseats a socketed Optic Lens or Cue Core back to inventory.',
    minSector: 3,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 35, tape: 4, redactions: 0 }),
  }),
  gallery_optics_tune: Object.freeze({
    id: 'gallery_optics_tune',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'upgrade',
    label: 'Optics Polish & Tier Tune',
    description: 'Promotes an Optic Lens or Cue Core by +1 tier (up to Tier 5) and sharpens its stat bonus.',
    minSector: 3,
    minStandingTier: 3,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 130, tape: 8, redactions: 1 }),
  }),
  bleach_mint_redaction: Object.freeze({
    id: 'bleach_mint_redaction',
    hubId: 'hub_bleach',
    serviceId: 'bleach_redaction_vault',
    kind: 'conversion',
    label: 'Certify Redaction Seals',
    description: 'Converts 120 Scrip and 8 Tape & Bolts into 2 Redaction Seals.',
    minSector: 4,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 120, tape: 8, redactions: 0 }),
  }),
  bleach_declassify_redaction: Object.freeze({
    id: 'bleach_declassify_redaction',
    hubId: 'hub_bleach',
    serviceId: 'bleach_redaction_vault',
    kind: 'conversion',
    label: 'Declassify Redaction Seal',
    description: 'Converts 1 Redaction Seal into 75 Scrip and 4 Tape & Bolts.',
    minSector: 4,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 0, tape: 0, redactions: 1 }),
  }),
  bleach_affix_scrub: Object.freeze({
    id: 'bleach_affix_scrub',
    hubId: 'hub_bleach',
    serviceId: 'bleach_redaction_vault',
    kind: 'upgrade',
    label: 'Redaction Affix Scrub',
    description: 'Deterministically scrubs and rerolls one affix slot on an unlocked gear piece.',
    minSector: 4,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 80, tape: 0, redactions: 1 }),
  }),
  bleach_frame_ascend: Object.freeze({
    id: 'bleach_frame_ascend',
    hubId: 'hub_bleach',
    serviceId: 'bleach_redaction_vault',
    kind: 'upgrade',
    label: 'Rig Frame Ascension (Tier 5)',
    description:
      'Elevates a Tier 3–4 gear piece into a Tier 5 Socketed Rig Frame with dual Lens/Cue sockets.',
    minSector: 4,
    minStandingTier: 2,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 220, tape: 14, redactions: 3 }),
  }),
  collapse_paradox_imbue: Object.freeze({
    id: 'collapse_paradox_imbue',
    hubId: 'hub_collapse',
    serviceId: 'collapse_paradox_forge',
    kind: 'paradox',
    label: 'Paradox Frame Overclock (Tier 6)',
    description:
      'Recompiles a Tier 5 Rig Frame into a Tier 6 Unredacted Paradox item (requires Friction > 0).',
    minSector: 5,
    minStandingTier: 1,
    minFriction: 1,
    baseCost: Object.freeze({ scrip: 320, tape: 18, redactions: 5 }),
  }),
  collapse_paradox_forge: Object.freeze({
    id: 'collapse_paradox_forge',
    hubId: 'hub_collapse',
    serviceId: 'collapse_paradox_forge',
    kind: 'paradox',
    label: 'Fabricate Unredacted Paradox',
    description: 'Manifests a fresh Tier 6 Unredacted Paradox item gated on active Friction.',
    minSector: 5,
    minStandingTier: 2,
    minFriction: 10,
    baseCost: Object.freeze({ scrip: 380, tape: 22, redactions: 6 }),
  }),
  collapse_paradox_reforge: Object.freeze({
    id: 'collapse_paradox_reforge',
    hubId: 'hub_collapse',
    serviceId: 'collapse_paradox_forge',
    kind: 'paradox',
    label: 'Reforge Paradox Affixes',
    description: 'Rewrites Paradox affixes on a Tier 6 item using active Friction and Redactions.',
    minSector: 5,
    minStandingTier: 1,
    minFriction: 1,
    baseCost: Object.freeze({ scrip: 180, tape: 10, redactions: 3 }),
  }),
});

/* ---------- State Creation & Progression ---------- */

export function standingTierForPoints(points: number): StandingTier {
  const safe = Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0;
  if (safe >= STANDING_THRESHOLDS[4]) return 4;
  if (safe >= STANDING_THRESHOLDS[3]) return 3;
  if (safe >= STANDING_THRESHOLDS[2]) return 2;
  return 1;
}

function createHubProgress(hubId: OutpostServiceHubId, unlocked: boolean): OutpostHubProgress {
  return {
    hubId,
    unlocked,
    standingPoints: 0,
    standingTier: 1,
    restockCycle: 0,
    tradesCompleted: 0,
    craftsCompleted: 0,
    supplyTasksCompleted: [],
    purchasedOfferIndices: [],
  };
}

/**
 * Creates a deterministic Outpost II–V services state, automatically unlocking outposts
 * whose sector (`2..5`) is `<= maxSector`.
 */
export function createOutpostServicesState(
  seed: number,
  maxSector: 1 | 2 | 3 | 4 | 5 = 2,
): OutpostServicesState {
  const clampedInst = Math.max(1, Math.min(5, Math.floor(maxSector))) as 1 | 2 | 3 | 4 | 5;
  return {
    seed: seed | 0,
    maxSector: clampedInst,
    hubs: {
      hub_foundry: createHubProgress('hub_foundry', clampedInst >= 2),
      hub_gallery: createHubProgress('hub_gallery', clampedInst >= 3),
      hub_bleach: createHubProgress('hub_bleach', clampedInst >= 4),
      hub_collapse: createHubProgress('hub_collapse', clampedInst >= 5),
    },
  };
}

/** Safely parses persisted Outpost II–V services state with deterministic fallback defaults. */
export function parseOutpostServicesState(raw: unknown, fallbackSeed = 1): OutpostServicesState {
  const parsed = OutpostServicesStateSchema.safeParse(raw);
  if (!parsed.success) return createOutpostServicesState(fallbackSeed, 2);
  const data = parsed.data;
  for (const hubId of OUTPOST_SERVICE_HUB_IDS) {
    const progress = data.hubs[hubId];
    progress.standingTier = standingTierForPoints(progress.standingPoints);
    if (data.maxSector >= OUTPOST_SERVICE_CATALOG[hubId].sector) {
      progress.unlocked = true;
    }
  }
  return data;
}

/** Alias for `parseOutpostServicesState` matching campaign persistence helper naming. */
export const parseOutpostServicesStateOrDefault = parseOutpostServicesState;

export interface Outpost2ServiceHudState {
  readonly hubId: 'hub_foundry';
  readonly unlocked: boolean;
  readonly restockTier: 1 | 2 | 3;
  readonly restockCostScrip: number;
  readonly repairCostScrip: number;
  readonly standingPoints: number;
  readonly standingTier: StandingTier;
  readonly maxCalibrationPip: number;
  readonly unlockedRecipes: readonly OutpostRecipeId[];
  readonly zoneClearances: Readonly<
    Record<'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew', 'uncleared' | 'in_progress' | 'cleared'>
  >;
  readonly capstoneDefeated: boolean;
  readonly unlockedConsumableIds: readonly string[];
  readonly consumableInventory: Readonly<Record<string, number>>;
  readonly restockCycle: number;
}

export interface Outpost2HubHudOptions {
  readonly restockTier?: 1 | 2 | 3;
  readonly repairCostScrip?: number;
  readonly unlockedConsumableIds?: readonly string[];
  readonly consumableInventory?: Readonly<Record<string, number>>;
  readonly zoneClearances?: Readonly<
    Record<'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew', 'uncleared' | 'in_progress' | 'cleared'>
  >;
  readonly capstoneDefeated?: boolean;
}

/** Projects a read-only Outpost II (`hub_foundry`) HUD service snapshot. */
export function getOutpost2HubHudState(
  state: OutpostServicesState,
  options: Outpost2HubHudOptions = {},
): Outpost2ServiceHudState {
  const unlocked = isOutpostUnlocked(state, 'hub_foundry');
  const progress = state.hubs.hub_foundry;
  const restockTier = options.restockTier ?? 1;
  const restockCostScrip = restockTier === 1 ? 120 : restockTier === 2 ? 260 : 0;
  const repairCostScrip = Math.max(0, Math.floor(options.repairCostScrip ?? 0));
  const unlockedRecipes = unlocked
    ? OUTPOST_SERVICE_CATALOG.hub_foundry.recipeIds.filter(
        (id) => progress.standingTier >= OUTPOST_RECIPE_CATALOG[id].minStandingTier,
      )
    : [];

  return {
    hubId: 'hub_foundry',
    unlocked,
    restockTier,
    restockCostScrip,
    repairCostScrip,
    standingPoints: progress.standingPoints,
    standingTier: progress.standingTier,
    maxCalibrationPip: getOutpostMaxCalibrationPip(state, 'hub_foundry'),
    unlockedRecipes,
    zoneClearances: options.zoneClearances ?? {
      sodium_lightbox: 'uncleared',
      ferrofluid_forge: 'uncleared',
      amber_dew: 'uncleared',
    },
    capstoneDefeated: Boolean(options.capstoneDefeated),
    unlockedConsumableIds: options.unlockedConsumableIds ? [...options.unlockedConsumableIds] : [],
    consumableInventory: options.consumableInventory ? { ...options.consumableInventory } : {},
    restockCycle: progress.restockCycle,
  };
}

/** Returns true when `hubId` is unlocked either explicitly or by campaign sector progress. */
export function isOutpostUnlocked(state: OutpostServicesState, hubId: OutpostServiceHubId): boolean {
  const spec = OUTPOST_SERVICE_CATALOG[hubId];
  return state.hubs[hubId].unlocked || state.maxSector >= spec.sector;
}

/**
 * Advances `maxSector` (monotonically) and unlocks newly reached Outpost II–V hubs.
 * Returns the list of hub ids newly unlocked by this call.
 */
export function unlockOutpostsForSector(
  state: OutpostServicesState,
  sector: 1 | 2 | 3 | 4 | 5,
): OutpostServiceHubId[] {
  const clamped = Math.max(1, Math.min(5, Math.floor(sector))) as 1 | 2 | 3 | 4 | 5;
  if (clamped > state.maxSector) {
    state.maxSector = clamped;
  }
  const newlyUnlocked: OutpostServiceHubId[] = [];
  for (const hubId of OUTPOST_SERVICE_HUB_IDS) {
    const spec = OUTPOST_SERVICE_CATALOG[hubId];
    if (state.maxSector >= spec.sector && !state.hubs[hubId].unlocked) {
      state.hubs[hubId].unlocked = true;
      newlyUnlocked.push(hubId);
    }
  }
  return newlyUnlocked;
}

export interface StandingUpdateResult {
  readonly ok: boolean;
  readonly reason?: 'outpost_locked' | 'invalid_points';
  readonly hubId: OutpostServiceHubId;
  readonly previousTier: StandingTier;
  readonly newTier: StandingTier;
  readonly standingPoints: number;
  readonly unlockedTierUp: boolean;
}

/** Adds standing points to an unlocked Outpost II–V hub and updates its Standing Tier (`1..4`). */
export function awardOutpostStanding(
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
  points: number,
  source: 'trade' | 'craft' | 'supply' = 'supply',
): StandingUpdateResult {
  const progress = state.hubs[hubId];
  if (!isOutpostUnlocked(state, hubId)) {
    return {
      ok: false,
      reason: 'outpost_locked',
      hubId,
      previousTier: progress.standingTier,
      newTier: progress.standingTier,
      standingPoints: progress.standingPoints,
      unlockedTierUp: false,
    };
  }
  if (!Number.isFinite(points) || points < 0) {
    return {
      ok: false,
      reason: 'invalid_points',
      hubId,
      previousTier: progress.standingTier,
      newTier: progress.standingTier,
      standingPoints: progress.standingPoints,
      unlockedTierUp: false,
    };
  }

  const prevTier = progress.standingTier;
  progress.standingPoints += Math.floor(points);
  progress.standingTier = standingTierForPoints(progress.standingPoints);
  if (source === 'trade') progress.tradesCompleted += 1;
  if (source === 'craft') progress.craftsCompleted += 1;

  return {
    ok: true,
    hubId,
    previousTier: prevTier,
    newTier: progress.standingTier,
    standingPoints: progress.standingPoints,
    unlockedTierUp: progress.standingTier > prevTier,
  };
}

export interface SupplyTaskResult extends StandingUpdateResult {
  readonly taskId: string;
  readonly alreadyCompleted: boolean;
}

/**
 * Records completion of a named hub supply task for `hubId`, awarding standing once per `taskId`.
 */
export function completeHubSupplyTask(
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
  taskId: string,
  standingReward = OUTPOST_SUPPLY_TASK_DEFAULT_GAIN,
): SupplyTaskResult {
  const progress = state.hubs[hubId];
  if (!isOutpostUnlocked(state, hubId)) {
    return {
      ok: false,
      reason: 'outpost_locked',
      hubId,
      taskId,
      alreadyCompleted: false,
      previousTier: progress.standingTier,
      newTier: progress.standingTier,
      standingPoints: progress.standingPoints,
      unlockedTierUp: false,
    };
  }
  if (progress.supplyTasksCompleted.includes(taskId)) {
    return {
      ok: true,
      hubId,
      taskId,
      alreadyCompleted: true,
      previousTier: progress.standingTier,
      newTier: progress.standingTier,
      standingPoints: progress.standingPoints,
      unlockedTierUp: false,
    };
  }
  const update = awardOutpostStanding(state, hubId, standingReward, 'supply');
  if (update.ok) {
    progress.supplyTasksCompleted.push(taskId);
  }
  return {
    ...update,
    taskId,
    alreadyCompleted: false,
  };
}

/* ---------- Currency Helpers ---------- */

export function canAffordServiceCost(
  currencies: Readonly<Currencies>,
  cost: Readonly<CurrencyCost>,
): boolean {
  return (
    Number.isFinite(currencies.scrip) &&
    Number.isFinite(currencies.tape) &&
    Number.isFinite(currencies.redactions) &&
    currencies.scrip >= cost.scrip &&
    currencies.tape >= cost.tape &&
    currencies.redactions >= cost.redactions
  );
}

function spendServiceCost(currencies: Currencies, cost: Readonly<CurrencyCost>): void {
  currencies.scrip -= cost.scrip;
  currencies.tape -= cost.tape;
  currencies.redactions -= cost.redactions;
}

/* ---------- Outpost II–V Calibration Tiers ---------- */

/** Returns the maximum Calibration Tier (`1..4`, or `0` if locked) available at `hubId`. */
export function getUnlockedCalibrationTier(
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
): CalibrationTier | 0 {
  if (!isOutpostUnlocked(state, hubId)) return 0;
  return OUTPOST_SERVICE_CATALOG[hubId].calibrationTier;
}

/** Returns the maximum calibration pip (`5`, `9`, `12`, `15`, or `0` if locked) allowed at `hubId`. */
export function getOutpostMaxCalibrationPip(state: OutpostServicesState, hubId: OutpostServiceHubId): number {
  const tier = getUnlockedCalibrationTier(state, hubId);
  if (tier === 0) return 0;
  return CALIBRATION_TIER_SPECS[tier].maxPip;
}

export interface OutpostCalibrationCostBreakdown extends CurrencyCost {
  readonly hubId: OutpostServiceHubId;
  readonly calibrationTier: CalibrationTier;
  readonly fromPip: number;
  readonly toPip: number;
}

/**
 * Computes deterministic `scrip`, `tape`, and `redactions` costs to calibrate an item from
 * `currentPip` by `pips` steps at `hubId`.
 */
export function calculateOutpostServiceCalibrationCost(
  hubId: OutpostServiceHubId,
  currentPip: number,
  pips: number,
  level: number,
  itemTier: Tier,
): OutpostCalibrationCostBreakdown {
  const spec = OUTPOST_SERVICE_CATALOG[hubId];
  const tierSpec = CALIBRATION_TIER_SPECS[spec.calibrationTier];
  if (
    !isValidCalibrationPip(currentPip) ||
    !Number.isInteger(pips) ||
    pips < 1 ||
    currentPip + pips > MAX_CALIBRATION
  ) {
    return {
      hubId,
      calibrationTier: spec.calibrationTier,
      fromPip: currentPip,
      toPip: currentPip,
      scrip: 0,
      tape: 0,
      redactions: 0,
    };
  }

  let scrip = 0;
  let tape = 0;
  let redactions = 0;
  const toPip = currentPip + pips;

  for (let pip = currentPip; pip < toPip; pip++) {
    const nextPip = pip + 1;
    const pipTier = calibrationTierForPip(nextPip);
    const baseScrip = outpostCalibrationPipScripCost(pip, level, itemTier);
    scrip += Math.max(1, rounded(baseScrip * tierSpec.scripMultiplier));
    tape += pipTier;
    if (pipTier === 3) redactions += 1;
    else if (pipTier === 4) redactions += 2;
  }

  return {
    hubId,
    calibrationTier: calibrationTierForPip(toPip),
    fromPip: currentPip,
    toPip,
    scrip,
    tape,
    redactions,
  };
}

export type OutpostCalibrationFailureReason =
  | 'outpost_locked'
  | 'not_found'
  | 'item_locked'
  | 'not_calibratable'
  | 'invalid_pip_count'
  | 'exceeds_hub_calibration_tier'
  | 'max_calibration'
  | 'insufficient_currencies';

export interface OutpostServiceCalibrationResult {
  readonly ok: boolean;
  readonly reason?: OutpostCalibrationFailureReason;
  readonly hubId: OutpostServiceHubId;
  readonly calibrationTier: CalibrationTier | 0;
  readonly itemId: number;
  readonly previousCalibration: number;
  readonly newCalibration: number;
  readonly cost: CurrencyCost;
  readonly multiplier: number;
  readonly scaledStats: Item['stats'];
}

/**
 * Calibrates an owned gear/weapon item at an unlocked Outpost II–V service station,
 * enforcing that outpost's Calibration Tier ceiling (`5 / 9 / 12 / 15`), item lock guard,
 * and `scrip / tape / redactions` balances.
 */
export function calibrateAtOutpostService(
  state: OutpostServicesState,
  inv: InventoryState,
  hubId: OutpostServiceHubId,
  itemId: number,
  pips = 1,
): OutpostServiceCalibrationResult {
  const zeroCost: CurrencyCost = { scrip: 0, tape: 0, redactions: 0 };
  const unlockedTier = getUnlockedCalibrationTier(state, hubId);
  if (unlockedTier === 0) {
    return {
      ok: false,
      reason: 'outpost_locked',
      hubId,
      calibrationTier: 0,
      itemId,
      previousCalibration: 0,
      newCalibration: 0,
      cost: zeroCost,
      multiplier: 1,
      scaledStats: {},
    };
  }

  const item = findOwned(inv, itemId);
  if (!item) {
    return {
      ok: false,
      reason: 'not_found',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: 0,
      newCalibration: 0,
      cost: zeroCost,
      multiplier: 1,
      scaledStats: {},
    };
  }
  if (isItemLockedForCrafting(item)) {
    return {
      ok: false,
      reason: 'item_locked',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }
  if (!isCalibratableItem(item)) {
    return {
      ok: false,
      reason: 'not_calibratable',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: 1,
      scaledStats: {},
    };
  }
  if (!Number.isInteger(pips) || pips < 1 || !isValidCalibrationPip(item.calibration)) {
    return {
      ok: false,
      reason: 'invalid_pip_count',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }
  if (item.calibration >= MAX_CALIBRATION || item.calibration + pips > MAX_CALIBRATION) {
    return {
      ok: false,
      reason: 'max_calibration',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }

  const maxPip = CALIBRATION_TIER_SPECS[unlockedTier].maxPip;
  if (item.calibration + pips > maxPip) {
    return {
      ok: false,
      reason: 'exceeds_hub_calibration_tier',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }

  const breakdown = calculateOutpostServiceCalibrationCost(
    hubId,
    item.calibration,
    pips,
    item.level,
    item.tier,
  );
  const cost: CurrencyCost = {
    scrip: breakdown.scrip,
    tape: breakdown.tape,
    redactions: breakdown.redactions,
  };
  if (!canAffordServiceCost(inv.currencies, cost)) {
    return {
      ok: false,
      reason: 'insufficient_currencies',
      hubId,
      calibrationTier: breakdown.calibrationTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }

  const previousCalibration = item.calibration;
  spendServiceCost(inv.currencies, cost);
  item.calibration = breakdown.toPip;
  recomputeValue(item);
  awardOutpostStanding(state, hubId, pips * OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP, 'craft');

  return {
    ok: true,
    hubId,
    calibrationTier: breakdown.calibrationTier,
    itemId,
    previousCalibration,
    newCalibration: item.calibration,
    cost,
    multiplier: calibrationStatMultiplier(item.calibration),
    scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
  };
}

/* ---------- Specialized Vendor Stock Tiers & Unique Hub Restocks ---------- */

export interface OutpostVendorOffer extends StockEntry {
  readonly index: number;
  readonly offerId: string;
  readonly hubId: OutpostServiceHubId;
  readonly minStandingTier: StandingTier;
  readonly stockTier: Tier;
  readonly specialtyTag: string;
  readonly unlocked: boolean;
  readonly sold: boolean;
}

export interface OutpostVendorInventory {
  readonly hubId: OutpostServiceHubId;
  readonly vendorTitle: string;
  readonly unlocked: boolean;
  readonly standingTier: StandingTier;
  readonly restockCycle: number;
  readonly offers: readonly OutpostVendorOffer[];
}

export interface VendorGenerationContext {
  readonly level: number;
  readonly friction?: number;
  readonly deaths?: number;
}

interface OfferBlueprint {
  readonly minStandingTier: StandingTier;
  readonly tier: Tier;
  readonly kind?: Item['kind'];
  readonly weaponClass?: WeaponClass;
  readonly base?: string;
  readonly currency: StockEntry['currency'];
  readonly specialtyTag: string;
  readonly paradox?: boolean;
}

const HUB_VENDOR_BLUEPRINTS: Readonly<Record<OutpostServiceHubId, readonly OfferBlueprint[]>> = {
  hub_foundry: [
    {
      minStandingTier: 1,
      tier: 2,
      kind: 'weapon',
      weaponClass: 'halberd',
      currency: 'scrip',
      specialtyTag: 'foundry_heavy_armament',
    },
    {
      minStandingTier: 1,
      tier: 2,
      kind: 'chest',
      currency: 'tape',
      specialtyTag: 'foundry_plate_rig',
    },
    {
      minStandingTier: 2,
      tier: 3,
      kind: 'weapon',
      weaponClass: 'shotgun',
      currency: 'scrip',
      specialtyTag: 'foundry_contraband_bore',
    },
    {
      minStandingTier: 3,
      tier: 3,
      kind: 'boots',
      currency: 'tape',
      specialtyTag: 'foundry_slag_treads',
    },
    {
      minStandingTier: 4,
      tier: 4,
      kind: 'weapon',
      currency: 'scrip',
      specialtyTag: 'foundry_apex_relic',
    },
  ],
  hub_gallery: [
    {
      minStandingTier: 1,
      tier: 3,
      kind: 'lens',
      currency: 'scrip',
      specialtyTag: 'gallery_lens_stock',
    },
    {
      minStandingTier: 1,
      tier: 3,
      kind: 'head',
      currency: 'scrip',
      specialtyTag: 'gallery_optic_visor',
    },
    {
      minStandingTier: 2,
      tier: 3,
      kind: 'cue',
      currency: 'redactions',
      specialtyTag: 'gallery_cue_core',
    },
    {
      minStandingTier: 3,
      tier: 4,
      kind: 'weapon',
      weaponClass: 'rifle',
      currency: 'scrip',
      specialtyTag: 'gallery_longlens_relic',
    },
    {
      minStandingTier: 4,
      tier: 5,
      kind: 'gloves',
      currency: 'scrip',
      specialtyTag: 'gallery_rig_frame',
    },
  ],
  hub_bleach: [
    {
      minStandingTier: 1,
      tier: 3,
      kind: 'lanyard',
      currency: 'scrip',
      specialtyTag: 'bleach_clearance_pass',
    },
    {
      minStandingTier: 1,
      tier: 4,
      kind: 'lens',
      base: 'lens_monochrome_bleach',
      currency: 'redactions',
      specialtyTag: 'bleach_monochrome_lens',
    },
    {
      minStandingTier: 2,
      tier: 4,
      kind: 'chest',
      currency: 'redactions',
      specialtyTag: 'bleach_archival_relic',
    },
    {
      minStandingTier: 3,
      tier: 5,
      kind: 'weapon',
      weaponClass: 'baton',
      currency: 'scrip',
      specialtyTag: 'bleach_socketed_frame',
    },
    {
      minStandingTier: 4,
      tier: 5,
      kind: 'head',
      currency: 'redactions',
      specialtyTag: 'bleach_apex_frame',
    },
  ],
  hub_collapse: [
    {
      minStandingTier: 1,
      tier: 4,
      kind: 'weapon',
      currency: 'scrip',
      specialtyTag: 'collapse_relic_armament',
    },
    {
      minStandingTier: 1,
      tier: 4,
      kind: 'cue',
      currency: 'redactions',
      specialtyTag: 'collapse_cue_stock',
    },
    {
      minStandingTier: 2,
      tier: 5,
      kind: 'chest',
      currency: 'scrip',
      specialtyTag: 'collapse_rig_frame',
    },
    {
      minStandingTier: 3,
      tier: 6,
      kind: 'weapon',
      currency: 'redactions',
      specialtyTag: 'collapse_paradox_weapon',
      paradox: true,
    },
    {
      minStandingTier: 4,
      tier: 6,
      kind: 'head',
      currency: 'redactions',
      specialtyTag: 'collapse_paradox_crown',
      paradox: true,
    },
  ],
};

function computeOfferPrice(item: Item, currency: StockEntry['currency'], standingTier: StandingTier): number {
  const discount = 1 - (standingTier - 1) * 0.05;
  if (currency === 'scrip') {
    return Math.max(10, rounded(item.value * 2.2 * discount));
  }
  if (currency === 'tape') {
    return Math.max(3, rounded(outpostItemEconomy(item).scrapTape * 1.4 * discount));
  }
  return Math.max(1, item.tier >= 6 ? 6 : item.tier >= 5 ? 4 : item.tier >= 4 ? 3 : 2);
}

function stockItemIdFor(hubId: OutpostServiceHubId, cycle: number, index: number): number {
  const hubOffset = OUTPOST_SERVICE_HUB_IDS.indexOf(hubId) + 1;
  return -(cycle * 100 + hubOffset * 20 + index + 1);
}

/**
 * Generates deterministic specialized vendor inventory for `hubId` at its current `restockCycle`.
 * Only offers whose `minStandingTier <= progress.standingTier` are marked `unlocked: true`.
 */
export function generateOutpostVendorStock(
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
  ctx: VendorGenerationContext,
): OutpostVendorInventory {
  const spec = OUTPOST_SERVICE_CATALOG[hubId];
  const progress = state.hubs[hubId];
  const hubUnlocked = isOutpostUnlocked(state, hubId);
  const level = clampLevel(ctx.level);
  const friction = Math.max(0, Math.min(100, ctx.friction ?? 0));
  const deaths = Math.max(0, Math.floor(ctx.deaths ?? 0));
  const blueprints = HUB_VENDOR_BLUEPRINTS[hubId];

  const offers: OutpostVendorOffer[] = [];
  for (let i = 0; i < blueprints.length; i++) {
    const bp = blueprints[i] as OfferBlueprint;
    const rng = createRng(
      deriveSeed(state.seed, `outpost_vendor:${hubId}:cycle:${progress.restockCycle}:slot:${i}`),
    );
    const idSource = { nextId: stockItemIdFor(hubId, progress.restockCycle, i) };

    let item: Item;
    if (bp.paradox && friction > 0) {
      const paradoxRes = generateTier6ParadoxItem(rng, idSource, {
        level,
        friction,
        kind: bp.kind as ItemSlot | undefined,
        weaponClass: bp.weaponClass,
      });
      item = paradoxRes.ok
        ? paradoxRes.item
        : generateItem(rng, idSource, {
            level,
            tier: 5,
            kind: bp.kind,
            weaponClass: bp.weaponClass,
            friction,
          });
    } else if (bp.kind === 'lens' || bp.kind === 'cue') {
      item = makeGem(rng, idSource, bp.kind, level, bp.tier, bp.base);
    } else {
      const effectiveTier: Tier = bp.paradox ? 5 : bp.tier;
      item = generateItem(rng, idSource, {
        level,
        tier: effectiveTier,
        kind: bp.kind,
        weaponClass: bp.weaponClass,
        base: bp.base,
        friction,
        allowExotic: effectiveTier >= 4,
      });
    }

    if (
      deaths > 0 &&
      isCalibratableItem(item) &&
      item.kind !== 'weapon' &&
      item.calibration === 0 &&
      spec.maxCalibrationPip > 0
    ) {
      item.calibration = Math.min(deaths, 3, spec.maxCalibrationPip);
      recomputeValue(item);
    }

    // Reassign deterministic negative stock id even if generateItem generated sub-parts.
    item.id = stockItemIdFor(hubId, progress.restockCycle, i);

    const unlocked = hubUnlocked && progress.standingTier >= bp.minStandingTier;
    const sold = progress.purchasedOfferIndices.includes(i);
    offers.push({
      index: i,
      offerId: `${hubId}:c${progress.restockCycle}:i${i}`,
      hubId,
      minStandingTier: bp.minStandingTier,
      stockTier: item.tier,
      specialtyTag: bp.specialtyTag,
      item,
      price: computeOfferPrice(item, bp.currency, progress.standingTier),
      currency: bp.currency,
      unlocked,
      sold,
    });
  }

  return {
    hubId,
    vendorTitle: spec.vendorTitle,
    unlocked: hubUnlocked,
    standingTier: progress.standingTier,
    restockCycle: progress.restockCycle,
    offers,
  };
}

/**
 * Triggers a unique restock cycle for a single Outpost II–V hub without affecting any other outpost.
 */
export function triggerOutpostRestock(state: OutpostServicesState, hubId: OutpostServiceHubId): number {
  const progress = state.hubs[hubId];
  progress.restockCycle += 1;
  progress.purchasedOfferIndices = [];
  return progress.restockCycle;
}

export type OutpostVendorBuyFailureReason =
  | 'outpost_locked'
  | 'invalid_offer'
  | 'standing_too_low'
  | 'already_sold'
  | 'inventory_full'
  | 'insufficient_currency';

export interface OutpostVendorBuyResult {
  readonly ok: boolean;
  readonly reason?: OutpostVendorBuyFailureReason;
  readonly hubId: OutpostServiceHubId;
  readonly offerId: string | null;
  readonly item: Item | null;
  readonly pricePaid: number;
  readonly currency: StockEntry['currency'] | null;
  readonly newStandingTier: StandingTier;
}

/**
 * Purchases an unlocked, unsold offer from an Outpost II–V vendor kiosk, assigning a fresh
 * positive bag item id, deducting currency, and advancing hub standing.
 */
export function buyOutpostVendorOffer(
  state: OutpostServicesState,
  inv: InventoryState,
  hubId: OutpostServiceHubId,
  offerIndex: number,
  ctx: VendorGenerationContext,
): OutpostVendorBuyResult {
  const progress = state.hubs[hubId];
  if (!isOutpostUnlocked(state, hubId)) {
    return {
      ok: false,
      reason: 'outpost_locked',
      hubId,
      offerId: null,
      item: null,
      pricePaid: 0,
      currency: null,
      newStandingTier: progress.standingTier,
    };
  }

  const vendor = generateOutpostVendorStock(state, hubId, ctx);
  const offer = vendor.offers[offerIndex];
  if (!offer) {
    return {
      ok: false,
      reason: 'invalid_offer',
      hubId,
      offerId: null,
      item: null,
      pricePaid: 0,
      currency: null,
      newStandingTier: progress.standingTier,
    };
  }
  if (progress.standingTier < offer.minStandingTier) {
    return {
      ok: false,
      reason: 'standing_too_low',
      hubId,
      offerId: offer.offerId,
      item: null,
      pricePaid: 0,
      currency: offer.currency,
      newStandingTier: progress.standingTier,
    };
  }
  if (offer.sold) {
    return {
      ok: false,
      reason: 'already_sold',
      hubId,
      offerId: offer.offerId,
      item: null,
      pricePaid: 0,
      currency: offer.currency,
      newStandingTier: progress.standingTier,
    };
  }
  if (inv.items.length >= INVENTORY_CAPACITY) {
    return {
      ok: false,
      reason: 'inventory_full',
      hubId,
      offerId: offer.offerId,
      item: null,
      pricePaid: 0,
      currency: offer.currency,
      newStandingTier: progress.standingTier,
    };
  }
  if (inv.currencies[offer.currency] < offer.price) {
    return {
      ok: false,
      reason: 'insufficient_currency',
      hubId,
      offerId: offer.offerId,
      item: null,
      pricePaid: 0,
      currency: offer.currency,
      newStandingTier: progress.standingTier,
    };
  }

  inv.currencies[offer.currency] -= offer.price;
  progress.purchasedOfferIndices.push(offerIndex);
  const bought: Item = { ...offer.item, id: inv.nextId++ };
  addItem(inv, bought);
  const standingRes = awardOutpostStanding(state, hubId, OUTPOST_TRADE_STANDING_GAIN, 'trade');

  return {
    ok: true,
    hubId,
    offerId: offer.offerId,
    item: bought,
    pricePaid: offer.price,
    currency: offer.currency,
    newStandingTier: standingRes.newTier,
  };
}

/* ---------- Specialized Crafting Bench Execution ---------- */

export type OutpostCraftRequest =
  | { readonly recipeId: 'foundry_smelt_gear'; readonly itemId: number }
  | { readonly recipeId: 'foundry_scrip_to_tape' }
  | { readonly recipeId: 'foundry_smelt_reforge'; readonly itemId: number }
  | { readonly recipeId: 'gallery_synthesize_lens'; readonly level?: number; readonly gemBaseId?: string }
  | { readonly recipeId: 'gallery_synthesize_cue'; readonly level?: number; readonly gemBaseId?: string }
  | { readonly recipeId: 'gallery_socket_assemble'; readonly frameId: number; readonly gemId: number }
  | {
      readonly recipeId: 'gallery_socket_extract';
      readonly frameId: number;
      readonly slotKind: SocketSlotKind;
    }
  | { readonly recipeId: 'gallery_optics_tune'; readonly gemId: number }
  | { readonly recipeId: 'bleach_mint_redaction' }
  | { readonly recipeId: 'bleach_declassify_redaction' }
  | { readonly recipeId: 'bleach_affix_scrub'; readonly itemId: number; readonly affixIndex: number }
  | { readonly recipeId: 'bleach_frame_ascend'; readonly itemId: number }
  | {
      readonly recipeId: 'collapse_paradox_imbue';
      readonly itemId: number;
      readonly friction: number;
    }
  | {
      readonly recipeId: 'collapse_paradox_forge';
      readonly level: number;
      readonly friction: number;
      readonly kind?: ItemSlot;
      readonly weaponClass?: WeaponClass;
    }
  | {
      readonly recipeId: 'collapse_paradox_reforge';
      readonly itemId: number;
      readonly friction: number;
    };

export type OutpostCraftFailureReason =
  | 'outpost_locked'
  | 'wrong_outpost'
  | 'standing_too_low'
  | 'friction_required'
  | 'item_not_found'
  | 'item_locked'
  | 'invalid_item_kind'
  | 'invalid_item_tier'
  | 'invalid_affix_index'
  | 'no_alternative'
  | 'inventory_full'
  | 'insufficient_currencies'
  | 'socket_failed';

export interface OutpostCraftResult {
  readonly ok: boolean;
  readonly reason?: OutpostCraftFailureReason;
  readonly hubId: OutpostServiceHubId;
  readonly recipeId: OutpostRecipeId;
  readonly costSpent: CurrencyCost;
  readonly item: Item | null;
  readonly currenciesGained: CurrencyCost;
  readonly newStandingTier: StandingTier;
}

function failCraft(
  hubId: OutpostServiceHubId,
  recipeId: OutpostRecipeId,
  reason: OutpostCraftFailureReason,
  standingTier: StandingTier,
): OutpostCraftResult {
  return {
    ok: false,
    reason,
    hubId,
    recipeId,
    costSpent: { scrip: 0, tape: 0, redactions: 0 },
    item: null,
    currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
    newStandingTier: standingTier,
  };
}

function craftRngFor(
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
  recipeId: OutpostRecipeId,
  salt: number,
): Rng {
  const count = state.hubs[hubId].craftsCompleted;
  return createRng(deriveSeed(state.seed, `outpost_craft:${hubId}:${recipeId}:n${count}:s${salt}`));
}

function fillAffixesToTier(rng: Rng, item: Item, targetTier: Tier): void {
  if (!(ITEM_SLOTS as readonly string[]).includes(item.kind)) return;
  const slot = item.kind as ItemSlot;
  const targetCount = AFFIX_COUNT[targetTier][0];
  const taken = new Set(item.affixes.map((a) => a.id));
  const pool = affixPool(slot, item.weaponClass, targetTier).filter((d) => !taken.has(d.id));
  while (item.affixes.length < targetCount && pool.length > 0) {
    const picked = rng.pick(pool);
    pool.splice(pool.indexOf(picked), 1);
    const scale = levelScale(item.level, picked.perLevel);
    const val = Math.max(1, Math.round(rng.range(picked.min, picked.max) * scale));
    item.affixes.push({ id: picked.id, stat: picked.stat, value: val, paradox: false });
  }
}

function rebuildGearStatsForTier(item: Item, targetTier: Tier): void {
  const baseDef = BASE_BY_ID.get(item.base);
  if (!baseDef) return;
  item.stats = scaledBaseStats(baseDef, item.level, targetTier);
}

/**
 * Executes a deterministic crafting bench recipe at Outposts II–V, validating hub unlocks,
 * standing tier, friction gates, locked items, bag capacity, and currency balances.
 */
export function executeOutpostRecipe(
  state: OutpostServicesState,
  inv: InventoryState,
  hubId: OutpostServiceHubId,
  req: OutpostCraftRequest,
  sectorLevel = 1,
): OutpostCraftResult {
  const spec = OUTPOST_RECIPE_CATALOG[req.recipeId];
  const progress = state.hubs[hubId];
  if (!isOutpostUnlocked(state, hubId)) {
    return failCraft(hubId, req.recipeId, 'outpost_locked', progress.standingTier);
  }
  if (spec.hubId !== hubId) {
    return failCraft(hubId, req.recipeId, 'wrong_outpost', progress.standingTier);
  }
  if (progress.standingTier < spec.minStandingTier) {
    return failCraft(hubId, req.recipeId, 'standing_too_low', progress.standingTier);
  }

  const reqFriction = 'friction' in req ? Math.max(0, Math.min(100, req.friction)) : 0;
  if (spec.minFriction > 0 && reqFriction < spec.minFriction) {
    return failCraft(hubId, req.recipeId, 'friction_required', progress.standingTier);
  }

  const cost = spec.baseCost;

  switch (req.recipeId) {
    case 'foundry_smelt_gear': {
      const item = inv.items.find((it) => it.id === req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      removeItem(inv, item.id);
      const econ = outpostItemEconomy(item);
      const tapeGain = item.kind === 'prop' ? 2 : econ.scrapTape + 2;
      const scripGain = item.kind === 'prop' ? 0 : Math.max(5, rounded(econ.sellScrip * 0.35));
      inv.currencies.tape += tapeGain;
      inv.currencies.scrip += scripGain;
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item,
        currenciesGained: { scrip: scripGain, tape: tapeGain, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'foundry_scrip_to_tape': {
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      inv.currencies.tape += 6;
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: null,
        currenciesGained: { scrip: 0, tape: 6, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'foundry_smelt_reforge': {
      const item = findOwned(inv, req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (!isCalibratableItem(item)) {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, item.id);
      spendServiceCost(inv.currencies, cost);
      if (item.tier < 3) {
        const nextTier = (item.tier + 1) as Tier;
        item.tier = nextTier;
        rebuildGearStatsForTier(item, nextTier);
        fillAffixesToTier(rng, item, nextTier);
      } else if (item.affixes.length > 0) {
        rerollAffix(rng, item, 0);
      }
      const foundryCap = CALIBRATION_TIER_SPECS[1].maxPip;
      if (item.calibration < foundryCap) {
        item.calibration += 1;
      }
      recomputeValue(item);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'gallery_synthesize_lens':
    case 'gallery_synthesize_cue': {
      if (inv.items.length >= INVENTORY_CAPACITY) {
        return failCraft(hubId, req.recipeId, 'inventory_full', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const gemKind = req.recipeId === 'gallery_synthesize_lens' ? 'lens' : 'cue';
      const rng = craftRngFor(state, hubId, req.recipeId, inv.nextId);
      const gemTier: Tier = progress.standingTier >= 3 ? 4 : 3;
      const gemLevel = clampLevel(req.level ?? sectorLevel);
      spendServiceCost(inv.currencies, cost);
      const gem = makeGem(rng, inv, gemKind, gemLevel, gemTier, req.gemBaseId);
      addItem(inv, gem);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: gem,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'gallery_socket_assemble': {
      const res = insertSocketGem(inv, req.frameId, req.gemId);
      if (!res.ok) {
        const mapped: OutpostCraftFailureReason =
          res.reason === 'frame_not_found' || res.reason === 'gem_not_found'
            ? 'item_not_found'
            : res.reason === 'frame_locked' ||
                res.reason === 'gem_locked' ||
                res.reason === 'existing_gem_locked'
              ? 'item_locked'
              : res.reason === 'insufficient_currencies'
                ? 'insufficient_currencies'
                : 'socket_failed';
        return failCraft(hubId, req.recipeId, mapped, progress.standingTier);
      }
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: res.cost,
        item: res.frame,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'gallery_socket_extract': {
      const res = extractSocketGem(inv, req.frameId, req.slotKind);
      if (!res.ok) {
        const mapped: OutpostCraftFailureReason =
          res.reason === 'frame_not_found'
            ? 'item_not_found'
            : res.reason === 'frame_locked' || res.reason === 'gem_locked'
              ? 'item_locked'
              : res.reason === 'inventory_full'
                ? 'inventory_full'
                : res.reason === 'insufficient_currencies'
                  ? 'insufficient_currencies'
                  : 'socket_failed';
        return failCraft(hubId, req.recipeId, mapped, progress.standingTier);
      }
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: res.cost,
        item: res.extractedGem,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'gallery_optics_tune': {
      const gem = findOwned(inv, req.gemId);
      if (!gem) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(gem)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (gem.kind !== 'lens' && gem.kind !== 'cue') {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (gem.tier >= 5) {
        return failCraft(hubId, req.recipeId, 'invalid_item_tier', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      gem.tier = (gem.tier + 1) as Tier;
      const def = GEMS.find((g) => g.id === gem.base);
      if (def) {
        const current = gem.stats[def.stat.key] ?? def.stat.base;
        gem.stats[def.stat.key] = Math.max(current + 1, rounded(current * 1.2));
      }
      recomputeValue(gem);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: gem,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'bleach_mint_redaction': {
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      inv.currencies.redactions += 2;
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: null,
        currenciesGained: { scrip: 0, tape: 0, redactions: 2 },
        newStandingTier: st.newTier,
      };
    }

    case 'bleach_declassify_redaction': {
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      inv.currencies.scrip += 75;
      inv.currencies.tape += 4;
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: null,
        currenciesGained: { scrip: 75, tape: 4, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'bleach_affix_scrub': {
      const item = findOwned(inv, req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (!isCalibratableItem(item)) {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (!item.affixes[req.affixIndex]) {
        return failCraft(hubId, req.recipeId, 'invalid_affix_index', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, item.id * 31 + req.affixIndex);
      if (!rerollAffix(rng, item, req.affixIndex)) {
        return failCraft(hubId, req.recipeId, 'no_alternative', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'bleach_frame_ascend': {
      const item = findOwned(inv, req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (!isCalibratableItem(item)) {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (item.tier < 3 || item.tier >= 5) {
        return failCraft(hubId, req.recipeId, 'invalid_item_tier', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, item.id);
      spendServiceCost(inv.currencies, cost);
      item.tier = 5;
      rebuildGearStatsForTier(item, 5);
      fillAffixesToTier(rng, item, 5);
      if (item.sockets === null) {
        item.sockets = { lens: null, cue: null };
      }
      recomputeValue(item);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'collapse_paradox_imbue': {
      const item = findOwned(inv, req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (!isCalibratableItem(item)) {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (item.tier !== 5) {
        return failCraft(hubId, req.recipeId, 'invalid_item_tier', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, item.id);
      const slot = item.kind as ItemSlot;
      const paradoxAffixes = generateParadoxAffixes(rng, {
        kind: slot,
        weaponClass: item.weaponClass,
        level: item.level,
        friction: reqFriction,
        count: 1,
      });
      if (paradoxAffixes.length === 0) {
        return failCraft(hubId, req.recipeId, 'friction_required', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      item.tier = 6;
      rebuildGearStatsForTier(item, 6);
      const existingNonParadox: Affix[] = item.affixes.filter((a) => !a.paradox);
      item.affixes = [...paradoxAffixes, ...existingNonParadox];
      if (item.sockets === null) {
        item.sockets = { lens: null, cue: null };
      }
      recomputeValue(item);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'collapse_paradox_forge': {
      if (inv.items.length >= INVENTORY_CAPACITY) {
        return failCraft(hubId, req.recipeId, 'inventory_full', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, inv.nextId);
      const res = generateTier6ParadoxItem(rng, inv, {
        level: clampLevel(req.level),
        friction: reqFriction,
        kind: req.kind,
        weaponClass: req.weaponClass,
      });
      if (!res.ok) {
        return failCraft(hubId, req.recipeId, 'friction_required', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      addItem(inv, res.item);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: res.item,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'collapse_paradox_reforge': {
      const item = findOwned(inv, req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (!isCalibratableItem(item)) {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (item.tier !== 6) {
        return failCraft(hubId, req.recipeId, 'invalid_item_tier', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, item.id);
      const slot = item.kind as ItemSlot;
      const paradoxAffixes = generateParadoxAffixes(rng, {
        kind: slot,
        weaponClass: item.weaponClass,
        level: item.level,
        friction: reqFriction,
      });
      if (paradoxAffixes.length === 0) {
        return failCraft(hubId, req.recipeId, 'friction_required', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      const nonParadox = item.affixes.filter((a) => !a.paradox);
      item.affixes = [...paradoxAffixes, ...nonParadox];
      recomputeValue(item);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }
  }
}

/* ---------- Telemetry Terminal Diagnostics ---------- */

export type TelemetrySectorStatus = 'locked' | 'nominal' | 'elevated' | 'critical';
export type TelemetrySeverity = 'low' | 'moderate' | 'high' | 'critical';

export interface OutpostHazardIndicator {
  readonly id: string;
  readonly label: string;
  readonly severity: TelemetrySeverity;
  readonly active: boolean;
}

export interface OutpostIntelLog {
  readonly id: string;
  readonly channel: string;
  readonly severity: 'info' | 'warn' | 'alert';
  readonly message: string;
}

export interface OutpostTelemetryEntry {
  readonly hubId: OutpostServiceHubId;
  readonly sector: 2 | 3 | 4 | 5;
  readonly outpostNumber: 'II' | 'III' | 'IV' | 'V';
  readonly label: string;
  readonly serviceId: OutpostServiceId;
  readonly serviceName: string;
  readonly terminalTitle: string;
  readonly sectorName: string;
  readonly unlocked: boolean;
  readonly status: TelemetrySectorStatus;
  readonly standingTier: StandingTier;
  readonly calibrationTier: CalibrationTier | 0;
  readonly maxCalibrationPip: number;
  readonly restockCycle: number;
  readonly hazards: readonly OutpostHazardIndicator[];
  readonly intelLogs: readonly OutpostIntelLog[];
}

export interface OutpostTelemetrySnapshot {
  readonly entries: Readonly<Record<OutpostServiceHubId, OutpostTelemetryEntry>>;
  readonly unlockedCount: number;
  readonly activeHazardCount: number;
  readonly highestCalibrationTier: CalibrationTier | 0;
  readonly recommendedHubId: OutpostServiceHubId;
}

export interface TelemetryQueryContext {
  readonly level: number;
  readonly compliance: number;
  readonly friction: number;
  readonly deaths: number;
  readonly sectorsCleared: number;
}

function buildHazardsForHub(
  hubId: OutpostServiceHubId,
  unlocked: boolean,
  ctx: TelemetryQueryContext,
): OutpostHazardIndicator[] {
  const friction = Math.max(0, Math.min(100, ctx.friction));
  switch (hubId) {
    case 'hub_foundry':
      return [
        {
          id: 'thermal_slag_surge',
          label: 'Thermal Slag Surge',
          severity: friction >= 50 ? 'high' : 'moderate',
          active: unlocked,
        },
        {
          id: 'sodium_arc_vent',
          label: 'Sodium Arc Venting',
          severity: ctx.deaths > 0 ? 'moderate' : 'low',
          active: unlocked && ctx.deaths > 0,
        },
      ];
    case 'hub_gallery':
      return [
        {
          id: 'chromatic_refraction',
          label: 'Chromatic Refraction Shear',
          severity: friction >= 40 ? 'high' : 'moderate',
          active: unlocked,
        },
        {
          id: 'optic_beam_sweep',
          label: 'UV Optic Sweep',
          severity: ctx.compliance >= 60 ? 'high' : 'low',
          active: unlocked && ctx.compliance >= 30,
        },
      ];
    case 'hub_bleach':
      return [
        {
          id: 'bleach_exposure',
          label: 'White-Mode Bleach Exposure',
          severity: friction >= 60 ? 'critical' : 'high',
          active: unlocked,
        },
        {
          id: 'compliance_audit',
          label: 'Compliance Audit Sweep',
          severity: ctx.compliance >= 75 ? 'high' : 'moderate',
          active: unlocked && ctx.compliance > 0,
        },
      ];
    case 'hub_collapse':
      return [
        {
          id: 'paradox_fracture',
          label: 'Signal Collapse Fracture',
          severity: friction >= 50 ? 'critical' : 'high',
          active: unlocked,
        },
        {
          id: 'entropy_overcrit_rift',
          label: 'Friction Rift Feedback',
          severity: friction >= 25 ? 'critical' : 'moderate',
          active: unlocked && friction > 0,
        },
      ];
  }
}

function resolveTelemetryStatus(
  hubId: OutpostServiceHubId,
  unlocked: boolean,
  ctx: TelemetryQueryContext,
): TelemetrySectorStatus {
  if (!unlocked) return 'locked';
  if (hubId === 'hub_collapse' || ctx.friction >= 65) return 'critical';
  if (ctx.friction >= 30 || ctx.deaths >= 2) return 'elevated';
  return 'nominal';
}

function buildIntelLogsForHub(
  spec: OutpostServiceDescriptor,
  progress: OutpostHubProgress,
  unlocked: boolean,
  status: TelemetrySectorStatus,
  ctx: TelemetryQueryContext,
): OutpostIntelLog[] {
  if (!unlocked) {
    return [
      {
        id: `${spec.hubId}:locked`,
        channel: 'GATEWAY',
        severity: 'info',
        message: `${spec.label} sealed until Sector ${spec.outpostNumber} clearance.`,
      },
    ];
  }

  const logs: OutpostIntelLog[] = [
    {
      id: `${spec.hubId}:service`,
      channel: 'SERVICE',
      severity: 'info',
      message: `${spec.serviceName} online (Standing Tier ${progress.standingTier}, Calibration Cap +${spec.maxCalibrationPip}, Cycle #${progress.restockCycle}).`,
    },
    {
      id: `${spec.hubId}:sector`,
      channel: 'SECTOR',
      severity: status === 'critical' ? 'alert' : status === 'elevated' ? 'warn' : 'info',
      message: `${spec.sectorName}: status ${status.toUpperCase()} at Level ${clampLevel(ctx.level)}, Friction ${Math.round(ctx.friction)}, Sectors Cleared ${ctx.sectorsCleared}.`,
    },
  ];

  if (spec.hubId === 'hub_collapse' && ctx.friction <= 0) {
    logs.push({
      id: `${spec.hubId}:paradox_gate`,
      channel: 'PARADOX',
      severity: 'warn',
      message: 'Paradox Foundry dormant: Friction > 0 required for Tier 6 overclock.',
    });
  }
  return logs;
}

/**
 * Builds deterministic live telemetry terminal diagnostics across Outposts II–V
 * from simulation state and run telemetry context.
 */
export function buildOutpostTelemetrySnapshot(
  state: OutpostServicesState,
  ctx: TelemetryQueryContext,
): OutpostTelemetrySnapshot {
  const entries = {} as Record<OutpostServiceHubId, OutpostTelemetryEntry>;
  let unlockedCount = 0;
  let activeHazardCount = 0;
  let highestCalibrationTier: CalibrationTier | 0 = 0;
  let recommendedHubId: OutpostServiceHubId = 'hub_foundry';

  for (const hubId of OUTPOST_SERVICE_HUB_IDS) {
    const spec = OUTPOST_SERVICE_CATALOG[hubId];
    const progress = state.hubs[hubId];
    const unlocked = isOutpostUnlocked(state, hubId);
    const calibrationTier = getUnlockedCalibrationTier(state, hubId);
    const status = resolveTelemetryStatus(hubId, unlocked, ctx);
    const hazards = buildHazardsForHub(hubId, unlocked, ctx);
    const intelLogs = buildIntelLogsForHub(spec, progress, unlocked, status, ctx);

    if (unlocked) {
      unlockedCount += 1;
      recommendedHubId = hubId;
      if (calibrationTier > highestCalibrationTier) {
        highestCalibrationTier = calibrationTier;
      }
      for (const h of hazards) {
        if (h.active) activeHazardCount += 1;
      }
    }

    entries[hubId] = {
      hubId,
      sector: spec.sector,
      outpostNumber: spec.outpostNumber,
      label: spec.label,
      serviceId: spec.serviceId,
      serviceName: spec.serviceName,
      terminalTitle: spec.terminalTitle,
      sectorName: spec.sectorName,
      unlocked,
      status,
      standingTier: progress.standingTier,
      calibrationTier,
      maxCalibrationPip: unlocked ? spec.maxCalibrationPip : 0,
      restockCycle: progress.restockCycle,
      hazards,
      intelLogs,
    };
  }

  return {
    entries,
    unlockedCount,
    activeHazardCount,
    highestCalibrationTier,
    recommendedHubId,
  };
}
