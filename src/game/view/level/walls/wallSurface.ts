import type { SurfaceId } from '../../../../engine/assets/manifest';
import type { TilesetSpec } from '../tilesets';
/** Selects the matched CC0 PBR wall surface scan for each regional tileset. */
export function wallSurfaceFor(tileset: TilesetSpec): SurfaceId {
  if (tileset.whiteMode) return 'ph_concrete_tiles';
  if (tileset.id === 'projection_sanctuary') return 'ph_extra_ribbed_concrete_wall';
  if (tileset.id === 'corroded_noir') return 'ph_b7_chipped_concrete';
  if (tileset.id === 'subdeck_media') return 'ph_b5_concrete_wall_007';
  if (tileset.id === 'cyanotype_vault') return 'acg_b6_Concrete033';
  if (
    tileset.wallMode === 'ferrofluid_iron' ||
    tileset.wallMode === 'amber_spore' ||
    tileset.wallMode === 'scanline_monolith'
  )
    return 'ph_metal_plate';
  if (tileset.wallMode === 'cad_wireframe' || tileset.wallMode === 'astrolabe_dark') return 'ph_antiskid';
  return 'ph_concrete_damaged';
}
