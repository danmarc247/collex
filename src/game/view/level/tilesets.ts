/**
 * Modular Regional Hex Tileset Registry (21 visual ecosystems: 5 Sector Hubs + 15 Zones + 1 Finale, grounded in style-refs/).
 *
 * Each tileset defines its own floor treatment, stepped hex wall geometry/shader, skybox/chasm
 * backdrop, landmark projection walls, portal pattern, lighting contrast, and matched enemy
 * treatment — never just a uniform color tint swap.
 *
 * Supports `?tileset=<id>` URL override for instant inspection of any of the 21 tilesets.
 */
import type { Level } from '../../../sim/level/schema';

export type TilesetId =
  | 'projection_sanctuary'
  | 'hub_foundry'
  | 'hub_gallery'
  | 'hub_bleach'
  | 'hub_collapse'
  | 'corroded_noir'
  | 'subdeck_media'
  | 'cyanotype_vault'
  | 'sodium_lightbox'
  | 'ferrofluid_forge'
  | 'amber_dew'
  | 'bloom_gallery'
  | 'triptych_monolith'
  | 'polarized_prism'
  | 'white_void'
  | 'schematic_vellum'
  | 'frost_monolith'
  | 'splintered_web'
  | 'astrolabe_abyss'
  | 'synaptic_cortex'
  | 'wet_room_finale';

export type SectorIndex = 0 | 1 | 2 | 3 | 4 | 5;

export interface SectorGroup {
  readonly sector: SectorIndex;
  readonly name: string;
  readonly hub: TilesetId;
  readonly zones: readonly TilesetId[];
  readonly finale?: TilesetId;
}

/** 5 Sectors (each with its own Hub variant + 3 Zones, plus Sector V Final Boss Stage). */
export const SECTORS: readonly SectorGroup[] = [
  {
    sector: 1,
    name: 'SECTOR I — SURFACE & SUB-DECK',
    hub: 'projection_sanctuary',
    zones: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
  },
  {
    sector: 2,
    name: 'SECTOR II — FOUNDRY & FERROFLUID',
    hub: 'hub_foundry',
    zones: ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'],
  },
  {
    sector: 3,
    name: 'SECTOR III — GALLERY & OPTIC',
    hub: 'hub_gallery',
    zones: ['bloom_gallery', 'triptych_monolith', 'polarized_prism'],
  },
  {
    sector: 4,
    name: 'SECTOR IV — BLUEPRINT & BLEACHED SPACE',
    hub: 'hub_bleach',
    zones: ['white_void', 'schematic_vellum', 'frost_monolith'],
  },
  {
    sector: 5,
    name: 'SECTOR V — SIGNAL COLLAPSE',
    hub: 'hub_collapse',
    zones: ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex'],
    finale: 'wet_room_finale',
  },
];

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
  | 'triptych_white'; // ref-19: blinding ice-white 3-panel triptych screens divided by black mullions

export type ChasmStyleMode =
  | 'ink_crimson_cyan' // ref-02: billowing painterly ice-cyan & arterial crimson clouds
  | 'cobalt_beam' // ref-03: midnight-cobalt storm clouds + piercing vertical white shaft
  | 'sodium_mullion' // ref-04: sodium-amber & dark verdigris clouds behind black architectural mullions
  | 'splintered_filaments' // ref-23: pitch-black void laced with taut white radial tensile lines
  | 'white_cloud' // ref-20: bright alabaster void with magenta/ochre cellular point clouds
  | 'split_astrolabe' // ref-25: split cerulean-violet & warm ochre-amber sky + concentric white rings
  | 'synaptic_bokeh' // ref-27: obsidian void with iridescent horizontally-streaked chromatic orbs
  | 'amber_bokeh'; // ref-29: deep warm-black void filled with glowing honey-gold bokeh spheres

export type EnemyTreatment =
  | 'sheared_noir' // ref-13: stark monochrome chiaroscuro + horizontal scan-band shear
  | 'filigree_monolith' // ref-24 + ref-32: monochrome + orbiting stark black/white filigree & horns
  | 'medusa_tracked' // ref-26: translucent milky-white Fresnel medusa + 1px red CV boxes
  | 'ink_silhouette'; // ref-19 + ref-20: pure pitch-black crisp silhouette (high contrast on white/bloom)

