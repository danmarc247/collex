/** The service of each outpost. */

import type { Tier } from '../../items';
import { HUB_BLEACH, HUB_COLLAPSE, HUB_FOUNDRY, HUB_GALLERY } from '../../level';
import { CALIBRATION_TIER_SPECS } from './calibration.data';
import type {
  CalibrationTier,
  CatalogHubId,
  OutpostRecipeId,
  OutpostServiceHubId,
  OutpostServiceId,
} from './ids';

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
  readonly usesCatalogShop: boolean;
  readonly requiresFrictionForParadox: boolean;
  readonly hazardTag: string;
  readonly recipeIds: readonly OutpostRecipeId[];
}

export type OutpostServiceCatalog = {
  readonly [K in OutpostServiceHubId]: OutpostServiceDescriptor & {
    readonly hubId: K;
    readonly usesCatalogShop: K extends CatalogHubId ? true : false;
  };
};

export const OUTPOST_SERVICE_CATALOG: OutpostServiceCatalog = Object.freeze({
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
    usesCatalogShop: false,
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
    usesCatalogShop: true,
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
    usesCatalogShop: true,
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
    usesCatalogShop: true,
    requiresFrictionForParadox: true,
    hazardTag: 'paradox_fracture',
    recipeIds: Object.freeze([
      'collapse_paradox_imbue',
      'collapse_paradox_forge',
      'collapse_paradox_reforge',
    ] as const),
  }),
});

/** True when the outpost sells through the standing-gated catalogue shop (Outposts III–V). */
export function isCatalogHub(hubId: OutpostServiceHubId): hubId is CatalogHubId {
  return OUTPOST_SERVICE_CATALOG[hubId].usesCatalogShop;
}

export const OUTPOST_SERVICES_BY_ID: Readonly<Record<OutpostServiceId, OutpostServiceDescriptor>> =
  Object.freeze({
    foundry_smelt_reforge: OUTPOST_SERVICE_CATALOG.hub_foundry,
    gallery_optics_bench: OUTPOST_SERVICE_CATALOG.hub_gallery,
    bleach_redaction_vault: OUTPOST_SERVICE_CATALOG.hub_bleach,
    collapse_paradox_forge: OUTPOST_SERVICE_CATALOG.hub_collapse,
  });
