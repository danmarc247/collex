/**
 * Minimap data: the read-only feed the game copies into the HUD store, and the HUD-side memory
 * the minimap keeps on its own (trail, visited rooms, waypoint). Nothing here touches the
 * simulation; `hudSync.ts` only hands plain numbers to `createThreatMemory` and `packCentres`.
 */
import { worldToHex } from '../../../sim/core';
import { GEOMETRY, pingAlpha } from './geometry';

/** A level room as the minimap needs it: a cell rectangle (hex col/row) and its role. */
export interface MinimapRoom {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: string;
  anchor: boolean;
}

/** An elite or the boss the player has seen this level, at its current position. */
export interface MinimapThreat {
  id: number;
  x: number;
  z: number;
  kind: 'elite' | 'boss';
}

/** Centre and size of one awake pack. */
export interface MinimapPack {
  /** Pack id from the level spawns. */
  id: number;
  x: number;
  z: number;
  n: number;
}

/** What the game copies into the HUD store for the minimap each frame (read-only). */
export interface MinimapFeed {
  grid?: import('./route').RouteGrid;
  tick?: number;
  /** Same array object for the whole level; replaced when the level changes. */
  rooms: readonly MinimapRoom[];
  /** Standing loot crates. */
  crates: readonly { x: number; z: number }[];
  threats: readonly MinimapThreat[];
  packs: readonly MinimapPack[];
  /** The last hostiles of a floor, shown through the fog; empty while more are left. */
  stragglers?: readonly { x: number; z: number }[];
}

export const EMPTY_FEED: MinimapFeed = { rooms: [], crates: [], threats: [], packs: [] };

/** Groups awake enemies by pack id into centres. Input order does not matter. */
export function packCentres(members: readonly { pack: number; x: number; z: number }[]): MinimapPack[] {
  const acc = new Map<number, MinimapPack>();
  for (const m of members) {
    const p = acc.get(m.pack);
    if (p) {
      p.x += m.x;
      p.z += m.z;
      p.n++;
    } else acc.set(m.pack, { id: m.pack, x: m.x, z: m.z, n: 1 });
  }
  const out: MinimapPack[] = [];
  for (const p of acc.values()) out.push({ id: p.id, x: p.x / p.n, z: p.z / p.n, n: p.n });
  return out;
}

/**
 * Remembers which elites and bosses came within `seeRange` metres of the player. Feed it every
 * living elite or boss each frame; it returns those seen so far, at their current positions.
 */
export function createThreatMemory(seeRange: number) {
  const seen = new Set<number>();
  const r2 = seeRange * seeRange;
  return {
    reset() {
      seen.clear();
    },
    update(living: readonly MinimapThreat[], me: { x: number; z: number }): MinimapThreat[] {
      const out: MinimapThreat[] = [];
      for (const t of living) {
        if (!seen.has(t.id) && (t.x - me.x) ** 2 + (t.z - me.z) ** 2 <= r2) seen.add(t.id);
        if (seen.has(t.id)) out.push(t);
      }
      return out;
    },
  };
}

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
  return {
    visited,
    clear() {
      visited.clear();
    },
    enter(rooms: readonly MinimapRoom[], x: number, z: number): number {
      const h = worldToHex(x, z);
      const i = roomAt(rooms, h.col, h.row);
      if (i < 0 || visited.has(i)) return -1;
      visited.add(i);
      return i;
    },
    /** Visited and total counts of non-corridor rooms. */
    count(rooms: readonly MinimapRoom[]): { visited: number; total: number } {
      let v = 0;
      let t = 0;
      rooms.forEach((r, i) => {
        if (r.kind === 'corridor') return;
        t++;
        if (visited.has(i)) v++;
      });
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