export interface TilesetSpec {
  readonly id: TilesetId;
  readonly label: string;
  /** High-key white biome (flips background, fog, and floor luminance to alabaster white). */
  readonly whiteMode: boolean;
  readonly bgColor: number;
  readonly fogColor: number;
  readonly fogDensity: number;
  readonly ambientScale: number;
  readonly floorMode: FloorPatternMode;
  readonly wallMode: WallStyleMode;
  readonly chasmMode: ChasmStyleMode;
  readonly enemyTreatment: EnemyTreatment;
  /** Primary & secondary accent colors used by shaders, wall conduits, and chasm highlights. */
  readonly primaryAccent: number;
  readonly secondaryAccent: number;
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
    id: 'projection_sanctuary',
    label: 'HUB I // PROJECTION SANCTUARY',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x020305,
    fogDensity: 0.011,
    ambientScale: 0.36,
    floorMode: 'light_river',
    wallMode: 'waterfall_projection',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0x18e0d0,
    secondaryAccent: 0xc82458,
    floorTint: 0x101317,
    wallTint: 0x14171c,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x18a89e,
    wallHeightScale: 1.15,
    terraceStep: 0.45,
  },
  hub_foundry: {
    id: 'hub_foundry',
    label: 'OUTPOST II // SODIUM SANCTUARY',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x060402,
    fogDensity: 0.012,
    ambientScale: 0.36,
    floorMode: 'light_river',
    wallMode: 'scanline_monolith',
    chasmMode: 'sodium_mullion',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xe89830,
    secondaryAccent: 0x228e84,
    floorTint: 0x1a1510,
    wallTint: 0x221b15,
    wallTopTint: 0x000000,
    wallEdgeTint: 0xb87624,
    wallHeightScale: 1.15,
    terraceStep: 0.48,
  },
  hub_gallery: {
    id: 'hub_gallery',
    label: 'OUTPOST III // OPTIC SANCTUARY',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x040208,
    fogDensity: 0.011,
    ambientScale: 0.34,
    floorMode: 'light_river',
    wallMode: 'lilac_bloom',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0x9c74e4,
    secondaryAccent: 0x18b8ac,
    floorTint: 0x120f18,
    wallTint: 0x181420,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x7c5cb8,
    wallHeightScale: 1.18,
    terraceStep: 0.5,
  },
  hub_bleach: {
    id: 'hub_bleach',
    label: 'OUTPOST IV // BLEACHED SANCTUARY',
    whiteMode: true,
    bgColor: 0xf0f0f3,
    fogColor: 0xf4f4f7,
    fogDensity: 0.012,
    ambientScale: 1.85,
    floorMode: 'schematic_draft',
    wallMode: 'vellum_ink',
    chasmMode: 'white_cloud',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0xd41c34,
    secondaryAccent: 0x1888b8,
    floorTint: 0xededf0,
    wallTint: 0xe2e2e6,
    wallTopTint: 0xf8f8fa,
    wallEdgeTint: 0x111113,
    wallHeightScale: 1.12,
    terraceStep: 0.5,
  },
  hub_collapse: {
    id: 'hub_collapse',
    label: 'OUTPOST V // COLLAPSE SANCTUARY',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x020204,
    fogDensity: 0.011,
    ambientScale: 0.28,
    floorMode: 'triptych_mirror',
    wallMode: 'triptych_white',
    chasmMode: 'splintered_filaments',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0xf0f0f2,
    secondaryAccent: 0xff2442,
    floorTint: 0x0c0c0f,
    wallTint: 0x0e0e12,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x9c9ea6,
    wallHeightScale: 1.22,
    terraceStep: 0.65,
  },
  corroded_noir: {
    id: 'corroded_noir',
    label: 'CORRODED NOIR',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x03050a,
    fogDensity: 0.015,
    ambientScale: 0.32,
    floorMode: 'honeycomb_noir',
    wallMode: 'corroded_conduit',
    chasmMode: 'cobalt_beam',
    enemyTreatment: 'sheared_noir',
    primaryAccent: 0xe6e8ec,
    secondaryAccent: 0xff2442,
    floorTint: 0x2a2e33,
    wallTint: 0x282b30,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x7e848e,
    wallHeightScale: 1.05,
    terraceStep: 0.55,
  },
  subdeck_media: {
    id: 'subdeck_media',
    label: 'SUB-DECK MEDIA',
    whiteMode: false,
    bgColor: 0x020408,
    fogColor: 0x060a10,
    fogDensity: 0.014,
    ambientScale: 0.38,
    floorMode: 'subdeck_caustic',
    wallMode: 'cellular_media',
    chasmMode: 'cobalt_beam',
    enemyTreatment: 'sheared_noir',
    primaryAccent: 0x5caed8,
    secondaryAccent: 0xc89228,
    floorTint: 0x24292e,
    wallTint: 0x282d34,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x567890,
    wallHeightScale: 1.0,
    terraceStep: 0.35,
  },
  sodium_lightbox: {
    id: 'sodium_lightbox',
    label: 'SODIUM LIGHTBOX',
    whiteMode: false,
    bgColor: 0x020202,
    fogColor: 0x080706,
    fogDensity: 0.013,
    ambientScale: 0.38,
    floorMode: 'hairline_slab',
    wallMode: 'scanline_monolith',
    chasmMode: 'sodium_mullion',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xe4e8ec,
    secondaryAccent: 0xea982e,
    floorTint: 0x44423e,
    wallTint: 0x363430,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x8e8c86,
    wallHeightScale: 1.18,
    terraceStep: 0.6,
  },
  ferrofluid_forge: {
    id: 'ferrofluid_forge',
    label: 'FERROFLUID FORGE',
    whiteMode: false,
    bgColor: 0x020101,
    fogColor: 0x080402,
    fogDensity: 0.014,
    ambientScale: 0.34,
    floorMode: 'ferrofluid_wave',
    wallMode: 'ferrofluid_iron',
    chasmMode: 'amber_bokeh',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xc84e14,
    secondaryAccent: 0x9aa2aa,
    floorTint: 0x302018,
    wallTint: 0x261a14,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x944e26,
    wallHeightScale: 1.12,
    terraceStep: 0.65,
  },
  splintered_web: {
    id: 'splintered_web',
    label: 'SPLINTERED WEB',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x020203,
    fogDensity: 0.012,
    ambientScale: 0.26,
    floorMode: 'voronoi_web',
    wallMode: 'cad_wireframe',
    chasmMode: 'splintered_filaments',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xf0f2f5,
    secondaryAccent: 0x7e8896,
    floorTint: 0x121417,
    wallTint: 0x0e0f12,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x949ea8,
    wallHeightScale: 1.22,
    terraceStep: 0.85,
  },
  bloom_gallery: {
    id: 'bloom_gallery',
    label: 'BLOOM GALLERY',
    whiteMode: false,
    bgColor: 0x020104,
    fogColor: 0x06040a,
    fogDensity: 0.012,
    ambientScale: 0.34,
    floorMode: 'mirror_bloom',
    wallMode: 'lilac_bloom',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'medusa_tracked',
    primaryAccent: 0xb088ff,
    secondaryAccent: 0x4a70c8,
    floorTint: 0x121018,
    wallTint: 0x181520,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x766494,
    wallHeightScale: 1.2,
    terraceStep: 0.5,
  },
  white_void: {
    id: 'white_void',
    label: 'WHITE VOID',
    whiteMode: true,
    bgColor: 0xededf0,
    fogColor: 0xf2f2f5,
    fogDensity: 0.013,
    ambientScale: 1.85,
    floorMode: 'white_pointcloud',
    wallMode: 'white_stipple',
    chasmMode: 'white_cloud',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0x9c487c,
    secondaryAccent: 0x8e8638,
    floorTint: 0xe6e6ea,
    wallTint: 0xdcdce2,
    wallTopTint: 0xf6f6f9,
    wallEdgeTint: 0x585260,
    wallHeightScale: 1.1,
    terraceStep: 0.7,
  },
  astrolabe_abyss: {
    id: 'astrolabe_abyss',
    label: 'ASTROLABE ABYSS',
    whiteMode: false,
    bgColor: 0x02040a,
    fogColor: 0x060a16,
    fogDensity: 0.011,
    ambientScale: 0.34,
    floorMode: 'astrolabe_rings',
    wallMode: 'astrolabe_dark',
    chasmMode: 'split_astrolabe',
    enemyTreatment: 'medusa_tracked',
    primaryAccent: 0xe6ecf4,
    secondaryAccent: 0xc88a36,
    floorTint: 0x181e28,
    wallTint: 0x141a24,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x8898b0,
    wallHeightScale: 1.15,
    terraceStep: 0.75,
  },
  synaptic_cortex: {
    id: 'synaptic_cortex',
    label: 'SYNAPTIC CORTEX',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x040406,
    fogDensity: 0.013,
    ambientScale: 0.32,
    floorMode: 'synaptic_ridges',
    wallMode: 'synaptic_web',
    chasmMode: 'synaptic_bokeh',
    enemyTreatment: 'medusa_tracked',
    primaryAccent: 0xe4c694,
    secondaryAccent: 0x18c4d0,
    floorTint: 0x18161a,
    wallTint: 0x141216,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x968874,
    wallHeightScale: 1.12,
    terraceStep: 0.6,
  },
  schematic_vellum: {
    id: 'schematic_vellum',
    label: 'SCHEMATIC VELLUM',
    whiteMode: true,
    bgColor: 0xf4f4f2,
    fogColor: 0xf8f8f6,
    fogDensity: 0.012,
    ambientScale: 1.95,
    floorMode: 'schematic_draft',
    wallMode: 'vellum_ink',
    chasmMode: 'white_cloud',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0xd41c34,
    secondaryAccent: 0x1888b8,
    floorTint: 0xf0f0ec,
    wallTint: 0xe4e4e0,
    wallTopTint: 0xfafaf8,
    wallEdgeTint: 0x111113,
    wallHeightScale: 1.05,
    terraceStep: 0.5,
  },
  amber_dew: {
    id: 'amber_dew',
    label: 'AMBER DEW',
    whiteMode: false,
    bgColor: 0x030200,
    fogColor: 0x0b0601,
    fogDensity: 0.013,
    ambientScale: 0.34,
    floorMode: 'amber_resin',
    wallMode: 'amber_spore',
    chasmMode: 'amber_bokeh',
    enemyTreatment: 'medusa_tracked',
    primaryAccent: 0xc87d1a,
    secondaryAccent: 0xd8a84c,
    floorTint: 0x2c1e0d,
    wallTint: 0x201509,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x9c641c,
    wallHeightScale: 1.08,
    terraceStep: 0.55,
  },
  cyanotype_vault: {
    id: 'cyanotype_vault',
    label: 'CYANOTYPE VAULT',
    whiteMode: false,
    bgColor: 0x020816,
    fogColor: 0x041028,
    fogDensity: 0.013,
    ambientScale: 0.38,
    floorMode: 'cyanotype_mosaic',
    wallMode: 'cyanotype_wall',
    chasmMode: 'cobalt_beam',
    enemyTreatment: 'sheared_noir',
    primaryAccent: 0xdce8f5,
    secondaryAccent: 0x102854,
    floorTint: 0x0e2248,
    wallTint: 0x0c1e3c,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x9ab0c8,
    wallHeightScale: 1.12,
    terraceStep: 0.6,
  },
  triptych_monolith: {
    id: 'triptych_monolith',
    label: 'TRIPTYCH MONOLITH',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x020204,
    fogDensity: 0.012,
    ambientScale: 0.3,
    floorMode: 'triptych_mirror',
    wallMode: 'triptych_white',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0xf2f2f5,
    secondaryAccent: 0x883cd0,
    floorTint: 0x101013,
    wallTint: 0x0e0e12,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x9898a0,
    wallHeightScale: 1.24,
    terraceStep: 0.65,
  },
  polarized_prism: {
    id: 'polarized_prism',
    label: 'POLARIZED PRISM',
    whiteMode: false,
    bgColor: 0x030001,
    fogColor: 0x0a0204,
    fogDensity: 0.013,
    ambientScale: 0.34,
    floorMode: 'mirror_bloom',
    wallMode: 'waterfall_projection',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0x18e0d0,
    secondaryAccent: 0xff2442,
    floorTint: 0x1c0a0f,
    wallTint: 0x200c12,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x702838,
    wallHeightScale: 1.18,
    terraceStep: 0.6,
  },
  frost_monolith: {
    id: 'frost_monolith',
    label: 'FROST MONOLITH',
    whiteMode: true,
    bgColor: 0xe2e6ee,
    fogColor: 0xe8ecf4,
    fogDensity: 0.013,
    ambientScale: 1.75,
    floorMode: 'hairline_slab',
    wallMode: 'amber_spore',
    chasmMode: 'white_cloud',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0xd8a030,
    secondaryAccent: 0x8ea4c4,
    floorTint: 0xd0d6e0,
    wallTint: 0xbac2d0,
    wallTopTint: 0xf0f3f8,
    wallEdgeTint: 0xd49a2a,
    wallHeightScale: 1.2,
    terraceStep: 0.75,
  },
  wet_room_finale: {
    id: 'wet_room_finale',
    label: 'SECTOR V // FINALE',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x020203,
    fogDensity: 0.01,
    ambientScale: 0.28,
    floorMode: 'triptych_mirror',
    wallMode: 'scanline_monolith',
    chasmMode: 'splintered_filaments',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xf5f5f7,
    secondaryAccent: 0xff2442,
    floorTint: 0x0c0d10,
    wallTint: 0x101115,
    wallTopTint: 0x000000,
    wallEdgeTint: 0x949aa4,
    wallHeightScale: 1.32,
    terraceStep: 0.8,
  },
};

