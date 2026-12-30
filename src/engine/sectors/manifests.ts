import { SECTOR_CATALOG } from '../../shared/sectorCatalog';
import type { SectorId, SectorManifest } from './types';

/**
 * Lightweight static metadata for all 5 Sectors (Sectors I-V).
 * Contains zero heavy simulation, Three.js, or DOM imports so it can live in the boot chunk.
 */
export const SECTOR_MANIFESTS: readonly SectorManifest[] = Object.freeze([
  Object.freeze({
    ...SECTOR_CATALOG[1],
    name: 'SECTOR I — SURFACE & SUB-DECK',
    estimatedDownloadMB: 14,
    estimatedVramMB: 72,
    surfacePrefixes: Object.freeze([
      'ph_extra_clean_asphalt',
      'ph_painted_concrete',
      'ph_hangar_concrete',
      'ph_cracked_concrete',
    ]),
    propPrefixes: Object.freeze([
      'broken_barrier',
      'burst_main',
      'coil_carrier',
      'coil_transformer',
      'coolant_vessel',
      'cowl_lamp',
      'dead_monitor',
      'fallen_duct',
      'fuel_cell',
      'grit_',
      'mast_lamp',
      'open_locker',
      'pipe_manifold',
      'pressure_flask',
      'shed_heap',
      'signal_post',
      'strapped_pods',
      'sump_drum',
      'switch_housing',
      'transit_case',
      'tube_lamp',
      'work_lamp',
    ]),
  }),
  Object.freeze({
    ...SECTOR_CATALOG[2],
    name: 'SECTOR II — FOUNDRY & FERROFLUID',
    estimatedDownloadMB: 16,
    estimatedVramMB: 84,
    surfacePrefixes: Object.freeze([
      'ph_extra_metal_grate_rusty',
      'ph_cracked_concrete',
      'ph_rusty_metal',
      'forge_amber_resin',
    ]),
    propPrefixes: Object.freeze([
      'burst_main',
      'cable_nest',
      'coil_transformer',
      'coolant_vessel',
      'cowl_lamp',
      'fallen_duct',
      'fuel_cell',
      'gas_sled',
      'grit_',
      'gutted_rack',
      'heat_exchanger',
      'mast_lamp',
      'open_tray',
      'pipe_manifold',
      'relay_column',
      'signal_post',
      'strapped_pods',
      'sump_drum',
      'switch_housing',
      'transit_case',
      'tube_lamp',
      'waste_hopper',
      'work_lamp',
    ]),
  }),
  Object.freeze({
    ...SECTOR_CATALOG[3],
    name: 'SECTOR III — GALLERY & OPTIC',
    estimatedDownloadMB: 18,
    estimatedVramMB: 92,
    surfacePrefixes: Object.freeze([
      'ph_extra_ribbed_concrete_wall',
      'asphalt',
      'ph_slate',
      'forge_prism_crystal',
    ]),
    propPrefixes: Object.freeze([
      'broken_barrier',
      'cable_nest',
      'cell_stack',
      'coil_transformer',
      'coolant_vessel',
      'cowl_lamp',
      'dead_monitor',
      'fallen_duct',
      'floor_drain',
      'gas_sled',
      'grit_',
      'gutted_rack',
      'heat_exchanger',
      'mast_lamp',
      'open_locker',
      'pressure_flask',
      'relay_column',
      'strapped_pods',
      'switch_housing',
      'transit_case',
      'waste_hopper',
    ]),
  }),
  Object.freeze({
    ...SECTOR_CATALOG[4],
    name: 'SECTOR IV — BLUEPRINT & BLEACHED SPACE',
    estimatedDownloadMB: 17,
    estimatedVramMB: 88,
    surfacePrefixes: Object.freeze(['forge_drafting_vellum', 'ph_rough_concrete', 'ph_cracked_concrete']),
    propPrefixes: Object.freeze([
      'broken_barrier',
      'burst_main',
      'cable_nest',
      'cell_stack',
      'coil_transformer',
      'coolant_vessel',
      'cowl_lamp',
      'fallen_duct',
      'fuel_cell',
      'gutted_rack',
      'heat_exchanger',
      'open_locker',
      'open_tray',
      'pipe_manifold',
      'pressure_flask',
      'relay_column',
      'signal_post',
      'strapped_pods',
      'sump_drum',
      'switch_housing',
      'transit_case',
      'tube_lamp',
      'waste_hopper',
      'work_lamp',
    ]),
  }),
  Object.freeze({
    ...SECTOR_CATALOG[5],
    name: 'SECTOR V — SIGNAL COLLAPSE',
    estimatedDownloadMB: 22,
    estimatedVramMB: 112,
    surfacePrefixes: Object.freeze(['ph_slate', 'ph_concrete_damaged', 'ph_metal_plate', 'ph_antiskid']),
    propPrefixes: Object.freeze([
      'broken_barrier',
      'burst_main',
      'cable_nest',
      'cell_stack',
      'coil_carrier',
      'coil_transformer',
      'coolant_vessel',
      'dead_monitor',
      'fallen_duct',
      'floor_drain',
      'fuel_cell',
      'grit_',
      'heat_exchanger',
      'mast_lamp',
      'open_tray',
      'pipe_manifold',
      'pressure_flask',
      'pump_block',
      'relay_column',
      'shed_heap',
      'signal_post',
      'sump_drum',
      'switch_housing',
      'transit_case',
      'waste_hopper',
      'work_lamp',
    ]),
  }),
]);

const MANIFEST_BY_ID = new Map<SectorId, SectorManifest>(
  SECTOR_MANIFESTS.map((manifest) => [manifest.id, manifest]),
);

const MANIFEST_BY_TILESET = new Map<string, SectorManifest>();
for (const manifest of SECTOR_MANIFESTS) {
  MANIFEST_BY_TILESET.set(manifest.hubTileset, manifest);
  for (const zoneTileset of manifest.zoneTilesets) {
    MANIFEST_BY_TILESET.set(zoneTileset, manifest);
  }
  if (manifest.finaleTileset) {
    MANIFEST_BY_TILESET.set(manifest.finaleTileset, manifest);
  }
}

/** Returns the static manifest for a given Sector ID. */
export function getSectorManifest(id: SectorId): SectorManifest {
  const manifest = MANIFEST_BY_ID.get(id);
  if (!manifest) {
    throw new RangeError(`Unknown sector id: ${String(id)}`);
  }
  return manifest;
}

/** Maps a hub, zone, or finale tileset ID to its owning Sector manifest, or null if unknown. */
export function findSectorForTileset(tilesetId: string): SectorManifest | null {
  return MANIFEST_BY_TILESET.get(tilesetId) ?? null;
}
