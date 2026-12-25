import type { SurfaceId } from '../../../engine/assets/manifest';
import { floorSurfaceFor } from './floor/floorSurfaces';
import type { TilesetSpec } from './tilesets';
import { wallSurfaceFor } from './walls/wallSurface';

/** Surface sets the kit and wall details use in every level (kept decoupled from `loader.ts`). */
const COMMON_SURFACE_IDS: readonly SurfaceId[] = ['concrete_wall', 'rust', 'plywood', 'plastic_dark'];

/** Surface sets a level needs: its matched floor & wall scans and the kit detail sets. */
export function neededSets(tileset: TilesetSpec): SurfaceId[] {
  const sets = new Set<SurfaceId>([wallSurfaceFor(tileset), floorSurfaceFor(tileset), ...COMMON_SURFACE_IDS]);
  return [...sets].sort();
}
