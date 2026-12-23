/** Complete catalog for the on-demand debug gallery and content checks only. */

import { props as props1 } from '../../../sectors/sector1';
import { props as props2 } from '../../../sectors/sector2';
import { props as props3 } from '../../../sectors/sector3';
import { props as props4 } from '../../../sectors/sector4';
import { props as props5 } from '../../../sectors/sector5';
import type { PropSpec } from '../../../sectors/types';
import type { TilesetId, TilesetSpec } from '../tilesets';

const TILESET_PROPS: Record<TilesetId, readonly PropSpec[]> = {
  ...props1,
  ...props2,
  ...props3,
  ...props4,
  ...props5,
};
export function propSpecsFor(tileset: TilesetSpec): readonly PropSpec[] {
  return TILESET_PROPS[tileset.id];
}
