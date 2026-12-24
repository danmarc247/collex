import type { SectorTheme } from '../../../shared/worldVocab';
import type { Rng } from '../../core';
import type { TilesetEcology } from '../../enemies';
import type { LevelBuilder, Rect } from '../builder';
import type { AnchorTemplate } from '../templates';

/** Thrown when the elite or boss room has no space (the generator retries with another seed). */
export class PlacementError extends Error {}

export interface PlaceRoom extends Rect {
  id: number;
  template: AnchorTemplate | null;
}

export interface PlacementPrecomputed {
  reach?: Int32Array;
  banned?: Uint8Array;
}

export interface PlacementInput {
  b: LevelBuilder;
  rooms: readonly PlaceRoom[];
  links: readonly (readonly [number, number])[];
  roles: { start: number; exit: number; elite: number };
  theme: SectorTheme;
  /** The level's seed (picks the tileset like the view does). */
  seed: number;
  depth: number;
  rng: Rng;
  /** Zone roster to spawn instead of the one the seed picks for the theme. */
  ecology?: TilesetEcology;
  /** Optional shared precomputed buffers (populated if empty so callers like `topUpAreaSpawns` can reuse them). */
  precomputed?: PlacementPrecomputed;
}
