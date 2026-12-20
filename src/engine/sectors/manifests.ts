import type { InstallmentId, InstallmentManifest } from './types';

/**
 * Lightweight static metadata for all 5 Installments (Sectors I-V).
 * Contains zero heavy simulation, Three.js, or DOM imports so it can live in the boot chunk.
 */
export const INSTALLMENT_MANIFESTS: readonly InstallmentManifest[] = Object.freeze([
  Object.freeze({
    id: 1,
    code: 'I',
    name: 'INSTALLMENT I — SURFACE & SUB-DECK',
    hubTileset: 'projection_sanctuary',
    zoneTilesets: Object.freeze(['corroded_noir', 'subdeck_media', 'cyanotype_vault']),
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
    id: 2,
    code: 'II',
    name: 'INSTALLMENT II — FOUNDRY & FERROFLUID',
    hubTileset: 'hub_foundry',
    zoneTilesets: Object.freeze(['sodium_lightbox', 'ferrofluid_forge', 'amber_dew']),
    estimatedDownloadMB: 16,
    estimatedVramMB: 84,
    surfacePrefixes: Object.freeze([
      'ph_extra_metal_grate_rusty',
      'ph_cracked_concrete',
      'ph_rusty_metal',
      'ph_terrazzo',
    ]),
    propPrefixes: Object.freeze(['ph_b3_', 'ph_b4_', 'ph_b5_', 'ph_b6_', 'ph_b7_', 'grit_b2_']),
  }),
  Object.freeze({
    id: 3,
    code: 'III',
    name: 'INSTALLMENT III — GALLERY & OPTIC',
    hubTileset: 'hub_gallery',
    zoneTilesets: Object.freeze(['bloom_gallery', 'triptych_monolith', 'polarized_prism']),
    estimatedDownloadMB: 18,
    estimatedVramMB: 92,
    surfacePrefixes: Object.freeze([
      'ph_extra_ribbed_concrete_wall',
      'asphalt',
      'ph_slate',
      'ph_extra_dark_rock',
    ]),
    propPrefixes: Object.freeze(['ph_b3_', 'ph_b4_', 'ph_b5_', 'ph_b6_', 'ph_b7_', 'grit_b2_']),
  }),
  Object.freeze({
    id: 4,
    code: 'IV',
    name: 'INSTALLMENT IV — BLUEPRINT & BLEACHED SPACE',
    hubTileset: 'hub_bleach',
    zoneTilesets: Object.freeze(['white_void', 'schematic_vellum', 'frost_monolith']),
    estimatedDownloadMB: 17,
    estimatedVramMB: 88,
    surfacePrefixes: Object.freeze(['ph_white_plaster', 'ph_rough_concrete', 'ph_cracked_concrete']),
    propPrefixes: Object.freeze(['ph_b3_', 'ph_b4_', 'ph_b5_', 'ph_b6_', 'ph_b7_']),
  }),
  Object.freeze({
    id: 5,
    code: 'V',
    name: 'INSTALLMENT V — SIGNAL COLLAPSE',
    hubTileset: 'hub_collapse',
    zoneTilesets: Object.freeze(['splintered_web', 'astrolabe_abyss', 'synaptic_cortex']),
    finaleTileset: 'wet_room_finale',
    estimatedDownloadMB: 22,
    estimatedVramMB: 112,
    surfacePrefixes: Object.freeze(['ph_slate', 'ph_concrete_damaged', 'ph_metal_plate', 'ph_antiskid']),
    propPrefixes: Object.freeze(['ph_b3_', 'ph_b4_', 'ph_b5_', 'ph_b6_', 'ph_b7_', 'grit_b2_']),
  }),
]);

const MANIFEST_BY_ID = new Map<InstallmentId, InstallmentManifest>(
  INSTALLMENT_MANIFESTS.map((manifest) => [manifest.id, manifest]),
);

const MANIFEST_BY_TILESET = new Map<string, InstallmentManifest>();
for (const manifest of INSTALLMENT_MANIFESTS) {
  MANIFEST_BY_TILESET.set(manifest.hubTileset, manifest);
  for (const zoneTileset of manifest.zoneTilesets) {
    MANIFEST_BY_TILESET.set(zoneTileset, manifest);
  }
  if (manifest.finaleTileset) {
    MANIFEST_BY_TILESET.set(manifest.finaleTileset, manifest);
  }
}

/** Returns the static manifest for a given Installment ID. */
export function getInstallmentManifest(id: InstallmentId): InstallmentManifest {
  const manifest = MANIFEST_BY_ID.get(id);
  if (!manifest) {
    throw new RangeError(`Unknown installment id: ${String(id)}`);
  }
  return manifest;
}

/** Maps a hub, zone, or finale tileset ID to its owning Installment manifest, or null if unknown. */
export function findInstallmentForTileset(tilesetId: string): InstallmentManifest | null {
  return MANIFEST_BY_TILESET.get(tilesetId) ?? null;
}