export const TILESET_IDS = Object.keys(TILESETS) as TilesetId[];

const STACKS_ROTATION: readonly TilesetId[] = [
  'splintered_web',
  'bloom_gallery',
  'white_void',
  'astrolabe_abyss',
  'synaptic_cortex',
  'schematic_vellum',
  'amber_dew',
  'cyanotype_vault',
  'triptych_monolith',
  'polarized_prism',
  'frost_monolith',
  'ferrofluid_forge',
  'subdeck_media',
  'wet_room_finale',
];

/** Read optional `?tileset=<id>` override from the browser URL (safe in Node tests). */
function urlTilesetOverride(): TilesetId | null {
  if (typeof window === 'undefined' || !window.location?.search) return null;
  const raw = new URLSearchParams(window.location.search).get('tileset');
  if (raw && raw in TILESETS) return raw as TilesetId;
  return null;
}

/** Deterministic regional tileset for any level (with `?tileset=<id>` override and `level.tilesetId`). */
export function resolveTileset(level: Level): TilesetSpec {
  const forced = urlTilesetOverride();
  if (forced) return TILESETS[forced];
  if (level.tilesetId && level.tilesetId in TILESETS) {
    return TILESETS[level.tilesetId as TilesetId];
  }
  switch (level.theme) {
    case 'hub': {
      const hubCycle: readonly TilesetId[] = [
        'projection_sanctuary',
        'hub_foundry',
        'hub_gallery',
        'hub_bleach',
        'hub_collapse',
      ];
      return TILESETS[hubCycle[Math.abs(level.depth) % hubCycle.length] ?? 'projection_sanctuary'];
    }
    case 'tenement':
      return (Math.abs(level.seed) & 1) === 0 ? TILESETS.subdeck_media : TILESETS.corroded_noir;
    case 'foundry':
      return (Math.abs(level.seed) & 1) === 0 ? TILESETS.ferrofluid_forge : TILESETS.sodium_lightbox;
    case 'stacks': {
      const idx = Math.abs(level.depth + (level.seed & 0xff)) % STACKS_ROTATION.length;
      return TILESETS[STACKS_ROTATION[idx] ?? 'splintered_web'];
    }
    default:
      return TILESETS.corroded_noir;
  }
}
