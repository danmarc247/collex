import { HEX_DIRS, HEX_ROW, HEX_W } from '../../core';
import {
  ESCORT_RADIUS,
  PACK_HALO,
  PACK_RADIUS_LARGE,
  PACK_RADIUS_SMALL,
  PACK_SEED_GAP,
  PROGRESS_BANDS,
  ROOM_SLOTS,
  SAFE_RADIUS,
  VIEW_RANGE,
} from '../placementTuning';
import { Tile } from '../schema';

// Cache imported constants & geometry factors once to avoid repeated module-getter overhead in tight loops.
export const TILE_FLOOR = Tile.FLOOR;
export const TILE_WALL = Tile.WALL;
export const C_HEX_W = HEX_W;
export const C_HEX_ROW = HEX_ROW;
export const C_HEX_DIRS_EVEN = HEX_DIRS[0] as readonly (readonly [number, number])[];
export const C_HEX_DIRS_ODD = HEX_DIRS[1] as readonly (readonly [number, number])[];
export const C_PACK_HALO = PACK_HALO;
export const C_PACK_RADIUS_SMALL = PACK_RADIUS_SMALL;
export const C_PACK_RADIUS_LARGE = PACK_RADIUS_LARGE;
export const C_ESCORT_RADIUS = ESCORT_RADIUS;
export const C_PACK_SEED_GAP = PACK_SEED_GAP;
export const C_SAFE_RADIUS = SAFE_RADIUS;
export const C_VIEW_RANGE = VIEW_RANGE;
export const C_PROGRESS_BANDS = PROGRESS_BANDS;
export const C_ROOM_SLOTS = ROOM_SLOTS;
export const SEED_PAD_X = Math.ceil(C_PACK_SEED_GAP / C_HEX_W) + 1;
export const SEED_PAD_Y = Math.ceil(C_PACK_SEED_GAP / C_HEX_ROW) + 1;
