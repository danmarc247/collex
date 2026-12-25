/**
 * Minimap data: the read-only feed the game copies into the HUD store, and the HUD-side memory
 * the minimap keeps on its own (trail, visited rooms, waypoint). Nothing here touches the
 * simulation; `hudSync.ts` only hands plain numbers to `createThreatMemory` and `packCentres`.
 */
import { worldToHex } from '../../../sim/core';
import {
  createThreatMemory,
  EMPTY_FEED,
  type MinimapFeed,
  type MinimapPack,
  type MinimapRoom,
  type MinimapThreat,
  packCentres,
} from '../../contracts/minimapData';
import { GEOMETRY, pingAlpha } from './geometry';

export {
  createThreatMemory,
  EMPTY_FEED,
  type MinimapFeed,
  type MinimapPack,
  type MinimapRoom,
  type MinimapThreat,
  packCentres,
};

/** The player's last positions, one point per `GEOMETRY.trailStep` metres of travel. */
export function createTrail(step: number = GEOMETRY.trailStep, max: number = GEOMETRY.trailPoints) {
  const xs: number[] = [];
  const zs: number[] = [];
  return {
    xs,
    zs,
    get length() {
      return xs.length;
    },
    clear() {
      xs.length = 0;
      zs.length = 0;
    },
    /** Adds points every `step` metres along the way from the last point to (x, z). */
    push(x: number, z: number): boolean {
      const n = xs.length;
      if (n === 0) {
        xs.push(x);
        zs.push(z);
        return true;
      }
      let lx = xs[n - 1] as number;
      let lz = zs[n - 1] as number;
      let d = Math.hypot(x - lx, z - lz);
      if (d < step) return false;
      // Teleports (respawn, level change) restart the trail.
      if (d > step * 40) {
        xs.length = 0;
        zs.length = 0;
        xs.push(x);
        zs.push(z);
        return true;
      }
      while (d >= step) {
        lx += ((x - lx) / d) * step;
        lz += ((z - lz) / d) * step;
        xs.push(lx);
        zs.push(lz);
        d -= step;
      }
      while (xs.length > max) {
        xs.shift();
        zs.shift();
      }
      return true;
    },
  };
}

/** Index of the first room whose cell rectangle holds (col, row), or -1. Corridors count. */
export function roomAt(rooms: readonly MinimapRoom[], col: number, row: number): number {
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i] as MinimapRoom;
    if (col >= r.x && col < r.x + r.w && row >= r.y && row < r.y + r.h) return i;
  }
  return -1;
}

/** Rooms the player has entered this level. `enter` returns true when a room is new. */
export function createVisits() {
  const visited = new Set<number>();
  const hex = { col: 0, row: 0 };
  return {
    visited,
    clear() {
      visited.clear();
    },
    enter(rooms: readonly MinimapRoom[], x: number, z: number): number {
      worldToHex(x, z, hex);
      const i = roomAt(rooms, hex.col, hex.row);
      if (i < 0 || visited.has(i)) return -1;
      visited.add(i);
      return i;
    },
    /** Visited and total counts of non-corridor rooms. */
    count(rooms: readonly MinimapRoom[]): { visited: number; total: number } {
      let v = 0;
      let t = 0;
      for (let i = 0; i < rooms.length; i++) {
        const r = rooms[i];
        if (!r || r.kind === 'corridor') continue;
        t++;
        if (visited.has(i)) v++;
      }
      return { visited: v, total: t };
    },
  };
}

/** Origin of an active waypoint: player-placed custom pin or game-owned objective/exit beacon. */
export type WaypointSource = 'custom' | 'objective';

/** A HUD-side waypoint at a hex centre. Never sent to the game. */
export interface Waypoint {
  col: number;
  row: number;
  x: number;
  z: number;
  source?: WaypointSource;
  label?: string;
}

/** Pings for awake packs outside the radar, nearest first, at most `GEOMETRY.maxPings`. */
export function packPings(
  packs: readonly MinimapPack[],
  me: { x: number; z: number },
  rangeMetres: number,
): { dx: number; dz: number; dist: number; alpha: number; n: number }[] {
  const out: { dx: number; dz: number; dist: number; alpha: number; n: number }[] = [];
  for (const p of packs) {
    const dx = p.x - me.x;
    const dz = p.z - me.z;
    const dist = Math.hypot(dx, dz);
    const alpha = pingAlpha(dist, rangeMetres);
    if (alpha > 0) out.push({ dx, dz, dist, alpha, n: p.n });
  }
  out.sort((a, b) => a.dist - b.dist);
  return out.slice(0, GEOMETRY.maxPings);
}
