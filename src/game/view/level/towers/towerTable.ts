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
};

/** Files a Zone needs for its towers. */
export const towerFiles = (id: TilesetId): string[] => (TOWER_ROWS[id] ? [TOWER_FILE] : []);
