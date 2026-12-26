import type { SurfaceId } from '../../../engine/assets/manifest';
import { floorSurfaceFor } from './floor/floorSurfaces';
import type { TilesetSpec } from './tilesets';
import { wallSurfaceFor } from './walls/wallSurface';

/** Full PBR sets needed by the floor and walls. Kit colours load separately. */
export function neededSets(tileset: TilesetSpec): SurfaceId[] {
  return [...new Set([wallSurfaceFor(tileset), floorSurfaceFor(tileset)])].sort();
}
