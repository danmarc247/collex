/**
 * What rises around each Zone: one row per tileset, data only. A Zone without a row has no towers and no bars.
 * Colours are names of the Zone palette, never values of their own.
 */
import type { TilesetId } from '../tilesets';

export const TOWER_FILE = 'assets/towers/parts.glb';

export const TOWER_PARTS = ['decks', 'strokes', 'slab', 'duct', 'stump'] as const;
export type TowerPart = (typeof TOWER_PARTS)[number];
/** The two halves of the great mass. */
export const MASS_PARTS = ['massleft', 'massright'] as const;
export type PartName = TowerPart | (typeof MASS_PARTS)[number];

export interface TowerRow {
  /** How often a part is chosen. */
  readonly parts: Readonly<Partial<Record<TowerPart, number>>>;
  /** Metres between two towers, from centre to centre. */
  readonly spacing: number;
  /** Width of a tower in metres, narrowest and widest. */
  readonly width: readonly [number, number];
  /** Factor on the 13 m of a part. */
  readonly tall: readonly [number, number];
  /** Metres from the walkable ground up to which towers stand. */
  readonly reach: number;
  /** Light on the towers. The walls of the room have 1. */
  readonly light: number;
  /** Factor on the size of the one great mass (17 m wide, 34 m high, in two halves). 0: none. */
  readonly mass: number;
  /** Bars of light on both sides of the way to the gate. */
  readonly bars: {
    readonly hue: 'light' | 'accent';
    readonly height: number;
    /** Metres between two pairs, from the middle of the way to a bar, and between the gate and the first pair. */
    readonly step: number;
    readonly aside: number;
    readonly from: number;
    readonly pairs: number;
  } | null;
}

function skyline(
  parts: TowerRow['parts'],
  spacing: number,
  width: TowerRow['width'],
  tall: TowerRow['tall'],
  light: number,
  mass: number,
  hue: 'light' | 'accent',
  height: number,
): TowerRow {
  return {
    parts,
    spacing,
    width,
    tall,
    reach: 14,
    light,
    mass,
    bars: { hue, height, step: 2, aside: 2.2, from: 2.8, pairs: 5 },
  };
}

export const TOWER_ROWS: Readonly<Partial<Record<TilesetId, TowerRow>>> = {
  // Wet concrete, steel and one white light. ref-131, 132, 148.
  corroded_noir: {
    parts: { decks: 5, strokes: 4, slab: 3, duct: 2, stump: 1 },
    spacing: 3.4,
    width: [2, 7],
    tall: [0.8, 1.7],
    reach: 13,
    light: 1.5,
    mass: 1,
    bars: { hue: 'light', height: 1.7, step: 2.4, aside: 2.5, from: 3, pairs: 6 },
  },
  // Cable galleries below street level, then the narrow ribs of the vault.
  subdeck_media: skyline(
    { duct: 7, decks: 4, stump: 2 },
    3.6,
    [2, 6],
    [0.55, 1.1],
    1.1,
    0.85,
    'accent',
    1.15,
  ),
  cyanotype_vault: skyline({ strokes: 6, slab: 3, duct: 1 }, 3.9, [2, 5], [1.2, 2], 1.35, 1.1, 'light', 1.65),
  // Foundry. Low furnace blocks, refinery stacks and terraces.
  sodium_lightbox: skyline(
    { slab: 5, stump: 3, strokes: 1 },
    4.1,
    [3, 8],
    [0.55, 1],
    1.1,
    0.9,
    'light',
    1.25,
  ),
  ferrofluid_forge: skyline({ duct: 8, stump: 3, decks: 2 }, 3.5, [2, 6], [1, 1.8], 1.25, 1.2, 'accent', 1.4),
  amber_dew: skyline({ decks: 7, duct: 2, stump: 1 }, 4, [2.4, 7], [0.7, 1.3], 1.3, 1, 'light', 1),
  // Gallery. Thin frames against the dark.
  bloom_gallery: skyline({ strokes: 6, decks: 2 }, 4.3, [1.8, 4], [1, 1.5], 1.2, 0.8, 'accent', 1.2),
  triptych_monolith: skyline({ slab: 6, strokes: 3 }, 4, [2.5, 6], [1.2, 2], 1.2, 1.25, 'light', 1.8),
  polarized_prism: skyline(
    { strokes: 5, stump: 2, slab: 2 },
    3.6,
    [2, 5],
    [0.7, 1.8],
    1.15,
    1,
    'accent',
    1.3,
  ),
  // Bleach. Broad negative spaces between clean faces.
  white_void: skyline({ slab: 10, strokes: 1 }, 5, [3, 9], [1.4, 1.8], 0.65, 1.3, 'accent', 1.05),
  schematic_vellum: skyline(
    { slab: 4, decks: 2, strokes: 1 },
    4.6,
    [2.8, 8],
    [0.65, 1.1],
    0.8,
    1,
    'light',
    1.15,
  ),
  frost_monolith: skyline({ slab: 5, strokes: 4 }, 4.5, [2.6, 7], [1, 2.1], 0.85, 1.25, 'accent', 1.55),
  // Collapse. Fractured silhouettes give way to a low perimeter around the arena.
  splintered_web: skyline({ stump: 6, duct: 3, strokes: 2 }, 3.5, [2, 6], [0.5, 1.7], 1, 0.95, 'light', 1),
  astrolabe_abyss: skyline(
    { decks: 5, slab: 3, stump: 1 },
    4.2,
    [2.4, 7],
    [1.1, 1.7],
    1.15,
    1.3,
    'accent',
    1.45,
  ),
  synaptic_cortex: skyline(
    { duct: 5, strokes: 4, decks: 1 },
    3.4,
    [2, 5],
    [1.2, 1.95],
    1.3,
    1.15,
    'light',
    1.6,
  ),
  wet_room_finale: skyline({ slab: 6, stump: 2 }, 4.3, [2.5, 7], [0.4, 0.65], 0.55, 1, 'accent', 0.75),
};

/** Files a Zone needs for its towers. */
export const towerFiles = (id: TilesetId): string[] => (TOWER_ROWS[id] ? [TOWER_FILE] : []);
