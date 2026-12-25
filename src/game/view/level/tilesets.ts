/**
 * Modular Regional Hex Tileset Registry (21 visual ecosystems: 5 Sector Hubs + 15 Zones + 1 Finale, grounded in style-refs/).
 *
 * Each tileset defines its own floor, stepped hex walls, landmark projection walls, portal pattern,
 * lighting contrast and matched enemy treatment — never just a uniform color tint swap.
 *
 * Supports `?tileset=<id>` URL override for instant inspection of any of the 21 tilesets.
 */
import {
  resolveTileset as resolveTilesetMeta,
  SECTORS,
  type SectorGroup,
  type SectorIndex,
  TILESET_IDS,
  TILESET_META,
  type TilesetId,
  type TilesetLevelInput,
  type TilesetMeta,
} from '../../../shared/tilesets';

export {
  SECTORS,
  type SectorGroup,
  type SectorIndex,
  TILESET_IDS,
  TILESET_META,
  type TilesetId,
  type TilesetLevelInput,
  type TilesetMeta,
};

export type FloorPatternMode =
  | 'light_river' // ref-16: mirror black floor with flowing cyan light rivers
  | 'honeycomb_noir' // ref-05 + ref-18: corroded monochrome concrete + dual-scale hex honeycomb
  | 'subdeck_caustic' // ref-31: damp concrete with cellular blue-white media-wall caustics
  | 'hairline_slab' // ref-07: pale architectural concrete with crisp dark hairline cracks
  | 'ferrofluid_wave' // ref-36: oxidized copper-rust & silver anisotropic flow-field waves
  | 'voronoi_web' // ref-23 + ref-14: matte charcoal etched with pulsing white tensile fractures
  | 'mirror_bloom' // ref-17 + ref-19: pitch-black mirror wet slabs catching lilac/white wall blooms
  | 'white_pointcloud' // ref-20: alabaster-white floor with dusty magenta/ochre stippled contours
  | 'astrolabe_rings' // ref-25: obsidian slabs etched with crisp concentric white geometric arcs
  | 'synaptic_ridges' // ref-27: glossy dark folded ridges dusted with warm gold micro-sparks
  | 'schematic_draft' // ref-28: pure-white drafting vellum with black/crimson/cyan CAD arcs
  | 'amber_resin' // ref-29: glossy espresso-black & molten honey-gold cellular dew
  | 'cyanotype_mosaic' // ref-33: deep Prussian-blue photogram cavities with chalk-white borders
  | 'triptych_mirror'; // ref-19 + ref-35: pitch-black mirror gallery floor with concentric grain arcs

export type WallStyleMode =
  | 'waterfall_projection' // ref-16: cascading cyan light waterfalls + magenta/gold particle blooms
  | 'corroded_conduit' // ref-05 + ref-12: corroded high-contrast monochrome + stark white/crimson streaks
  | 'cellular_media' // ref-31: yellow-banded concrete pillars + glowing blue-white cellular media walls
  | 'scanline_monolith' // ref-09: stark monochrome vertical-scanline / moire backlit walls
  | 'ferrofluid_iron' // ref-36: dark oxidized iron-rust walls with amber/crimson glow seams
  | 'cad_wireframe' // ref-14 + ref-23: matte #111 stepped vaults with crisp hairline white CAD edges
  | 'lilac_bloom' // ref-17: multi-panel backlit lilac/periwinkle/ice-white organic bloom walls
  | 'white_stipple' // ref-20 + ref-21: pale alabaster stepped slabs with magenta/ochre point-cloud edges
  | 'astrolabe_dark' // ref-25: obsidian stepped vaults with hairline white triangulation grids
  | 'synaptic_web' // ref-27: dark glossy walls laced with glowing white synaptic node-filaments
  | 'vellum_ink' // ref-28: pure white walls with razor-thin black/crimson architectural drafting edges
  | 'amber_spore' // ref-29: espresso-black walls rimmed with molten honey-gold droplets
  | 'cyanotype_wall' // ref-33: deep Prussian-blue walls with chalk-white exposed polygonal seams
  | 'prism_crystal' // ref-38: ruby crystal plates, single faces with a dim turquoise chevron
  | 'triptych_white'; // ref-19: blinding ice-white 3-panel triptych screens divided by black mullions

