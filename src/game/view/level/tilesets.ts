/**
 * Modular Regional Hex Tileset Registry (14 distinct visual ecosystems grounded in style-refs/).
 *
 * Each tileset defines its own floor treatment, stepped hex wall geometry/shader, skybox/chasm
 * backdrop, landmark projection walls, portal pattern, lighting contrast, and matched enemy
 * treatment — never just a uniform color tint swap.
 *
 * Supports `?tileset=<id>` URL override for instant inspection of any of the 14 biomes.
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

export type InstallmentIndex = 0 | 1 | 2 | 3 | 4 | 5;

export interface InstallmentGroup {
  readonly installment: InstallmentIndex;
  readonly name: string;
  readonly hub: TilesetId;
  readonly zones: readonly TilesetId[];
  readonly finale?: TilesetId;
}

/** 5 Installments (each with its own Hub variant + 3 Zones, plus Installment V Final Boss Stage). */
export const INSTALLMENTS: readonly InstallmentGroup[] = [
  {
    installment: 1,
    name: 'INSTALLMENT I — SURFACE & SUB-DECK',
    hub: 'projection_sanctuary',
    zones: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
  },
  {
    installment: 2,
    name: 'INSTALLMENT II — FOUNDRY & FERROFLUID',
    hub: 'hub_foundry',
    zones: ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'],
  },
  {
    installment: 3,
    name: 'INSTALLMENT III — GALLERY & OPTIC',
    hub: 'hub_gallery',
    zones: ['bloom_gallery', 'triptych_monolith', 'polarized_prism'],
  },
  {
    installment: 4,
    name: 'INSTALLMENT IV — BLUEPRINT & BLEACHED SPACE',
    hub: 'hub_bleach',
    zones: ['white_void', 'schematic_vellum', 'frost_monolith'],
  },
  {
    installment: 5,
    name: 'INSTALLMENT V — SIGNAL COLLAPSE',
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
    bgColor: 0x020305,
    fogColor: 0x030508,
    fogDensity: 0.011,
    ambientScale: 0.72,
    floorMode: 'light_river',
    wallMode: 'waterfall_projection',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0x38f2ff,
    secondaryAccent: 0xff4da6,
    floorTint: 0x10141a,
    wallTint: 0x141820,
    wallTopTint: 0x06080c,
    wallEdgeTint: 0x38f2ff,
    wallHeightScale: 1.15,
    terraceStep: 0.45,
  },
  hub_foundry: {
    id: 'hub_foundry',
    label: 'OUTPOST II // SODIUM SANCTUARY',
    whiteMode: false,
    bgColor: 0x060402,
    fogColor: 0x0c0805,
    fogDensity: 0.012,
    ambientScale: 0.7,
    floorMode: 'light_river',
    wallMode: 'scanline_monolith',
    chasmMode: 'sodium_mullion',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xf2a840,
    secondaryAccent: 0x38d8c8,
    floorTint: 0x221c16,
    wallTint: 0x28221c,
    wallTopTint: 0x0c0a08,
    wallEdgeTint: 0xf2a840,
    wallHeightScale: 1.15,
    terraceStep: 0.48,
  },
  hub_gallery: {
    id: 'hub_gallery',
    label: 'OUTPOST III // OPTIC SANCTUARY',
    whiteMode: false,
    bgColor: 0x040208,
    fogColor: 0x080412,
    fogDensity: 0.011,
    ambientScale: 0.68,
    floorMode: 'light_river',
    wallMode: 'lilac_bloom',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0xd4a4ff,
    secondaryAccent: 0x38f2ff,
    floorTint: 0x14101e,
    wallTint: 0x1c1628,
    wallTopTint: 0x06040a,
    wallEdgeTint: 0xd4a4ff,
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
    primaryAccent: 0xd4223a,
    secondaryAccent: 0x1888b8,
    floorTint: 0xededf0,
    wallTint: 0xe2e2e6,
    wallTopTint: 0xf8f8fa,
    wallEdgeTint: 0x18181c,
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
    ambientScale: 0.55,
    floorMode: 'triptych_mirror',
    wallMode: 'triptych_white',
    chasmMode: 'splintered_filaments',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0xffffff,
    secondaryAccent: 0xff2442,
    floorTint: 0x0e0e12,
    wallTint: 0x101014,
    wallTopTint: 0x030305,
    wallEdgeTint: 0xffffff,
    wallHeightScale: 1.22,
    terraceStep: 0.65,
  },
  corroded_noir: {
    id: 'corroded_noir',
    label: 'CORRODED NOIR',
    whiteMode: false,
    bgColor: 0x020306,
    fogColor: 0x04070e,
    fogDensity: 0.015,
    ambientScale: 0.52,
    floorMode: 'honeycomb_noir',
    wallMode: 'corroded_conduit',
    chasmMode: 'cobalt_beam',
    enemyTreatment: 'sheared_noir',
    primaryAccent: 0xffffff,
    secondaryAccent: 0xff1e3c,
    floorTint: 0x52565c,
    wallTint: 0x484b52,
    wallTopTint: 0x0a0b0e,
    wallEdgeTint: 0xd0d4dc,
    wallHeightScale: 1.05,
    terraceStep: 0.55,
  },
  subdeck_media: {
    id: 'subdeck_media',
    label: 'SUB-DECK MEDIA',
    whiteMode: false,
    bgColor: 0x05080d,
    fogColor: 0x080d14,
    fogDensity: 0.014,
    ambientScale: 0.68,
    floorMode: 'subdeck_caustic',
    wallMode: 'cellular_media',
    chasmMode: 'cobalt_beam',
    enemyTreatment: 'sheared_noir',
    primaryAccent: 0x7cd4ff,
    secondaryAccent: 0xd4a428,
    floorTint: 0x4a525a,
    wallTint: 0x464c54,
    wallTopTint: 0x12161c,
    wallEdgeTint: 0x8cc8e8,
    wallHeightScale: 1.0,
    terraceStep: 0.35,
  },
  sodium_lightbox: {
    id: 'sodium_lightbox',
    label: 'SODIUM LIGHTBOX',
    whiteMode: false,
    bgColor: 0x060504,
    fogColor: 0x0c0a08,
    fogDensity: 0.013,
    ambientScale: 0.65,
    floorMode: 'hairline_slab',
    wallMode: 'scanline_monolith',
    chasmMode: 'sodium_mullion',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xf0f4f8,
    secondaryAccent: 0xf2a840,
    floorTint: 0x767470,
    wallTint: 0x565450,
    wallTopTint: 0x0e0d0c,
    wallEdgeTint: 0xdcdad4,
    wallHeightScale: 1.18,
    terraceStep: 0.6,
  },
  ferrofluid_forge: {
    id: 'ferrofluid_forge',
    label: 'FERROFLUID FORGE',
    whiteMode: false,
    bgColor: 0x060302,
    fogColor: 0x0d0704,
    fogDensity: 0.014,
    ambientScale: 0.6,
    floorMode: 'ferrofluid_wave',
    wallMode: 'ferrofluid_iron',
    chasmMode: 'amber_bokeh',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xd85c18,
    secondaryAccent: 0xd8dce0,
    floorTint: 0x4e3c32,
    wallTint: 0x382c26,
    wallTopTint: 0x0c0908,
    wallEdgeTint: 0xc86a32,
    wallHeightScale: 1.12,
    terraceStep: 0.65,
  },
  splintered_web: {
    id: 'splintered_web',
    label: 'SPLINTERED WEB',
    whiteMode: false,
    bgColor: 0x010102,
    fogColor: 0x020204,
    fogDensity: 0.012,
    ambientScale: 0.48,
    floorMode: 'voronoi_web',
    wallMode: 'cad_wireframe',
    chasmMode: 'splintered_filaments',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xffffff,
    secondaryAccent: 0xa4b0c0,
    floorTint: 0x1a1c20,
    wallTint: 0x121316,
    wallTopTint: 0x050507,
    wallEdgeTint: 0xffffff,
    wallHeightScale: 1.22,
    terraceStep: 0.85,
  },
  bloom_gallery: {
    id: 'bloom_gallery',
    label: 'BLOOM GALLERY',
    whiteMode: false,
    bgColor: 0x040308,
    fogColor: 0x080510,
    fogDensity: 0.012,
    ambientScale: 0.64,
    floorMode: 'mirror_bloom',
    wallMode: 'lilac_bloom',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'medusa_tracked',
    primaryAccent: 0xd6b0ff,
    secondaryAccent: 0x6890ff,
    floorTint: 0x181622,
    wallTint: 0x221e30,
    wallTopTint: 0x07060b,
    wallEdgeTint: 0xd8c4ff,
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
    bgColor: 0x050814,
    fogColor: 0x091022,
    fogDensity: 0.011,
    ambientScale: 0.62,
    floorMode: 'astrolabe_rings',
    wallMode: 'astrolabe_dark',
    chasmMode: 'split_astrolabe',
    enemyTreatment: 'medusa_tracked',
    primaryAccent: 0xffffff,
    secondaryAccent: 0xd89c48,
    floorTint: 0x262e3c,
    wallTint: 0x1c2432,
    wallTopTint: 0x090d14,
    wallEdgeTint: 0xe8eef8,
    wallHeightScale: 1.15,
    terraceStep: 0.75,
  },
  synaptic_cortex: {
    id: 'synaptic_cortex',
    label: 'SYNAPTIC CORTEX',
    whiteMode: false,
    bgColor: 0x020204,
    fogColor: 0x050508,
    fogDensity: 0.013,
    ambientScale: 0.58,
    floorMode: 'synaptic_ridges',
    wallMode: 'synaptic_web',
    chasmMode: 'synaptic_bokeh',
    enemyTreatment: 'medusa_tracked',
    primaryAccent: 0xffe4b8,
    secondaryAccent: 0x24d8e8,
    floorTint: 0x222026,
    wallTint: 0x18161c,
    wallTopTint: 0x060608,
    wallEdgeTint: 0xf0e0c4,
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
    primaryAccent: 0xd4223a,
    secondaryAccent: 0x1888b8,
    floorTint: 0xf0f0ec,
    wallTint: 0xe4e4e0,
    wallTopTint: 0xfafaf8,
    wallEdgeTint: 0x18181a,
    wallHeightScale: 1.05,
    terraceStep: 0.5,
  },
  amber_dew: {
    id: 'amber_dew',
    label: 'AMBER DEW',
    whiteMode: false,
    bgColor: 0x080400,
    fogColor: 0x140a02,
    fogDensity: 0.013,
    ambientScale: 0.66,
    floorMode: 'amber_resin',
    wallMode: 'amber_spore',
    chasmMode: 'amber_bokeh',
    enemyTreatment: 'medusa_tracked',
    primaryAccent: 0xffb824,
    secondaryAccent: 0xffe888,
    floorTint: 0x4c3416,
    wallTint: 0x2e1e0c,
    wallTopTint: 0x0c0702,
    wallEdgeTint: 0xffc038,
    wallHeightScale: 1.08,
    terraceStep: 0.55,
  },
  cyanotype_vault: {
    id: 'cyanotype_vault',
    label: 'CYANOTYPE VAULT',
    whiteMode: false,
    bgColor: 0x020c22,
    fogColor: 0x041638,
    fogDensity: 0.013,
    ambientScale: 0.72,
    floorMode: 'cyanotype_mosaic',
    wallMode: 'cyanotype_wall',
    chasmMode: 'cobalt_beam',
    enemyTreatment: 'sheared_noir',
    primaryAccent: 0xeaf4ff,
    secondaryAccent: 0x1858b8,
    floorTint: 0x123e88,
    wallTint: 0x0e3272,
    wallTopTint: 0x05183e,
    wallEdgeTint: 0xeef6ff,
    wallHeightScale: 1.12,
    terraceStep: 0.6,
  },
  triptych_monolith: {
    id: 'triptych_monolith',
    label: 'TRIPTYCH MONOLITH',
    whiteMode: false,
    bgColor: 0x010103,
    fogColor: 0x030206,
    fogDensity: 0.012,
    ambientScale: 0.55,
    floorMode: 'triptych_mirror',
    wallMode: 'triptych_white',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'ink_silhouette',
    primaryAccent: 0xffffff,
    secondaryAccent: 0x9842e8,
    floorTint: 0x141418,
    wallTint: 0x121216,
    wallTopTint: 0x040406,
    wallEdgeTint: 0xffffff,
    wallHeightScale: 1.24,
    terraceStep: 0.65,
  },
  polarized_prism: {
    id: 'polarized_prism',
    label: 'POLARIZED PRISM',
    whiteMode: false,
    bgColor: 0x090104,
    fogColor: 0x140208,
    fogDensity: 0.013,
    ambientScale: 0.62,
    floorMode: 'mirror_bloom',
    wallMode: 'waterfall_projection',
    chasmMode: 'ink_crimson_cyan',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0x1ef0dc,
    secondaryAccent: 0xff1644,
    floorTint: 0x3a0c18,
    wallTint: 0x4a0e1e,
    wallTopTint: 0x120307,
    wallEdgeTint: 0x1ef0dc,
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
    primaryAccent: 0xffc84a,
    secondaryAccent: 0x8ea4c4,
    floorTint: 0xd0d6e0,
    wallTint: 0xbac2d0,
    wallTopTint: 0xf0f3f8,
    wallEdgeTint: 0xffc84a,
    wallHeightScale: 1.2,
    terraceStep: 0.75,
  },
  wet_room_finale: {
    id: 'wet_room_finale',
    label: 'INSTALLMENT V // FINALE',
    whiteMode: false,
    bgColor: 0x000000,
    fogColor: 0x020203,
    fogDensity: 0.01,
    ambientScale: 0.5,
    floorMode: 'triptych_mirror',
    wallMode: 'scanline_monolith',
    chasmMode: 'splintered_filaments',
    enemyTreatment: 'filigree_monolith',
    primaryAccent: 0xffffff,
    secondaryAccent: 0xff2442,
    floorTint: 0x0c0d10,
    wallTint: 0x101115,
    wallTopTint: 0x020203,
    wallEdgeTint: 0xffffff,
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

/** Deterministic regional tileset for any level (with `?tileset=<id>` override). */
export function resolveTileset(level: Level): TilesetSpec {
  const forced = urlTilesetOverride();
  if (forced) return TILESETS[forced];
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
