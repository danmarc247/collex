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
  | 'ph_terrazzo'
  | 'ph_rough_concrete'
  | 'ph_white_plaster'
  | 'asphalt'
  | 'ph_concrete_damaged'
  | 'ph_metal_plate'
  | 'ph_antiskid'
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
  ph_terrazzo: { tile: 1.6, mean: [0.2502, 0.1524, 0.0944] },
  ph_rough_concrete: { tile: 2.5, mean: [0.4817, 0.464, 0.3352] },
  ph_white_plaster: { tile: 3, mean: [0.271, 0.2446, 0.1968] },
  asphalt: { tile: 2, mean: [0.1888, 0.1888, 0.1888] },
  ph_concrete_damaged: { tile: 3, mean: [0.0781, 0.0581, 0.0364] },
  ph_metal_plate: { tile: 2.5, mean: [0.0226, 0.0495, 0.0737] },
  ph_antiskid: { tile: 1.5, mean: [0.2374, 0.1482, 0.0892] },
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
  ...o,
});

/**
 * Tileset -> floor surface (DESIGN.md & mood.md: grounded scanned PBR, chiaroscuro darks,
 * alabaster high-key Installment IV, never flat beige concrete or procedural shader slop).
 * 12 distinct scans across 21 tilesets (16 regional zones + 5 Outposts).
 */
export const TILESET_FLOOR: Record<TilesetId, TilesetFloorLook> = {
  // Outposts I-III: dark wet asphalt catching practicals and projections (ref-16).
  projection_sanctuary: look({ set: 'asphalt', tint: 0x202328, roughness: 0.72, wet: 0.2 }),
  hub_foundry: look({ set: 'asphalt', tint: 0x26221e, roughness: 0.78, wet: 0.1 }),
  hub_gallery: look({ set: 'asphalt', tint: 0x221f28, roughness: 0.72, wet: 0.15 }),
  // Outpost IV & Schematic Vellum: high-key white drafting vellum with thin ink seams (ref-28).
  hub_bleach: look({
    set: 'ph_white_plaster',
    tint: 0xe9e9ec,
    contrast: 0.7,
    seamColor: 0x18181c,
    seam: 0.45,
  }),
  schematic_vellum: look({
    set: 'ph_white_plaster',
    tint: 0xf0efea,
    contrast: 0.6,
    normalScale: 0.6,
    seamColor: 0x18181a,
    seam: 0.5,
  }),
  // Outpost V, Triptych & Finale: pitch-black damp slate, near mirror (ref-19).
  hub_collapse: look({ set: 'ph_slate', tint: 0x16161a, roughness: 0.55, metalness: 0.1, wet: 0.1 }),
  triptych_monolith: look({ set: 'ph_slate', tint: 0x18171c, roughness: 0.45, metalness: 0.1, wet: 0.15 }),
  wet_room_finale: look({ set: 'ph_slate', tint: 0x141518, roughness: 0.5, metalness: 0.1, wet: 0.35 }),
  // Corroded Noir: oil-stained painted concrete under a fine honeycomb grate (ref-05, ref-18).
  corroded_noir: look({
    set: 'ph_painted_concrete',
    tint: 0x3c3e42,
    contrast: 1.15,
    normalScale: 1.2,
    motif: 'honeycomb',
    motifColor: 0xb8bec8,
  }),
  // Sub-deck Media: damp dark hangar concrete (ref-31).
  subdeck_media: look({
    set: 'ph_hangar_concrete',
    tint: 0x32373e,
    contrast: 1.1,
    wet: 0.2,
    normalScale: 1.2,
  }),
  // Sodium Lightbox: cool hairline-cracked slab (ref-07).
  sodium_lightbox: look({ set: 'ph_cracked_concrete', tint: 0x6e6c68, contrast: 1.1, normalScale: 1.1 }),
  // Frost Monolith (high-key): icy pale cracked slab.
  frost_monolith: look({
    set: 'ph_cracked_concrete',
    tint: 0xd4dae2,
    contrast: 0.8,
    seamColor: 0x5a6070,
    seam: 0.4,
  }),
  // Cyanotype Vault: Prussian-blue cracked cells with chalk-white borders (ref-33).
  cyanotype_vault: look({
    set: 'ph_cracked_concrete',
    tint: 0x14366e,
    contrast: 1.2,
    seam: 0,
    motif: 'chalk_cells',
    motifColor: 0xe8f0fa,
  }),
  // Ferrofluid Forge: oxidised copper-rust and dark steel (ref-36).
  ferrofluid_forge: look({
    set: 'ph_rusty_metal',
    tint: 0x4c3426,
    contrast: 1.1,
    metalness: 0.8,
    roughness: 0.9,
  }),
  // Splintered Web: matte fractured charcoal concrete (ref-23).
  splintered_web: look({ set: 'ph_concrete_damaged', tint: 0x202226, contrast: 1.2, normalScale: 1.3 }),
  // Bloom Gallery & Polarized Prism: dark glossy slate catching backlit blooms (ref-17, ref-19).
  bloom_gallery: look({ set: 'ph_slate', tint: 0x1c1926, roughness: 0.35, wet: 0.2 }),
  polarized_prism: look({ set: 'ph_slate', tint: 0x281016, roughness: 0.35, wet: 0.15 }),
  // White Void (high-key): alabaster granular concrete (ref-20).
  white_void: look({
    set: 'ph_rough_concrete',
    tint: 0xe4e4e8,
    contrast: 0.75,
    seamColor: 0x585260,
    seam: 0.3,
  }),
  // Astrolabe Abyss: blue-black steel plates (ref-25).
  astrolabe_abyss: look({ set: 'ph_metal_plate', tint: 0x1a2230, metalness: 0.6, roughness: 0.8 }),
  // Synaptic Cortex: glossy dark ridged tiles (ref-27).
  synaptic_cortex: look({ set: 'ph_antiskid', tint: 0x24202a, roughness: 0.45, normalScale: 1.4 }),
  // Amber Dew: glossy espresso & molten honey speckled terrazzo (ref-29).
  amber_dew: look({ set: 'ph_terrazzo', tint: 0x4c3014, contrast: 1.3, roughness: 0.35, wet: 0.1 }),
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