export type EnemyTreatment =
  | 'sheared_noir' // ref-13: stark monochrome chiaroscuro + horizontal scan-band shear
  | 'filigree_monolith' // ref-24 + ref-32: monochrome + orbiting stark black/white filigree & horns
  | 'medusa_tracked' // ref-26: translucent milky-white Fresnel medusa + 1px red CV boxes
  | 'ink_silhouette'; // ref-19 + ref-20: pure pitch-black crisp silhouette (high contrast on white/bloom)

export interface TilesetSpec extends TilesetMeta {
  readonly bgColor: number;
  readonly fogColor: number;
  readonly fogDensity: number;
  readonly ambientScale: number;
  readonly floorMode: FloorPatternMode;
  readonly wallMode: WallStyleMode;
  readonly enemyTreatment: EnemyTreatment;
  /** Floor base tint & wall slab tint. */
  readonly floorTint: number;
  readonly wallTint: number;
  readonly wallTopTint: number;
  readonly wallEdgeTint: number;
  /** Wall height multiplier (1.0 standard, >1.15 monumental cathedral scale). */
  readonly wallHeightScale: number;
  /** Extra wall stepping strength away from open floor (ref-14 terraced vaults). */
  readonly terraceStep: number;
}

export const TILESETS: Record<TilesetId, TilesetSpec> = {
  projection_sanctuary: {
    ...TILESET_META.projection_sanctuary,
    bgColor: 0x000000,
    fogColor: 0x020305,
    fogDensity: 0.011,
    ambientScale: 0.36,
    floorMode: 'light_river',
    wallMode: 'waterfall_projection',
    enemyTreatment: 'ink_silhouette',
    floorTint: 0x101317,
    wallTint: 0x14171c,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x18a89e,
    wallHeightScale: 1.15,
    terraceStep: 0.45,
  },
  hub_foundry: {
    ...TILESET_META.hub_foundry,
    bgColor: 0x000000,
    fogColor: 0x060402,
    fogDensity: 0.012,
    ambientScale: 0.36,
    floorMode: 'light_river',
    wallMode: 'scanline_monolith',
    enemyTreatment: 'filigree_monolith',
    floorTint: 0x1a1510,
    wallTint: 0x221b15,
    wallTopTint: 0x000000,
    wallEdgeTint: 0xb87624,
    wallHeightScale: 1.15,
    terraceStep: 0.48,
  },
  hub_gallery: {
    ...TILESET_META.hub_gallery,
    bgColor: 0x000000,
    fogColor: 0x040208,
    fogDensity: 0.011,
    ambientScale: 0.34,
    floorMode: 'light_river',
    wallMode: 'lilac_bloom',
    enemyTreatment: 'ink_silhouette',
    floorTint: 0x120f18,
    wallTint: 0x181420,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x7c5cb8,
    wallHeightScale: 1.18,
    terraceStep: 0.5,
  },
  hub_bleach: {
    ...TILESET_META.hub_bleach,
    bgColor: 0xf0f0f3,
    fogColor: 0xf4f4f7,
    fogDensity: 0.012,
    ambientScale: 1.85,
    floorMode: 'schematic_draft',
    wallMode: 'vellum_ink',
    enemyTreatment: 'ink_silhouette',
    floorTint: 0xededf0,
    wallTint: 0xe2e2e6,
    wallTopTint: 0xf8f8fa,
    wallEdgeTint: 0x111113,
    wallHeightScale: 1.12,
    terraceStep: 0.5,
  },
  hub_collapse: {
    ...TILESET_META.hub_collapse,
    bgColor: 0x000000,
    fogColor: 0x020204,
    fogDensity: 0.011,
    ambientScale: 0.28,
    floorMode: 'triptych_mirror',
    wallMode: 'triptych_white',
    enemyTreatment: 'ink_silhouette',
    floorTint: 0x0c0c0f,
    wallTint: 0x0e0e12,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x9c9ea6,
    wallHeightScale: 1.22,
    terraceStep: 0.65,
  },
  corroded_noir: {
    ...TILESET_META.corroded_noir,
    bgColor: 0x000000,
    fogColor: 0x03050a,
    fogDensity: 0.015,
    ambientScale: 0.32,
    floorMode: 'honeycomb_noir',
    wallMode: 'corroded_conduit',
    enemyTreatment: 'sheared_noir',
    floorTint: 0x2a2e33,
    wallTint: 0x282b30,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x7e848e,
    wallHeightScale: 1.05,
    terraceStep: 0.55,
  },
  subdeck_media: {
    ...TILESET_META.subdeck_media,
    bgColor: 0x020408,
    fogColor: 0x060a10,
    fogDensity: 0.014,
    ambientScale: 0.38,
    floorMode: 'subdeck_caustic',
    wallMode: 'cellular_media',
    enemyTreatment: 'sheared_noir',
    floorTint: 0x24292e,
    wallTint: 0x282d34,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x567890,
    wallHeightScale: 1.0,
    terraceStep: 0.35,
  },
  sodium_lightbox: {
    ...TILESET_META.sodium_lightbox,
    bgColor: 0x020202,
    fogColor: 0x080706,
    fogDensity: 0.013,
    ambientScale: 0.38,
    floorMode: 'hairline_slab',
    wallMode: 'scanline_monolith',
    enemyTreatment: 'filigree_monolith',
    floorTint: 0x44423e,
    wallTint: 0x363430,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x8e8c86,
    wallHeightScale: 1.18,
    terraceStep: 0.6,
  },
  ferrofluid_forge: {
    ...TILESET_META.ferrofluid_forge,
    bgColor: 0x020101,
    fogColor: 0x080402,
    fogDensity: 0.014,
    ambientScale: 0.34,
    floorMode: 'ferrofluid_wave',
    wallMode: 'ferrofluid_iron',
    enemyTreatment: 'filigree_monolith',
    floorTint: 0x302018,
    wallTint: 0x261a14,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x944e26,
    wallHeightScale: 1.12,
    terraceStep: 0.65,
  },
  splintered_web: {
    ...TILESET_META.splintered_web,
    bgColor: 0x000000,
    fogColor: 0x020203,
    fogDensity: 0.012,
    ambientScale: 0.26,
    floorMode: 'voronoi_web',
    wallMode: 'cad_wireframe',
    enemyTreatment: 'filigree_monolith',
    floorTint: 0x121417,
    wallTint: 0x0e0f12,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x949ea8,
    wallHeightScale: 1.22,
    terraceStep: 0.85,
  },
  bloom_gallery: {
    ...TILESET_META.bloom_gallery,
    bgColor: 0x020104,
    fogColor: 0x06040a,
    fogDensity: 0.012,
    ambientScale: 0.34,
    floorMode: 'mirror_bloom',
    wallMode: 'lilac_bloom',
    enemyTreatment: 'medusa_tracked',
    floorTint: 0x121018,
    wallTint: 0x181520,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x766494,
    wallHeightScale: 1.2,
    terraceStep: 0.5,
  },
  white_void: {
    ...TILESET_META.white_void,
    bgColor: 0xededf0,
    fogColor: 0xf2f2f5,
    fogDensity: 0.013,
    ambientScale: 1.85,
    floorMode: 'white_pointcloud',
    wallMode: 'white_stipple',
    enemyTreatment: 'ink_silhouette',
    floorTint: 0xe6e6ea,
    wallTint: 0xdcdce2,
    wallTopTint: 0xf6f6f9,
    wallEdgeTint: 0x585260,
    wallHeightScale: 1.1,
    terraceStep: 0.7,
  },
  astrolabe_abyss: {
    ...TILESET_META.astrolabe_abyss,
    bgColor: 0x02040a,
    fogColor: 0x060a16,
    fogDensity: 0.011,
    ambientScale: 0.34,
    floorMode: 'astrolabe_rings',
    wallMode: 'astrolabe_dark',
    enemyTreatment: 'medusa_tracked',
    floorTint: 0x181e28,
    wallTint: 0x141a24,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x8898b0,
    wallHeightScale: 1.15,
    terraceStep: 0.75,
  },
  synaptic_cortex: {
    ...TILESET_META.synaptic_cortex,
    bgColor: 0x000000,
    fogColor: 0x040406,
    fogDensity: 0.013,
    ambientScale: 0.32,
    floorMode: 'synaptic_ridges',
    wallMode: 'synaptic_web',
    enemyTreatment: 'medusa_tracked',
    floorTint: 0x18161a,
    wallTint: 0x141216,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x968874,
    wallHeightScale: 1.12,
    terraceStep: 0.6,
  },
  schematic_vellum: {
    ...TILESET_META.schematic_vellum,
    bgColor: 0xf4f4f2,
    fogColor: 0xf8f8f6,
    fogDensity: 0.012,
    ambientScale: 1.95,
    floorMode: 'schematic_draft',
    wallMode: 'vellum_ink',
    enemyTreatment: 'ink_silhouette',
    floorTint: 0xf0f0ec,
    wallTint: 0xe4e4e0,
    wallTopTint: 0xfafaf8,
    wallEdgeTint: 0x111113,
    wallHeightScale: 1.05,
    terraceStep: 0.5,
  },
  amber_dew: {
    ...TILESET_META.amber_dew,
    bgColor: 0x030200,
    fogColor: 0x0b0601,
    fogDensity: 0.013,
    ambientScale: 0.34,
    floorMode: 'amber_resin',
    wallMode: 'amber_spore',
    enemyTreatment: 'medusa_tracked',
    floorTint: 0x2c1e0d,
    wallTint: 0x201509,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x9c641c,
    wallHeightScale: 1.08,
    terraceStep: 0.55,
  },
  cyanotype_vault: {
    ...TILESET_META.cyanotype_vault,
    bgColor: 0x020816,
    fogColor: 0x041028,
    fogDensity: 0.013,
    ambientScale: 0.38,
    floorMode: 'cyanotype_mosaic',
    wallMode: 'cyanotype_wall',
    enemyTreatment: 'sheared_noir',
    floorTint: 0x0e2248,
    wallTint: 0x0c1e3c,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x9ab0c8,
    wallHeightScale: 1.12,
    terraceStep: 0.6,
  },
  triptych_monolith: {
    ...TILESET_META.triptych_monolith,
    bgColor: 0x000000,
    fogColor: 0x020204,
    fogDensity: 0.012,
    ambientScale: 0.3,
    floorMode: 'triptych_mirror',
    wallMode: 'triptych_white',
    enemyTreatment: 'ink_silhouette',
    floorTint: 0x101013,
    wallTint: 0x0e0e12,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x9898a0,
    wallHeightScale: 1.24,
    terraceStep: 0.65,
  },
  polarized_prism: {
    ...TILESET_META.polarized_prism,
    bgColor: 0x030001,
    fogColor: 0x0a0204,
    fogDensity: 0.013,
    ambientScale: 0.34,
    floorMode: 'mirror_bloom',
    wallMode: 'prism_crystal',
    enemyTreatment: 'filigree_monolith',
    floorTint: 0x1c0a0f,
    wallTint: 0x4a0f1c,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x702838,
    wallHeightScale: 1.18,
    terraceStep: 0.6,
  },
  frost_monolith: {
    ...TILESET_META.frost_monolith,
    bgColor: 0xe2e6ee,
    fogColor: 0xe8ecf4,
    fogDensity: 0.013,
    ambientScale: 1.75,
    floorMode: 'hairline_slab',
    wallMode: 'amber_spore',
    enemyTreatment: 'ink_silhouette',
    floorTint: 0xd0d6e0,
    wallTint: 0xbac2d0,
    wallTopTint: 0xf0f3f8,
    wallEdgeTint: 0xd49a2a,
    wallHeightScale: 1.2,
    terraceStep: 0.75,
  },
  wet_room_finale: {
    ...TILESET_META.wet_room_finale,
    bgColor: 0x000000,
    fogColor: 0x020203,
    fogDensity: 0.01,
    ambientScale: 0.28,
    floorMode: 'triptych_mirror',
    wallMode: 'scanline_monolith',
    enemyTreatment: 'filigree_monolith',
    floorTint: 0x0c0d10,
    wallTint: 0x101115,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x949aa4,
    wallHeightScale: 1.32,
    terraceStep: 0.8,
  },
};

/** Deterministic regional tileset for any level (with `?tileset=<id>` override and `level.tilesetId`). */
export function resolveTileset(level: TilesetLevelInput): TilesetSpec {
  return TILESETS[resolveTilesetMeta(level).id];
}
