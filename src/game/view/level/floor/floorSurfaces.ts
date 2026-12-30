/**
 * Floor surface registry for all 16 regional tilesets + 5 Outpost hubs.
 *
 * Each set is three 1K WebP maps (colour, OpenGL normal, ORM) in `public/assets/textures`,
 * registered in `src/engine/assets/manifest.ts` and loaded through `loadSurface` via
 * `neededSets` in `level/index.ts`.
 *
 * `mean` is the precomputed linear mean colour of each colour map (16 x 16 downscale), so the
 * floor material can normalise every scan to a target chiaroscuro or high-key albedo without
 * reading pixels back from a canvas at runtime.
 */
import * as THREE from 'three/webgpu';
import type { SurfaceId } from '../../../../engine/assets/manifest';
import type { TilesetId, TilesetSpec } from '../tilesets';

export type FloorSetId = Extract<
  SurfaceId,
  | 'ph_painted_concrete'
  | 'ph_hangar_concrete'
  | 'ph_cracked_concrete'
  | 'ph_rusty_metal'
  | 'ph_slate'
  | 'forge_amber_resin'
  | 'ph_rough_concrete'
  | 'forge_drafting_vellum'
  | 'asphalt'
  | 'ph_concrete_damaged'
  | 'ph_metal_plate'
  | 'ph_antiskid'
  | 'ph_extra_metal_grate_rusty'
  | 'ph_extra_ribbed_concrete_wall'
  | 'ph_extra_clean_asphalt'
  | 'forge_prism_crystal'
>;

export interface FloorSetAsset {
  /** Metres covered by one repeat. */
  readonly tile: number;
  /** Linear mean colour of the colour map. */
  readonly mean: readonly [number, number, number];
}

export const FLOOR_SETS: Record<FloorSetId, FloorSetAsset> = {
  ph_painted_concrete: { tile: 3, mean: [0.084, 0.0709, 0.0512] },
  ph_hangar_concrete: { tile: 3, mean: [0.0341, 0.0294, 0.0261] },
  ph_cracked_concrete: { tile: 3.5, mean: [0.189, 0.1432, 0.0975] },
  ph_rusty_metal: { tile: 2.5, mean: [0.0993, 0.0625, 0.0437] },
  ph_slate: { tile: 3, mean: [0.0232, 0.0129, 0.013] },
  forge_amber_resin: { tile: 4, mean: [0.0648, 0.0288, 0.0048] },
  ph_rough_concrete: { tile: 2.5, mean: [0.4817, 0.464, 0.3352] },
  forge_drafting_vellum: { tile: 6, mean: [0.8532, 0.8424, 0.8112] },
  asphalt: { tile: 2, mean: [0.1888, 0.1888, 0.1888] },
  ph_concrete_damaged: { tile: 3, mean: [0.0781, 0.0581, 0.0364] },
  ph_metal_plate: { tile: 2.5, mean: [0.0226, 0.0495, 0.0737] },
  ph_antiskid: { tile: 1.5, mean: [0.2374, 0.1482, 0.0892] },
  ph_extra_metal_grate_rusty: { tile: 2.5, mean: [0.223, 0.0873, 0.0319] },
  ph_extra_ribbed_concrete_wall: { tile: 3, mean: [0.0931, 0.0784, 0.0531] },
  ph_extra_clean_asphalt: { tile: 3, mean: [0.0577, 0.0629, 0.0612] },
  forge_prism_crystal: { tile: 3.2, mean: [0.1161, 0.0186, 0.034] },
};

/** Cheap static TSL motif over a floor scan: none, a fine honeycomb grate lattice, or chalk cell borders. */
export type FloorMotif = 'none' | 'honeycomb' | 'chalk_cells';

