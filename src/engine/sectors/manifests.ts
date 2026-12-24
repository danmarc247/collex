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
    propPrefixes: Object.freeze(['ph_b3_', 'ph_b5_', 'ph_b6_', 'ph_b7_', 'ph_b8_', 'grit_b2_', 'grit_noir_']),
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
    propPrefixes: Object.freeze(['ph_b3_', 'ph_b4_', 'ph_b5_', 'ph_b6_', 'ph_b7_', 'grit_b2_']),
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
    propPrefixes: Object.freeze(['ph_b3_', 'ph_b4_', 'ph_b5_', 'ph_b6_', 'ph_b7_', 'grit_b2_']),
  }),
  Object.freeze({
    ...SECTOR_CATALOG[4],
    name: 'SECTOR IV — BLUEPRINT & BLEACHED SPACE',
    estimatedDownloadMB: 17,
    estimatedVramMB: 88,
    surfacePrefixes: Object.freeze(['forge_drafting_vellum', 'ph_rough_concrete', 'ph_cracked_concrete']),
    propPrefixes: Object.freeze(['ph_b3_', 'ph_b4_', 'ph_b5_', 'ph_b6_', 'ph_b7_']),
  }),
  Object.freeze({
    ...SECTOR_CATALOG[5],
    name: 'SECTOR V — SIGNAL COLLAPSE',
    estimatedDownloadMB: 22,
    estimatedVramMB: 112,
    surfacePrefixes: Object.freeze(['ph_slate', 'ph_concrete_damaged', 'ph_metal_plate', 'ph_antiskid']),
    propPrefixes: Object.freeze(['ph_b3_', 'ph_b4_', 'ph_b5_', 'ph_b6_', 'ph_b7_', 'grit_b2_']),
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
