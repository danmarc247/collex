/**
 * Light walls (landmark-light-walls): measures, and what each tileset shows. The murals are painted by
 * `scripts/forge-light-walls.mjs`.
 */
import type { TilesetId } from '../tilesets';

/** Metres and seconds, unless noted. */
export const LIGHT_WALL = {
  /** Height above the floor, in hero heights. */
  heroes: { sector: 5, hub: 6.5 },
  foot: -2,
  /** Shortest run of unbroken wall that can carry one. */
  minRun: 10,
  /** The wall is this much shorter than its run. */
  inset: 2,
  width: { min: 8, sector: 18, hub: 22 },
  /** Black gap between the outer face of the room's wall and the panel. */
  gap: 1,
  /** No floor this close behind the room's wall. */
  clearBehind: 3,
  fromStart: 30,
  apart: 40,
  /** One wall, and one more per this many rooms that could carry one. */
  roomsPerWall: 10,
  most: 3,
  /** The panel sinks while the player walks this far behind it, so that it never covers the fight. */
  sinkWithin: 3,
} as const;

export const LIGHT = {
  breath: { depth: 0.04, hertz: 0.25 },
  dropout: { slot: 0.25, chance: 0.015, level: 0.15 },
  /** Fine vertical lines of the kind `scan`. */
  stripe: { period: 0.12, duty: 0.5, dark: 0.45 },
  /** Metres per second, downwards. */
  fall: 0.35,
  mullion: 0.3,
  ink: { slab: 0x0a0a0c, frame: 0xf4f4f6, width: 0.05, inset: 0.4 },
  /** Light on the floor: strength at the wall, reach into the room, extra width. */
  spill: { strength: 0.18, reach: 6, extra: 2 },
} as const;

export type LightWallKind = 'scan' | 'plain' | 'fall' | 'triptych' | 'ink' | 'none';
export type LightWallFlicker = 'steady' | 'dropout';

export interface LightWallEntry {
  readonly kind: LightWallKind;
  readonly tint: number;
  readonly brightness: number;
  readonly flicker: LightWallFlicker;
  /** Site path of the picture; null for a wall without light. */
  readonly mural: string | null;
}

const lit = (
  kind: LightWallKind,
  mural: string,
  tint: number,
  brightness: number,
  flicker: LightWallFlicker = 'steady',
): LightWallEntry => ({ kind, tint, brightness, flicker, mural: `/assets/murals/${mural}.webp` });
const INK: LightWallEntry = { kind: 'ink', tint: 0, brightness: 0, flicker: 'steady', mural: null };
/** The last arena retains its own landmark. */
const NONE: LightWallEntry = { ...INK, kind: 'none' };

export const LIGHT_WALLS: Record<TilesetId, LightWallEntry> = {
  projection_sanctuary: lit('fall', 'cascade', 0x18e0d0, 1.5),
  hub_foundry: lit('scan', 'signal_bands', 0xe89830, 1.4),
  hub_gallery: lit('plain', 'petal_field', 0x9c74e4, 1.5),
  hub_bleach: INK,
  hub_collapse: lit('triptych', 'pale_grain', 0xb7cddd, 0.76),
  corroded_noir: lit('scan', 'signal_bands', 0xe6e8ec, 1.3, 'dropout'),
  subdeck_media: lit('plain', 'cell_lattice', 0x5caed8, 1.2),
  cyanotype_vault: lit('plain', 'survey_arcs', 0xdce8f5, 1.2),
  sodium_lightbox: lit('scan', 'signal_bands', 0xe4e8ec, 1.4, 'dropout'),
  ferrofluid_forge: lit('fall', 'slag_ridges', 0xc84e14, 1.1),
  splintered_web: lit('scan', 'cell_lattice', 0xf0f2f5, 1.3, 'dropout'),
  bloom_gallery: lit('plain', 'petal_field', 0xb088ff, 1.5),
  triptych_monolith: lit('triptych', 'pale_grain', 0xf2f2f5, 1.6),
  polarized_prism: lit('fall', 'cascade', 0x18e0d0, 1.4),
  white_void: INK,
  astrolabe_abyss: lit('plain', 'survey_arcs', 0xe6ecf4, 1.3),
  synaptic_cortex: lit('plain', 'cell_lattice', 0xe4c694, 1.2),
  schematic_vellum: INK,
  amber_dew: lit('plain', 'slag_ridges', 0xc87d1a, 1.2),
  frost_monolith: INK,
  wet_room_finale: NONE,
};
