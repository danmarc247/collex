import type { SurfaceId } from '../../../../engine/assets/manifest';
import type { TilesetSpec } from '../tilesets';
/** Selects the matched PBR wall surface for each regional tileset. */
export function wallSurfaceFor(tileset: TilesetSpec): SurfaceId {
  if (tileset.wallMode === 'vellum_ink') return 'forge_drafting_vellum';
  if (tileset.whiteMode) return 'ph_concrete_tiles';
  if (tileset.id === 'projection_sanctuary') return 'ph_extra_ribbed_concrete_wall';
  if (tileset.id === 'corroded_noir') return 'ph_b7_chipped_concrete';
  if (tileset.id === 'subdeck_media') return 'ph_b5_concrete_wall_007';
  if (tileset.id === 'cyanotype_vault') return 'acg_b6_concrete033';
  if (tileset.id === 'amber_dew') return 'forge_amber_resin';
  if (tileset.wallMode === 'ferrofluid_iron' || tileset.wallMode === 'scanline_monolith')
    return 'ph_metal_plate';
  if (tileset.wallMode === 'prism_crystal') return 'forge_prism_crystal';
  if (tileset.wallMode === 'cad_wireframe' || tileset.wallMode === 'astrolabe_dark') return 'ph_antiskid';
  return 'ph_concrete_damaged';
}
