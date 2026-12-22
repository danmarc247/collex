/**
 * Landmark registry for Collex.
 * Maps every single TilesetId to its corresponding 3D landmark GLB in `public/assets/landmarks/`.
 */
import type { TilesetId } from './tilesets';

export interface TilesetLandmarkEntry {
  readonly landmarkGlb: string;
}

export const TILESET_LANDMARKS: Record<TilesetId, TilesetLandmarkEntry> = {
  projection_sanctuary: {
    landmarkGlb: '/assets/landmarks/biome_hub_projection_frame.glb',
  },
  hub_foundry: {
    landmarkGlb: '/assets/landmarks/outpost_foundry_ladle.glb',
  },
  hub_gallery: {
    landmarkGlb: '/assets/landmarks/outpost_gallery_iris.glb',
  },
  hub_bleach: {
    landmarkGlb: '/assets/landmarks/outpost_bleach_fold.glb',
  },
  hub_collapse: {
    landmarkGlb: '/assets/landmarks/outpost_collapse_mast.glb',
  },
  corroded_noir: {
    landmarkGlb: '/assets/landmarks/biome_corroded_pylon.glb',
  },
  subdeck_media: {
    landmarkGlb: '/assets/landmarks/subdeck_numbered_column.glb',
  },
  cyanotype_vault: {
    landmarkGlb: '/assets/landmarks/biome_cyanotype_arch.glb',
  },
  sodium_lightbox: {
    landmarkGlb: '/assets/landmarks/biome_sodium_pa_stack.glb',
  },
  ferrofluid_forge: {
    landmarkGlb: '/assets/landmarks/biome_ferrofluid_vat.glb',
  },
  amber_dew: {
    landmarkGlb: '/assets/landmarks/biome_amber_resin_pillar.glb',
  },
  bloom_gallery: {
    landmarkGlb: '/assets/landmarks/voronoi_coral_column.glb',
  },
  triptych_monolith: {
    landmarkGlb: '/assets/landmarks/triptych_monolith.glb',
  },
  polarized_prism: {
    landmarkGlb: '/assets/landmarks/biome_prism_spire.glb',
  },
  white_void: {
    landmarkGlb: '/assets/landmarks/biome_armillary_ring.glb',
  },
  schematic_vellum: {
    landmarkGlb: '/assets/landmarks/biome_vellum_totem.glb',
  },
  frost_monolith: {
    landmarkGlb: '/assets/landmarks/biome_frost_gold_spire.glb',
  },
  splintered_web: {
    landmarkGlb: '/assets/landmarks/biome_tensile_web_pylon.glb',
  },
  astrolabe_abyss: {
    landmarkGlb: '/assets/landmarks/biome_astrolabe_arch.glb',
  },
  synaptic_cortex: {
    landmarkGlb: '/assets/landmarks/biome_synaptic_node_pylon.glb',
  },
  wet_room_finale: {
    landmarkGlb: '/assets/landmarks/wet_room_chair.glb',
  },
};
