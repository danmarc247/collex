/** Kinds that stand close together in some Zones, and there get more than one model. */
import type { PropSpec } from '../../../sectors/types';
import type { TilesetId } from '../tilesets';

/** Models beside the one that the Sector names for the kind. */
const MORE_MODELS: Partial<Record<TilesetId, readonly PropSpec[]>> = {
  polarized_prism: [['rubble', 'fallen_duct', 0.4]],
  frost_monolith: [['rubble', 'fallen_duct', 0.4]],
};

/** Every model a Zone draws: one row per kind from its Sector, and the additional ones. */
export const withVariety = (id: TilesetId, specs: readonly PropSpec[]): readonly PropSpec[] => [
  ...specs,
  ...(MORE_MODELS[id] ?? []),
];

/** Largest scale that `scaleOf` returns. */
export const MOST_SCALE = 1.16;
/** Size of prop `index` where its kind has several models. The same prop always gets the same size. */
export const scaleOf = (index: number): number => 0.8 + ((index * 7) % 5) * 0.09;
