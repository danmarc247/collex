/**
 * Pure Regional Hex Tileset Metadata (21 visual ecosystems: 5 Sector Hubs + 15 Zones + 1 Finale).
 *
 * Zero-dependency shared metadata (ids, sector topology, labels, high-key whiteMode flag,
 * primary/secondary accent colors, and deterministic `resolveTileset`).
 * View-only rendering specs (`TilesetSpec`, `TILESETS`) extend this in `src/game/view/level/tilesets.ts`.
 */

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

export interface TilesetMeta {
  readonly id: TilesetId;
  readonly label: string;
  /** High-key white biome (flips background, fog, and floor luminance to alabaster white). */
  readonly whiteMode: boolean;
  /** Primary & secondary accent colors used by UI swatches, shaders, and wall conduits. */
  readonly primaryAccent: number;
  readonly secondaryAccent: number;
}

export const TILESET_META: Record<TilesetId, TilesetMeta> = {
  projection_sanctuary: {
    id: 'projection_sanctuary',
    label: 'OUTPOST-04 // PROJECTION SANCTUARY',
    whiteMode: false,
    primaryAccent: 0x18e0d0,
    secondaryAccent: 0xc82458,
  },
  hub_foundry: {
    id: 'hub_foundry',
    label: 'OUTPOST II // SODIUM SANCTUARY',
    whiteMode: false,
    primaryAccent: 0xe89830,
    secondaryAccent: 0x228e84,
  },
  hub_gallery: {
    id: 'hub_gallery',
    label: 'OUTPOST III // OPTIC SANCTUARY',
    whiteMode: false,
    primaryAccent: 0x9c74e4,
    secondaryAccent: 0x18b8ac,
  },
  hub_bleach: {
    id: 'hub_bleach',
    label: 'OUTPOST IV // BLEACHED SANCTUARY',
    whiteMode: true,
    primaryAccent: 0xd41c34,
    secondaryAccent: 0x1888b8,
  },
  hub_collapse: {
    id: 'hub_collapse',
    label: 'OUTPOST V // COLLAPSE SANCTUARY',
    whiteMode: false,
    primaryAccent: 0xf0f0f2,
    secondaryAccent: 0xff2442,
  },
  corroded_noir: {
    id: 'corroded_noir',
    label: 'CORRODED NOIR',
    whiteMode: false,
    primaryAccent: 0xe6e8ec,
    secondaryAccent: 0xff2442,
  },
  subdeck_media: {
    id: 'subdeck_media',
    label: 'SUB-DECK MEDIA',
    whiteMode: false,
    primaryAccent: 0x5caed8,
    secondaryAccent: 0xc89228,
  },
  sodium_lightbox: {
    id: 'sodium_lightbox',
    label: 'SODIUM LIGHTBOX',
    whiteMode: false,
    primaryAccent: 0xe4e8ec,
    secondaryAccent: 0xea982e,
  },
  ferrofluid_forge: {
    id: 'ferrofluid_forge',
    label: 'FERROFLUID FORGE',
    whiteMode: false,
    primaryAccent: 0xc84e14,
    secondaryAccent: 0x9aa2aa,
  },
  splintered_web: {
    id: 'splintered_web',
    label: 'SPLINTERED WEB',
    whiteMode: false,
    primaryAccent: 0xf0f2f5,
    secondaryAccent: 0x7e8896,
  },
  bloom_gallery: {
    id: 'bloom_gallery',
    label: 'BLOOM GALLERY',
    whiteMode: false,
    primaryAccent: 0xb088ff,
    secondaryAccent: 0x4a70c8,
  },
  white_void: {
    id: 'white_void',
    label: 'WHITE VOID',
    whiteMode: true,
    primaryAccent: 0x9c487c,
    secondaryAccent: 0x8e8638,
  },
  astrolabe_abyss: {
    id: 'astrolabe_abyss',
    label: 'ASTROLABE ABYSS',
    whiteMode: false,
    primaryAccent: 0xe6ecf4,
    secondaryAccent: 0xc88a36,
  },
  synaptic_cortex: {
    id: 'synaptic_cortex',
    label: 'SYNAPTIC CORTEX',
    whiteMode: false,
    primaryAccent: 0xe4c694,
    secondaryAccent: 0x18c4d0,
  },
  schematic_vellum: {
    id: 'schematic_vellum',
    label: 'SCHEMATIC VELLUM',
    whiteMode: true,
    primaryAccent: 0xd41c34,
    secondaryAccent: 0x1888b8,
  },
  amber_dew: {
    id: 'amber_dew',
    label: 'AMBER DEW',
    whiteMode: false,
    primaryAccent: 0xc87d1a,
    secondaryAccent: 0xd8a84c,
  },
  cyanotype_vault: {
    id: 'cyanotype_vault',
    label: 'CYANOTYPE VAULT',
    whiteMode: false,
    primaryAccent: 0xdce8f5,
    secondaryAccent: 0x102854,
  },
  triptych_monolith: {
    id: 'triptych_monolith',
    label: 'TRIPTYCH MONOLITH',
    whiteMode: false,
    primaryAccent: 0xf2f2f5,
    secondaryAccent: 0x883cd0,
  },
  polarized_prism: {
    id: 'polarized_prism',
    label: 'POLARIZED PRISM',
    whiteMode: false,
    primaryAccent: 0x18e0d0,
    secondaryAccent: 0xff2442,
  },
  frost_monolith: {
    id: 'frost_monolith',
    label: 'FROST MONOLITH',
    whiteMode: true,
    primaryAccent: 0xd8a030,
    secondaryAccent: 0x8ea4c4,
  },
  wet_room_finale: {
    id: 'wet_room_finale',
    label: 'SECTOR V // FINALE',
    whiteMode: false,
    primaryAccent: 0xf5f5f7,
    secondaryAccent: 0xff2442,
  },
};

