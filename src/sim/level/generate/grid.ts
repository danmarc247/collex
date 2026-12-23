import { ESCORT_RADIUS, PACK_SEED_GAP } from '../placementTuning';
import { Surface, Tile } from '../schema';

// Cache imported enum values once at module load to avoid Vitest getter overhead in tight grid loops.
export const TILE_VOID = Tile.VOID;
export const TILE_FLOOR = Tile.FLOOR;
export const TILE_WALL = Tile.WALL;
export const SURF_FLOODED = Surface.FLOODED;
export const SURF_GRATE = Surface.GRATE;
export const SURF_PLYWOOD = Surface.PLYWOOD;
export const C_PACK_SEED_GAP = PACK_SEED_GAP;
export const C_ESCORT_RADIUS = ESCORT_RADIUS;
