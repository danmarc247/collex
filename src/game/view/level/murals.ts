/**
 * Mural and Landmark Registry for Collex.
 * Maps every single TilesetId to its corresponding 3D landmark GLB in `public/assets/landmarks/`
 * and (where applicable) mural WebP in `public/assets/murals/`.
 */
import type { TilesetId } from './tilesets';

export interface TilesetLandmarkEntry {
  readonly landmarkGlb: string;
  readonly muralWebp?: string;
}

export const TILESET_LANDMARKS: Record<TilesetId, TilesetLandmarkEntry> = {
  projection_sanctuary: {
    landmarkGlb: '/assets/landmarks/biome_hub_projection_frame.glb',
    muralWebp: '/assets/murals/mural_projection_waterfall.webp',
  },
  hub_foundry: {
    landmarkGlb: '/assets/landmarks/patch_bay_console.glb',
    muralWebp: '/assets/murals/mural_ferrofluid_wave.webp',
  },
  hub_gallery: {
    landmarkGlb: '/assets/landmarks/triptych_monolith.glb',
    muralWebp: '/assets/murals/mural_bloom_triptych.webp',
  },
  hub_bleach: {
    landmarkGlb: '/assets/landmarks/bloom_panel_wall.glb',
    muralWebp: '/assets/murals/mural_scanline_monolith.webp',
  },
  hub_collapse: {
    landmarkGlb: '/assets/landmarks/finale_split_monolith.glb',
    muralWebp: '/assets/murals/mural_ferrofluid_wave.webp',
  },
  corroded_noir: {
    landmarkGlb: '/assets/landmarks/biome_corroded_pylon.glb',
    muralWebp: '/assets/murals/mural_scanline_monolith.webp',
  },
  subdeck_media: {
    landmarkGlb: '/assets/landmarks/subdeck_numbered_column.glb',
    muralWebp: '/assets/murals/mural_subdeck_media.webp',
  },
  cyanotype_vault: {
    landmarkGlb: '/assets/landmarks/biome_cyanotype_arch.glb',
    muralWebp: '/assets/murals/mural_cyanotype_cells.webp',
  },
  sodium_lightbox: {
    landmarkGlb: '/assets/landmarks/biome_sodium_pa_stack.glb',
    muralWebp: '/assets/murals/mural_turing_medallion.webp',
  },
  ferrofluid_forge: {
    landmarkGlb: '/assets/landmarks/biome_ferrofluid_vat.glb',
    muralWebp: '/assets/murals/mural_ferrofluid_wave.webp',
  },
  amber_dew: {
    landmarkGlb: '/assets/landmarks/biome_amber_resin_pillar.glb',
    muralWebp: '/assets/murals/mural_turing_medallion.webp',
  },
  bloom_gallery: {
    landmarkGlb: '/assets/landmarks/voronoi_coral_column.glb',
    muralWebp: '/assets/murals/mural_bloom_triptych.webp',
  },
  triptych_monolith: {
    landmarkGlb: '/assets/landmarks/triptych_monolith.glb',
    muralWebp: '/assets/murals/mural_bloom_triptych.webp',
  },
  polarized_prism: {
    landmarkGlb: '/assets/landmarks/biome_prism_spire.glb',
    muralWebp: '/assets/murals/mural_projection_waterfall.webp',
  },
  white_void: {
    landmarkGlb: '/assets/landmarks/biome_armillary_ring.glb',
    muralWebp: '/assets/murals/mural_scanline_monolith.webp',
  },
  schematic_vellum: {
    landmarkGlb: '/assets/landmarks/biome_vellum_totem.glb',
    muralWebp: '/assets/murals/mural_cyanotype_cells.webp',
  },
  frost_monolith: {
    landmarkGlb: '/assets/landmarks/biome_frost_gold_spire.glb',
    muralWebp: '/assets/murals/mural_bloom_triptych.webp',
  },
  splintered_web: {
    landmarkGlb: '/assets/landmarks/biome_tensile_web_pylon.glb',
    muralWebp: '/assets/murals/mural_ferrofluid_wave.webp',
  },
  astrolabe_abyss: {
    landmarkGlb: '/assets/landmarks/biome_astrolabe_arch.glb',
    muralWebp: '/assets/murals/mural_projection_waterfall.webp',
  },
  synaptic_cortex: {
    landmarkGlb: '/assets/landmarks/biome_synaptic_node_pylon.glb',
    muralWebp: '/assets/murals/mural_subdeck_media.webp',
  },
  wet_room_finale: {
    landmarkGlb: '/assets/landmarks/finale_split_monolith.glb',
    muralWebp: '/assets/murals/mural_projection_waterfall.webp',
  },
};
