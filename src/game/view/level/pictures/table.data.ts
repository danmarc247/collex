/**
 * One abstract neon picture per Zone. Every row names a drawing of its own (motifs.ts); its colours are the two
 * neon hues the Zone has anyway, so a picture can never bring a third. Outposts show their film instead.
 */
import { ZONE_PALETTES } from '../harmony/zonePalettes';
import type { ZoneTileset } from '../litter/litterTable.data';
import type { TilesetId } from '../tilesets';

export type MotifName =
  | 'rules'
  | 'cells'
  | 'survey'
  | 'louvres'
  | 'poles'
  | 'seedhead'
  | 'petals'
  | 'interference'
  | 'refraction'
  | 'stipple'
  | 'compass'
  | 'frost'
  | 'web'
  | 'orbits'
  | 'folds'
  | 'horizon';

export interface PictureRow {
  readonly motif: MotifName;
  /** Which hue of the Zone draws most of it; the other one sets the accents. On the paper of a white Zone `light` is
   * the paper itself, and its ink draws the lines. */
  readonly lead: 'light' | 'accent';
  /** Seconds until the whole picture is back where it was. */
  readonly cycle: number;
  /** How often the quickest part of it comes back in that time. `cycle / beats` is never below 8 s. */
  readonly beats: number;
  /** The moment, 0 to 1, that is shown when nothing may move. Chosen by eye. */
  readonly still: number;
  /** Brightness of its lines. */
  readonly gain: number;
}

const row = (
  motif: MotifName,
  lead: PictureRow['lead'],
  cycle: number,
  beats: number,
  still: number,
  gain = 1,
): PictureRow => ({ motif, lead, cycle, beats, still, gain });

export const PICTURES: Readonly<Record<ZoneTileset, PictureRow>> = {
  corroded_noir: row('rules', 'light', 36, 4, 0.12),
  subdeck_media: row('cells', 'light', 26, 1, 0.3),
  cyanotype_vault: row('survey', 'light', 60, 6, 0.3),
  sodium_lightbox: row('louvres', 'accent', 20, 1, 0.1),
  ferrofluid_forge: row('poles', 'light', 60, 6, 0.15),
  amber_dew: row('seedhead', 'accent', 14, 1, 0.5),
  bloom_gallery: row('petals', 'light', 16, 1, 0.4),
  triptych_monolith: row('interference', 'light', 40, 4, 0.2, 0.8),
  polarized_prism: row('refraction', 'light', 12, 1, 0.25),
  white_void: row('stipple', 'light', 30, 1, 0.12),
  schematic_vellum: row('compass', 'light', 28, 1, 0.5),
  frost_monolith: row('frost', 'light', 34, 1, 0.42),
  splintered_web: row('web', 'light', 24, 1, 0.2),
  astrolabe_abyss: row('orbits', 'light', 48, 4, 0.08),
  synaptic_cortex: row('folds', 'light', 18, 1, 0.35),
  wet_room_finale: row('horizon', 'light', 40, 1, 0.3),
};

/** Null in an outpost. */
export const pictureRow = (id: TilesetId): PictureRow | null =>
  (PICTURES as Partial<Record<TilesetId, PictureRow>>)[id] ?? null;

/** The leading hue and the accent, both from the palette of the Zone. */
export function pictureHues(id: ZoneTileset): readonly [number, number] {
  const { light, accent } = ZONE_PALETTES[id];
  return PICTURES[id].lead === 'light' ? [light, accent] : [accent, light];
}
