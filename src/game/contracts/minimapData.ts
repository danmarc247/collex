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
  /** First steps of the pursuit route, clipped to known floor on the corner radar only. */
  cleanupRoute?: readonly { x: number; z: number }[];
  /** The last hostiles of a floor, shown through the fog; empty while more are left. */
  stragglers?: readonly { x: number; z: number }[];
}

export const EMPTY_FEED: MinimapFeed = { rooms: [], crates: [], threats: [], packs: [] };

/** Groups awake enemies by pack id into centres. Input order does not matter. */
export function packCentres(members: readonly { pack: number; x: number; z: number }[]): MinimapPack[] {
  const acc = new Map<number, MinimapPack>();
  for (let i = 0; i < members.length; i++) {
    const m = members[i];
    if (!m) continue;
    const p = acc.get(m.pack);
    if (p) {
      p.x += m.x;
      p.z += m.z;
      p.n++;
    } else acc.set(m.pack, { id: m.pack, x: m.x, z: m.z, n: 1 });
  }
  const out: MinimapPack[] = [];
  for (const p of acc.values()) {
    p.x /= p.n;
    p.z /= p.n;
    out.push(p);
  }
  return out;
}

/** Zero-allocation pooled pack-centre accumulator for per-scan HUD sync. */
export function createPackAccumulator() {
  const acc = new Map<number, MinimapPack>();
  const pool: MinimapPack[] = [];
  return (members: readonly { pack: number; x: number; z: number }[], out: MinimapPack[]): void => {
    acc.clear();
    out.length = 0;
    let used = 0;
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      if (!m) continue;
      let p = acc.get(m.pack);
      if (p) {
        p.x += m.x;
        p.z += m.z;
        p.n++;
      } else {
        p = pool[used];
        if (!p) {
          p = { id: m.pack, x: m.x, z: m.z, n: 1 };
          pool[used] = p;
        } else {
          p.id = m.pack;
          p.x = m.x;
          p.z = m.z;
          p.n = 1;
        }
        used++;
        acc.set(m.pack, p);
        out.push(p);
      }
    }
    for (let i = 0; i < out.length; i++) {
      const p = out[i];
      if (p && p.n > 1) {
        p.x /= p.n;
        p.z /= p.n;
      }
    }
  };
}

/**
 * Remembers which elites and bosses came within `seeRange` metres of the player. Feed it every
 * living elite or boss each frame; it returns those seen so far, at their current positions.
 */
export function createThreatMemory(seeRange: number) {
  const seen = new Set<number>();
  const r2 = seeRange * seeRange;
  const fill = (living: readonly MinimapThreat[], me: { x: number; z: number }, out: MinimapThreat[]) => {
    out.length = 0;
    for (let i = 0; i < living.length; i++) {
      const t = living[i];
      if (!t) continue;
      if (!seen.has(t.id)) {
        const dx = t.x - me.x;
        const dz = t.z - me.z;
        if (dx * dx + dz * dz <= r2) seen.add(t.id);
      }
      if (seen.has(t.id)) out.push(t);
    }
    return out;
  };
  return {
    reset() {
      seen.clear();
    },
    update(living: readonly MinimapThreat[], me: { x: number; z: number }): MinimapThreat[] {
      return fill(living, me, []);
    },
    updateInto(living: readonly MinimapThreat[], me: { x: number; z: number }, out: MinimapThreat[]): void {
      fill(living, me, out);
    },
  };
}