/** Floor surface treatment of a regional tileset: which scan, target chiaroscuro albedo, and finish. */
export interface TilesetFloorLook {
  readonly set: FloorSetId;
  /** Target mean albedo (sRGB hex). */
  readonly tint: number;
  /** Variation kept from the scan (0 flat .. 1 full, above 1 exaggerated). */
  readonly contrast: number;
  /** Multiplier on the ORM roughness of dry ground. */
  readonly roughness: number;
  /** Lowest roughness of dry ground, for a floor that is meant to shine. Default: the shared limit. */
  readonly minRoughness?: number;
  /** Roughness inside puddles. */
  readonly wetRoughness: number;
  /** Puddle bias -1 (dry) .. 1 (all water), added to the surface kind's own. */
  readonly wet: number;
  readonly normalScale: number;
  readonly metalness: number;
  /** Hex seam colour (sRGB hex) and how strongly it shows (0..1). Dark on most floors. */
  readonly seamColor: number;
  readonly seam: number;
  readonly motif: FloorMotif;
  /** Accent colour of the motif (honeycomb rim, chalk border). */
  readonly motifColor: number;
  /** Flooded slabs are broken plates with water on the sunken ones, not one closed mirror (`brokenPlates.ts`). */
  readonly brokenFlood: boolean;
}

const look = (o: Partial<TilesetFloorLook> & Pick<TilesetFloorLook, 'set' | 'tint'>): TilesetFloorLook => ({
  contrast: 1,
  roughness: 1,
  wetRoughness: 0.08,
  wet: 0,
  normalScale: 1,
  metalness: 0,
  seamColor: 0x000000,
  seam: 0.7,
  motif: 'none',
  motifColor: 0xffffff,
  brokenFlood: false,
  ...o,
});

/**
 * Tileset -> floor surface (DESIGN.md & MOOD.md: grounded scanned PBR, chiaroscuro darks,
 * alabaster high-key Sector IV, never flat beige concrete or procedural shader slop).
 * 16 distinct scans across 21 tilesets (16 regional zones + 5 Outposts).
 */
