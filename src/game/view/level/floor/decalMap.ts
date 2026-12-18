/**
 * Floor decal map: which atlas tile (kit/atlas.ts) lies on each floor cell, chosen
 * deterministically per level. One RGBA8 texel per cell, nearest filtering:
 *  R = tile id, G = rotation (quarter turns, see below), B = colour id (DECALS.colors),
 *  A = 255 x (1 - wear).
 * Rotation k shows the tile's south edge on the cell's: 0 south, 1 west, 2 north, 3 east.
 *
 * What goes where (highest priority first): hazard stripes across doorways, stencilled sector
 * numbers and words in big rooms, painted edge lines in some rooms, dashed centre lines in
 * long corridors, drains along walls, gaffer-tape stage marks, scorch under fires, oil, cracks
 * and tyre marks. Everything comes from the level seed.
 */
import * as THREE from 'three/webgpu';
import { cellIndex, type Level, type Room, Surface, Tile } from '../../../../sim/level/schema';
import { glyphTile, TILE } from '../kit/atlas';
import { seedOf, viewRng } from '../rng';
import { DECALS } from '../tuning';

export interface DecalMap {
  readonly texture: THREE.DataTexture;
  /** Drain centres (world metres), for the wet field around them. */
  readonly drains: { x: number; z: number }[];
  /** Cells with a decal. */
  readonly count: number;
}

const COLOR = { WHITE: 0, YELLOW: 1, CYAN: 2, MAGENTA: 3, RED: 4 } as const;

