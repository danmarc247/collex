/**
 * Places the Sector III zone mechanics on a generated level. The zone modules describe
 * their layouts in their own arena space; everything here maps them onto walkable ground.
 * Pure and deterministic: the same level gives the same positions.
 */
import { HEX_DIRS, HEX_R, HEX_ROW, HEX_W, hexToWorld } from '../../core';
import { type Level, type Room, Tile } from '../../level';
import { buildNav, cellAt, fillField, UNREACHABLE } from '../../world/nav';
import { createPolarizedPrismState, type LaserPrismSystemState, type OpaqueWallSegment } from '../laserPrism';
import {
  type BloomGalleryLayout,
  generateBloomGalleryLayout,
  type MonolithPanelId,
  TRIPTYCH_MONOLITH_IDS,
} from './opticZones';

export type GalleryZoneId = 'bloom_gallery' | 'triptych_monolith' | 'polarized_prism';

export function isGalleryZoneId(id: string | null | undefined): id is GalleryZoneId {
  return id === 'bloom_gallery' || id === 'triptych_monolith' || id === 'polarized_prism';
}

export interface WorldRect {
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
}

function roomRect(room: Room): WorldRect {
  const a = hexToWorld(room.x, room.y);
  const b = hexToWorld(room.x + room.w - 1, room.y + room.h - 1);
  return { minX: a.x - HEX_W / 2, minZ: a.z - HEX_R, maxX: b.x + HEX_W, maxZ: b.z + HEX_R };
}

/** The largest room the player does not start in. */
export function galleryArenaRect(level: Level): WorldRect {
  const start = level.start;
  let best: WorldRect | null = null;
  let bestArea = 0;
  for (const room of level.rooms) {
    if (room.kind === 'corridor') continue;
    const r = roomRect(room);
    const holdsStart = start.x >= r.minX && start.x <= r.maxX && start.z >= r.minZ && start.z <= r.maxZ;
    const area = room.w * room.h;
    if (holdsStart || area <= bestArea) continue;
    best = r;
    bestArea = area;
  }
  return best ?? { minX: 0, minZ: 0, maxX: (level.w + 0.5) * HEX_W, maxZ: level.h * HEX_ROW };
}

/** True when every cell within `radius` of the point is open floor. */
function openGround(level: Level, walk: Uint8Array, x: number, z: number, radius: number): boolean {
  for (let dz = -radius; dz <= radius; dz += HEX_ROW / 2) {
    for (let dx = -radius; dx <= radius; dx += HEX_W / 2) {
      if (dx * dx + dz * dz > radius * radius) continue;
      const c = cellAt(level, x + dx, z + dz);
      if (c < 0 || walk[c] !== 1) return false;
    }
  }
  return true;
}

// Reuse the layout that built navigation, even after floor entry selects the active packs.
const bloomLayouts = new WeakMap<Level, BloomGalleryLayout>();

/** Bloom flora and arches that stand on open ground; blocking flora never seals a path. */
export function buildBloomLayoutForLevel(level: Level): BloomGalleryLayout {
  const cached = bloomLayouts.get(level);
  if (cached) return cached;
  const layout = generateBloomGalleryLayout(level.seed, {
    width: Math.ceil((level.w + 0.5) * HEX_W),
    height: Math.ceil(level.h * HEX_ROW),
    floraCount: 160,
    archCount: 8,
  });
  // Without `obstacles`, so that placing them does not change which nodes qualify.
  const nav = buildNav({ ...level, obstacles: undefined });
  const keepClear = [level.start, level.exit, ...level.stations];
  const clearOf = (x: number, z: number, d: number) =>
    keepClear.every((p) => Math.hypot(p.x - x, p.z - z) >= d) &&
    level.spawns.every((p) => Math.hypot(p.x - x, p.z - z) >= d - 1);

  // A ring of open floor around each node leaves a way past it.
  const floraNodes = layout.floraNodes.filter(
    (n) => openGround(level, nav.walk, n.x, n.z, n.radius + 1.2) && clearOf(n.x, n.z, n.radius + 2),
  );
  const canopyArches = layout.canopyArches.filter((a) => openGround(level, nav.walk, a.x, a.z, 1.2));
  const result: BloomGalleryLayout = {
    ...layout,
    spawnPoint: [level.start.x, level.start.z],
    floraNodes,
    canopyArches,
    obstacleCount: floraNodes.filter((n) => n.blocksMovement).length,
  };
  bloomLayouts.set(level, result);
  return result;
}

export function galleryObstacles(level: Level, zoneId: GalleryZoneId): Level['obstacles'] {
  if (zoneId !== 'bloom_gallery') return undefined;
  return buildBloomLayoutForLevel(level)
    .floraNodes.filter((n) => n.blocksMovement)
    .map((n) => ({ x: n.x, z: n.z, radius: n.radius }));
}