export const TILESET_FLOOR: Record<TilesetId, TilesetFloorLook> = {
  // Outposts I-III: damp dark asphalt, oxidized foundry grate, and honed ribbed gallery concrete (ref-16).
  projection_sanctuary: look({
    set: 'ph_extra_clean_asphalt',
    tint: 0x16191e,
    contrast: 1.25,
    roughness: 1.15,
    wet: 0.2,
    normalScale: 1.25,
  }),
  hub_foundry: look({
    set: 'ph_extra_metal_grate_rusty',
    tint: 0x261d17,
    contrast: 1.25,
    roughness: 1.05,
    metalness: 0.45,
    wet: 0.06,
    normalScale: 1.3,
  }),
  hub_gallery: look({
    set: 'ph_extra_ribbed_concrete_wall',
    tint: 0x18161e,
    contrast: 1.25,
    roughness: 0.85,
    wet: 0.16,
    normalScale: 1.2,
  }),
  // Outpost IV & Schematic Vellum: white drafting vellum with hairline geometry and thin ink seams (ref-28).
  hub_bleach: look({
    set: 'forge_drafting_vellum',
    tint: 0xe9e9ec,
    seamColor: 0x141418,
    seam: 0.52,
  }),
  schematic_vellum: look({
    set: 'forge_drafting_vellum',
    tint: 0xf0efea,
    seamColor: 0x141416,
    seam: 0.58,
  }),
  // Outpost V, Triptych & Finale: dark honed slate with sharp wet rain puddles (ref-19).
  hub_collapse: look({
    set: 'ph_slate',
    tint: 0x111216,
    contrast: 1.25,
    roughness: 3.4,
    metalness: 0.08,
    wet: 0.14,
    normalScale: 1.25,
  }),
  triptych_monolith: look({
    set: 'ph_slate',
    tint: 0x121217,
    contrast: 1.28,
    roughness: 3.0,
    metalness: 0.08,
    wet: 0.18,
    normalScale: 1.2,
  }),
  wet_room_finale: look({
    set: 'ph_slate',
    tint: 0x101114,
    contrast: 1.25,
    roughness: 3.2,
    metalness: 0.08,
    wet: 0.35,
    normalScale: 1.25,
  }),
  // Corroded Noir: oil-stained painted concrete under weathered steel honeycomb grate (ref-05, ref-18).
  corroded_noir: look({
    set: 'ph_painted_concrete',
    tint: 0x26282c,
    contrast: 1.3,
    roughness: 1.15,
    wet: 0.12,
    normalScale: 1.35,
    motif: 'honeycomb',
    motifColor: 0x6c727a,
    brokenFlood: true,
  }),
  // Sub-deck Media: damp dark hangar concrete (ref-31).
  subdeck_media: look({
    set: 'ph_hangar_concrete',
    tint: 0x22262c,
    contrast: 1.25,
    roughness: 1.12,
    wet: 0.22,
    normalScale: 1.3,
  }),
  // Sodium Lightbox: weathered hairline-cracked raw concrete slab (ref-07).
  sodium_lightbox: look({
    set: 'ph_cracked_concrete',
    tint: 0x44423e,
    contrast: 1.3,
    roughness: 1.15,
    wet: -0.05,
    normalScale: 1.3,
  }),
  // Frost Monolith (high-key): icy pale cracked slab.
  frost_monolith: look({
    set: 'ph_cracked_concrete',
    tint: 0xd0d6de,
    contrast: 0.85,
    roughness: 1.12,
    normalScale: 1.1,
    seamColor: 0x4a5060,
    seam: 0.45,
  }),
  // Cyanotype Vault: deep Prussian-blue cracked cells with weathered chalk borders (ref-33).
  cyanotype_vault: look({
    set: 'ph_cracked_concrete',
    tint: 0x0c2044,
    contrast: 1.3,
    roughness: 1.15,
    wet: 0.1,
    normalScale: 1.25,
    seam: 0,
    motif: 'chalk_cells',
    motifColor: 0xaab8c8,
  }),
  // Ferrofluid Forge: corroded oxidized iron & dark steel (ref-36).
  ferrofluid_forge: look({
    set: 'ph_rusty_metal',
    tint: 0x362218,
    contrast: 1.28,
    metalness: 0.78,
    roughness: 1.08,
    wet: 0.08,
    normalScale: 1.3,
  }),
  // Splintered Web: matte fractured charcoal concrete (ref-23).
  splintered_web: look({
    set: 'ph_concrete_damaged',
    tint: 0x16181c,
    contrast: 1.35,
    roughness: 1.05,
    normalScale: 1.4,
    seam: 0.85,
  }),
  // Bloom Gallery: dark honed asphalt/slate catching backlit blooms in puddles (ref-17, ref-19).
  bloom_gallery: look({
    set: 'asphalt',
    tint: 0x14121b,
    contrast: 1.25,
    roughness: 1.22,
    wet: 0.22,
    normalScale: 1.25,
  }),
  // Polarized Prism: ruby crystal plates and blistered dark glass (ref-38).
  polarized_prism: look({
    set: 'forge_prism_crystal',
    tint: 0x3e0c17,
    contrast: 1.15,
    metalness: 1,
    wet: 0.16,
    normalScale: 1.1,
  }),
  // White Void (high-key): alabaster granular concrete (ref-20).
  white_void: look({
    set: 'ph_rough_concrete',
    tint: 0xe4e4e8,
    contrast: 0.8,
    roughness: 1.05,
    seamColor: 0x484450,
    seam: 0.35,
  }),
  // Astrolabe Abyss: weathered gunmetal steel plates (ref-25).
  astrolabe_abyss: look({
    set: 'ph_metal_plate',
    tint: 0x141a24,
    contrast: 1.25,
    metalness: 0.65,
    roughness: 2.1,
    wet: 0.05,
    normalScale: 1.25,
  }),
  // Synaptic Cortex: matte vulcanized ridged industrial tiles (ref-27).
  synaptic_cortex: look({
    set: 'ph_antiskid',
    tint: 0x1a181e,
    contrast: 1.25,
    roughness: 1.25,
    wet: 0.08,
    normalScale: 1.4,
  }),
  // Amber Dew: espresso-black resin with cavities, honey-gold drops and radial spore heads (ref-29).
  amber_dew: look({
    set: 'forge_amber_resin',
    tint: 0x2c1b0c,
    contrast: 1.15,
    minRoughness: 0.36,
    wet: 0.3,
  }),
};

const meanColors = new Map<FloorSetId, THREE.Color>();

/** Precomputed linear mean colour of a floor scan (cached). */
export function floorMeanColor(id: FloorSetId): THREE.Color {
  let c = meanColors.get(id);
  if (!c) {
    const [r, g, b] = FLOOR_SETS[id].mean;
    c = new THREE.Color(r, g, b);
    meanColors.set(id, c);
  }
  return c;
}

/** Selects the matched CC0 PBR floor surface scan for a regional tileset or Outpost. */
export function floorSurfaceFor(tileset: TilesetSpec): FloorSetId {
  return TILESET_FLOOR[tileset.id].set;
}