export function buildDecalMap(level: Level): DecalMap {
  const { w, h } = level;
  const data = new Uint8Array(w * h * 4);
  const used = new Uint8Array(w * h);
  const rng = viewRng(seedOf(level.seed, 31337));
  const drains: { x: number; z: number }[] = [];
  let count = 0;

  const inside = (cx: number, cy: number) => cx >= 0 && cy >= 0 && cx < w && cy < h;
  const isFloor = (cx: number, cy: number) =>
    inside(cx, cy) && level.tiles[cellIndex(level, cx, cy)] === Tile.FLOOR;
  const solid = (cx: number, cy: number) => !isFloor(cx, cy);
  const surf = (cx: number, cy: number) => level.surface[cellIndex(level, cx, cy)] ?? 0;
  const put = (cx: number, cy: number, tile: number, rot: number, col: number, wear?: number): boolean => {
    if (!isFloor(cx, cy)) return false;
    const i = cellIndex(level, cx, cy);
    if (used[i]) return false;
    used[i] = 1;
    const wr = wear ?? rng() * DECALS.wear;
    data[i * 4] = tile;
    data[i * 4 + 1] = rot & 3;
    data[i * 4 + 2] = col;
    data[i * 4 + 3] = Math.round((1 - wr) * 255);
    count++;
    return true;
  };

  // Room per cell (smallest containing room wins).
  const roomAt = new Int32Array(w * h).fill(-1);
  const area = (r: Room) => r.w * r.h;
  level.rooms.forEach((r, ri) => {
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) {
        if (!inside(x, y)) continue;
        const i = cellIndex(level, x, y);
        const prev = roomAt[i] ?? -1;
        const pr = prev >= 0 ? level.rooms[prev] : undefined;
        if (!pr || area(r) < area(pr)) roomAt[i] = ri;
      }
  });
  const room = (cx: number, cy: number) => (inside(cx, cy) ? (roomAt[cellIndex(level, cx, cy)] ?? -1) : -1);

  // 1. Hazard stripes across doorways: walls on both sides, floor ahead and behind, room change.
  for (let cy = 0; cy < h; cy++)
    for (let cx = 0; cx < w; cx++) {
      if (!isFloor(cx, cy)) continue;
      const me = room(cx, cy);
      if (solid(cx - 1, cy) && solid(cx + 1, cy) && isFloor(cx, cy - 1) && isFloor(cx, cy + 1)) {
        if (room(cx, cy - 1) !== me || room(cx, cy + 1) !== me)
          put(cx, cy, TILE.HAZARD, 0, COLOR.YELLOW, rng() * 0.3);
      } else if (solid(cx, cy - 1) && solid(cx, cy + 1) && isFloor(cx - 1, cy) && isFloor(cx + 1, cy)) {
        if (room(cx - 1, cy) !== me || room(cx + 1, cy) !== me)
          put(cx, cy, TILE.HAZARD, 1, COLOR.YELLOW, rng() * 0.3);
      }
    }

  const stencil = (text: string, x0: number, y0: number, col: number) => {
    for (let k = 0; k < text.length; k++) {
      const t = glyphTile(text[k] ?? ' ');
      if (t !== TILE.NONE) put(x0 + k, y0, t, 0, col, rng() * 0.35);
    }
  };
  const fits = (x0: number, y0: number, n: number) => {
    for (let k = 0; k < n; k++) if (!isFloor(x0 + k, y0) || used[cellIndex(level, x0 + k, y0)]) return false;
    return true;
  };

  // 2. Sector numbers and words in big rooms.
  level.rooms.forEach((r) => {
    if (r.kind === 'corridor' || area(r) < DECALS.numberMinArea) return;
    const col = rng() < 0.6 ? COLOR.YELLOW : COLOR.WHITE;
    const num = String(10 + (Math.abs(r.id * 7 + level.seed) % 89));
    const cx = r.x + Math.floor(r.w / 2) - 1;
    const cy = r.y + Math.floor(r.h / 2) - 1;
    if (fits(cx, cy, 2)) stencil(num, cx, cy, col);
    const pool = DECALS.words[r.kind];
    const word = Array.isArray(pool) ? pool[Math.floor(rng() * pool.length)] : pool;
    if (word && r.w >= word.length + 2) {
      const wx = r.x + Math.floor((r.w - word.length) / 2);
      const wy = Math.min(r.y + r.h - 2, cy + 2);
      if (fits(wx, wy, word.length)) stencil(word, wx, wy, col);
    }
  });

  // 3. Painted edge lines (a walkway border one cell in from the room's edge).
  level.rooms.forEach((r) => {
    if (r.kind === 'corridor' || r.w < 4 || r.h < 4 || rng() > DECALS.edgeLineRooms) return;
    const col = rng() < 0.5 ? COLOR.YELLOW : COLOR.WHITE;
    const x0 = r.x;
    const x1 = r.x + r.w - 1;
    const y0 = r.y;
    const y1 = r.y + r.h - 1;
    put(x0, y0, TILE.EDGE_CORNER, 0, col);
    put(x1, y0, TILE.EDGE_CORNER, 1, col);
    put(x1, y1, TILE.EDGE_CORNER, 2, col);
    put(x0, y1, TILE.EDGE_CORNER, 3, col);
    for (let x = x0 + 1; x < x1; x++) {
      put(x, y0, TILE.EDGE_LINE, 0, col);
      put(x, y1, TILE.EDGE_LINE, 2, col);
    }
    for (let y = y0 + 1; y < y1; y++) {
      put(x0, y, TILE.EDGE_LINE, 3, col);
      put(x1, y, TILE.EDGE_LINE, 1, col);
    }
  });

  // 4. Dashed centre lines in long corridors, with an arrow at one end.
  level.rooms.forEach((r) => {
    if (r.kind !== 'corridor' || Math.max(r.w, r.h) < 6) return;
    const along = r.w >= r.h;
    const n = along ? r.w : r.h;
    const mid = along ? r.y + Math.floor(r.h / 2) : r.x + Math.floor(r.w / 2);
    for (let k = 1; k < n - 1; k += 2) {
      const x = along ? r.x + k : mid;
      const y = along ? mid : r.y + k;
      put(x, y, TILE.DASH, along ? 0 : 1, COLOR.WHITE);
    }
    const ax = along ? r.x + n - 2 : mid;
    const ay = along ? mid : r.y + n - 2;
    put(ax, ay, TILE.ARROW, along ? 3 : 0, COLOR.WHITE);
  });

  // 5. Per-cell scatter.
  const near = (cx: number, cy: number, kind: string, d: number) =>
    level.lights.some(
      (l) => l.kind === kind && Math.abs(l.x - (cx + 0.5)) <= d && Math.abs(l.z - (cy + 0.5)) <= d,
    );
  for (let cy = 0; cy < h; cy++)
    for (let cx = 0; cx < w; cx++) {
      if (!isFloor(cx, cy) || used[cellIndex(level, cx, cy)]) continue;
      const s = surf(cx, cy);
      const r = rng();
      const rot = Math.floor(rng() * 4);
      // Wall side for drains: the side with a wall, if any (rotation puts the grate's long axis along it).
      const wallSide = solid(cx, cy + 1)
        ? 0
        : solid(cx - 1, cy)
          ? 1
          : solid(cx, cy - 1)
            ? 2
            : solid(cx + 1, cy)
              ? 3
              : -1;
      const ri = room(cx, cy);
      const corridor = ri >= 0 && level.rooms[ri]?.kind === 'corridor';
      const wetSurf = s === Surface.ASPHALT || s === Surface.FLOODED || s === Surface.CONCRETE;
      // Cumulative probability bands, one decal at most.
      let band = 0;
      const hit = (p: number) => {
        const lo = band;
        band += p;
        return r >= lo && r < band;
      };
      if (wallSide >= 0 && wetSurf && hit(1 / DECALS.drainEvery)) {
        put(cx, cy, TILE.DRAIN, wallSide, COLOR.WHITE, 0);
        drains.push({ x: cx + 0.5, z: cy + 0.5 });
      } else if (wallSide < 0 && s === Surface.ASPHALT && hit(0.25 / DECALS.drainEvery)) {
        put(cx, cy, TILE.MANHOLE, rot, COLOR.WHITE, 0);
        drains.push({ x: cx + 0.5, z: cy + 0.5 });
      } else if (!corridor && hit(1 / DECALS.tapeEvery)) {
        const tc =
          [COLOR.MAGENTA, COLOR.CYAN, COLOR.YELLOW, COLOR.WHITE][Math.floor(rng() * 4)] ?? COLOR.WHITE;
        put(cx, cy, rng() < 0.6 ? TILE.TAPE_CROSS : TILE.TAPE_T, rot, tc, rng() * 0.25);
      } else if (near(cx, cy, 'barrel_fire', 1.2)) {
        put(cx, cy, TILE.SCORCH, rot, COLOR.WHITE, 0.2);
      } else if (s !== Surface.LINOLEUM && s !== Surface.PLYWOOD && hit(1 / DECALS.oilEvery)) {
        put(cx, cy, rng() < 0.5 ? TILE.OIL : TILE.OIL_SMALL, rot, COLOR.WHITE, rng() * 0.5);
      } else if (s !== Surface.GRATE && s !== Surface.PLYWOOD && hit(1 / DECALS.crackEvery)) {
        put(cx, cy, rng() < 0.6 ? TILE.CRACK : TILE.CRACK_BRANCH, rot, COLOR.WHITE, rng() * 0.3);
      } else if (s === Surface.ASPHALT && hit(1 / DECALS.tyreEvery)) {
        put(cx, cy, TILE.TYRE, rot & 1, COLOR.WHITE, rng() * 0.6);
      }
    }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'level-decal-map';
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  return { texture: tex, drains, count };
}