/** Arena fractions of the three monoliths: left, centre, right. */
const MONOLITH_SPOTS: Readonly<Record<MonolithPanelId, readonly [number, number]>> = {
  left_panel: [0.2, 0.65],
  center_panel: [0.5, 0.3],
  right_panel: [0.8, 0.65],
};

/** Gives, for a target point, the centre of the nearest untaken cell the player can reach. */
function reachableSnapper(level: Level): (x: number, z: number) => readonly [number, number] {
  const nav = buildNav(level);
  const field = new Uint16Array(level.w * level.h);
  fillField(nav, cellAt(level, level.start.x, level.start.z), field, UNREACHABLE - 1);
  const taken = new Set<number>();
  return (x, z) => {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < field.length; i++) {
      if (field[i] === UNREACHABLE || taken.has(i)) continue;
      const c = hexToWorld(i % level.w, Math.floor(i / level.w));
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestDist) {
        best = i;
        bestDist = d;
      }
    }
    taken.add(best);
    const c = hexToWorld(best % level.w, Math.floor(best / level.w));
    return [c.x, c.z];
  };
}

/** Monoliths stand on reachable cells, so the light wall can always be opened. */
export function triptychPositionsForLevel(
  level: Level,
): Readonly<Record<MonolithPanelId, readonly [number, number]>> {
  const snap = reachableSnapper(level);
  const rect = galleryArenaRect(level);
  const out = {} as Record<MonolithPanelId, readonly [number, number]>;
  for (const id of TRIPTYCH_MONOLITH_IDS) {
    const [fx, fz] = MONOLITH_SPOTS[id];
    out[id] = snap(rect.minX + fx * (rect.maxX - rect.minX), rect.minZ + fz * (rect.maxZ - rect.minZ));
  }
  return out;
}

/** The hex edges between floor and wall inside the rectangle, so beams stop at the room's walls. */
function wallEdges(level: Level, rect: WorldRect): OpaqueWallSegment[] {
  const out: OpaqueWallSegment[] = [];
  const floor = (col: number, row: number) =>
    col >= 0 && row >= 0 && col < level.w && row < level.h && level.tiles[row * level.w + col] === Tile.FLOOR;
  for (let row = 0; row < level.h; row++) {
    for (let col = 0; col < level.w; col++) {
      if (!floor(col, row)) continue;
      const c = hexToWorld(col, row);
      if (c.x < rect.minX || c.x > rect.maxX || c.z < rect.minZ || c.z > rect.maxZ) continue;
      for (const [dc, dr] of HEX_DIRS[row & 1] as readonly (readonly [number, number])[]) {
        if (floor(col + dc, row + dr)) continue;
        const n = hexToWorld(col + dc, row + dr);
        // The shared edge: centred between the two cells, at right angles, one side long.
        const mx = (c.x + n.x) / 2;
        const mz = (c.z + n.z) / 2;
        const len = Math.hypot(n.x - c.x, n.z - c.z);
        const px = (-(n.z - c.z) / len) * (HEX_R / 2);
        const pz = ((n.x - c.x) / len) * (HEX_R / 2);
        out.push({
          id: `wall_${col}_${row}_${dc}_${dr}`,
          a: { x: mx + px, z: mz + pz },
          b: { x: mx - px, z: mz - pz },
        });
      }
    }
  }
  return out;
}

/** The default prism arena (40 x 32) scaled into the level's arena room. */
export function createPrismStateForLevel(level: Level): LaserPrismSystemState {
  const rect = galleryArenaRect(level);
  const base = createPolarizedPrismState(level.seed);
  const snap = reachableSnapper(level);
  const at = (p: { x: number; z: number }) => {
    const [x, z] = snap(
      rect.minX + (p.x / 40) * (rect.maxX - rect.minX),
      rect.minZ + (p.z / 32) * (rect.maxZ - rect.minZ),
    );
    return { x, z };
  };
  const bounds = base.walls.map((w) => {
    const map = (p: { x: number; z: number }) => ({
      x: p.x === 0 ? rect.minX : rect.maxX,
      z: p.z === 0 ? rect.minZ : rect.maxZ,
    });
    return { ...w, a: map(w.a), b: map(w.b) };
  });
  return createPolarizedPrismState(level.seed, {
    emitters: base.emitters.map((e) => ({ ...e, origin: at(e.origin) })),
    prisms: base.prisms.map((p) => ({ ...p, position: at(p.position) })),
    walls: [...bounds, ...wallEdges(level, rect)],
  });
}
