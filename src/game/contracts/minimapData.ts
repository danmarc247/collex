/**
 * Shared minimap feed types and pure feed helpers (`packCentres`, `createThreatMemory`)
 * used by `hudSync/minimap.ts`, `contracts/hudState.ts`, and `hud/minimap/*`.
 */
import type { NavGrid } from '../../sim/world/nav';

export type RouteGrid = Pick<NavGrid, 'w' | 'h' | 'walk'>;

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
  grid?: RouteGrid;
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
