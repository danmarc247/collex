import { HEX_ROW, HEX_W, hexToWorld, worldToHex } from '../core';
import type { Room } from './schema';

/**
 * Rooms are stored in cells; everything that lives in the world has a position in metres. These two
 * helpers are the only bridge between them.
 */

/** The room that contains a world position, or null in the gaps between rooms. */
export function roomAt(rooms: readonly Room[], x: number, z: number): Room | null {
  const { col, row } = worldToHex(x, z);
  for (const room of rooms) {
    if (col >= room.x && col < room.x + room.w && row >= room.y && row < room.y + room.h) return room;
  }
  return null;
}

/** Centre and size of a room in metres. */
export function roomInMetres(room: Room): { x: number; z: number; w: number; h: number } {
  const first = hexToWorld(room.x, room.y);
  const last = hexToWorld(room.x + room.w - 1, room.y + room.h - 1);
  return {
    x: (first.x + last.x) / 2,
    z: (first.z + last.z) / 2,
    w: room.w * HEX_W,
    h: room.h * HEX_ROW,
  };
}