export const TILESET_IDS = Object.keys(TILESET_META) as TilesetId[];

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

export interface TilesetLevelInput {
  readonly theme?: string;
  readonly depth?: number;
  readonly seed?: number;
  readonly tilesetId?: string;
  readonly tileset?: string;
}

/** Read optional `?tileset=<id>` override from the browser URL (safe in Node tests). */
function urlTilesetOverride(): TilesetId | null {
  if (typeof window === 'undefined' || !window.location?.search) return null;
  const raw = new URLSearchParams(window.location.search).get('tileset');
  if (raw && raw in TILESET_META) return raw as TilesetId;
  return null;
}

/** Deterministic regional tileset metadata for any level (with `?tileset=<id>` override and `level.tilesetId`). */
export function resolveTileset(level: TilesetLevelInput): TilesetMeta {
  const forced = urlTilesetOverride();
  if (forced) return TILESET_META[forced];
  const explicit = level.tilesetId ?? level.tileset;
  if (explicit && explicit in TILESET_META) {
    return TILESET_META[explicit as TilesetId];
  }
  const depth = level.depth ?? 0;
  const seed = level.seed ?? 0;
  switch (level.theme) {
    case 'hub': {
      const hubCycle: readonly TilesetId[] = [
        'projection_sanctuary',
        'hub_foundry',
        'hub_gallery',
        'hub_bleach',
        'hub_collapse',
      ];
      return TILESET_META[hubCycle[Math.abs(depth) % hubCycle.length] ?? 'projection_sanctuary'];
    }
    case 'tenement':
      return (Math.abs(seed) & 1) === 0 ? TILESET_META.subdeck_media : TILESET_META.corroded_noir;
    case 'foundry':
      return (Math.abs(seed) & 1) === 0 ? TILESET_META.ferrofluid_forge : TILESET_META.sodium_lightbox;
    case 'stacks': {
      const idx = Math.abs(depth + (seed & 0xff)) % STACKS_ROTATION.length;
      return TILESET_META[STACKS_ROTATION[idx] ?? 'splintered_web'];
    }
    default:
      return TILESET_META.corroded_noir;
  }
}
