/**
 * Classic fog of war, two offscreen canvases holding the whole level at `ppm` px per metre:
 *
 *  - `memory`: every cell ever seen, dimmed and desaturated (seen before, not in view now).
 *    Painted incrementally when cells are first seen or turn "visited". Never cleared.
 *  - `view`:   cells in line of sight now, full brightness, with a one-cell feather (half
 *    opacity on the edge cells) unless reduced motion or the lowest quality tier is on.
 *    Repainted only when the player enters a new hex.
 *
 * Never seen cells are on neither canvas: the radar and the overlay show pure black there.
 * Within both looks, floor of visited rooms (and within `pathRadius` hexes of the player's
 * path) is solid, floor only seen is a dot matrix (ref-11, ref-78).
 */
import { HEX_CORNER_X, HEX_CORNER_Z, hexToWorld, hexWorldBounds, worldToHex } from '../../../sim/hex';
import { createVisits, type MinimapRoom, roomAt } from './data';
import { hexFov } from './fov';

export const FOG = {
  /** Line-of-sight radius, hex steps. */
  revealRadius: 15,
  /** Floor within this many hexes of the player's path counts as visited. */
  pathRadius: 3,
  /** Maps up to this many cells a side start fully remembered (hub, reference). */
  smallMap: 44,
  /** Bright look (in view). */
  view: { wall: '#9aa3ae', seen: '#151a21', dot: 'rgba(255,255,255,0.5)', visited: '#38404b' },
  /** Dim, desaturated look (remembered). */
  memory: { wall: '#3a3d42', seen: '#08090b', dot: 'rgba(255,255,255,0.16)', visited: '#1b1d21' },
  /** Opacity of the feather ring on the edge of the view. */
  feather: 0.5,
} as const;

const TILE_FLOOR = 1;
const TILE_WALL = 2;
type Look = (typeof FOG)['view'] | (typeof FOG)['memory'];

export interface FogLayer {
  /** Remembered cells (dim). Null when there is no map. */
  readonly canvas: HTMLCanvasElement | null;
  /** Cells in view now (bright). Same size as `canvas`. */
  readonly viewCanvas: HTMLCanvasElement | null;
  /** Pixels per metre of both canvases. */
  readonly ppm: number;
  /** Bumped whenever any pixel of either canvas changed. */
  readonly rev: number;
  readonly visits: ReturnType<typeof createVisits>;
  /** Incremental paints (memory and view) and their total cost, ms. */
  readonly paints: { count: number; ms: number };
  /** Field-of-view computations and their total cost, ms. */
  readonly fovCost: { count: number; ms: number };
  reset(map: { w: number; h: number; tiles: ArrayLike<number> }, rooms: readonly MinimapRoom[]): void;
  /** Recomputes the view and memory when the player entered a new hex; else does nothing. */
  update(x: number, z: number, feather?: boolean): void;
  /** Seen at some time (remembered or in view). */
  isRevealed(col: number, row: number): boolean;
  /** In line of sight now. */
  isVisible(col: number, row: number): boolean;
  isFloor(col: number, row: number): boolean;
}

export function createFogLayer(): FogLayer {
  let memory: HTMLCanvasElement | null = null;
  let view: HTMLCanvasElement | null = null;
  let mx: CanvasRenderingContext2D | null = null;
  let vx: CanvasRenderingContext2D | null = null;
  let ppm = 6;
  let rev = 0;
  let w = 0;
  let h = 0;
  let tiles: ArrayLike<number> = [];
  let rooms: readonly MinimapRoom[] = [];
  /** 0 never seen, 1 seen, 2 visited. */
  let state = new Uint8Array(0);
  /** 1 in view now, 2 in view and on the edge (feathered). */
  let vis = new Uint8Array(0);
  let visList: number[] = [];
  let roomOf = new Int16Array(0);
  let lastCol = -9999;
  let lastRow = -9999;
  let lastFeather = true;
  let viewBox: [number, number, number, number] | null = null;
  const visits = createVisits();
  const paints = { count: 0, ms: 0 };
  const fovCost = { count: 0, ms: 0 };
  const pt = { x: 0, z: 0 };

  const inside = (c: number, r: number) => c >= 0 && r >= 0 && c < w && r < h;
  const open = (c: number, r: number) => inside(c, r) && tiles[r * w + c] === TILE_FLOOR;

  function trace(g: CanvasRenderingContext2D, i: number): void {
    hexToWorld(i % w, (i / w) | 0, pt);
    for (let k = 0; k < 6; k++) {
      const px = (pt.x + (HEX_CORNER_X[k] as number)) * ppm;
      const py = (pt.z + (HEX_CORNER_Z[k] as number)) * ppm;
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
  }

  /** Paints cells in `look`, one path per style (cheap), then the dot matrix on seen floor. */
  function paint(g: CanvasRenderingContext2D, cells: readonly number[], look: Look): void {
    if (cells.length === 0) return;
    const pass = (style: string, pick: (i: number) => boolean) => {
      g.fillStyle = style;
      g.beginPath();
      let any = false;
      for (const i of cells) {
        if (!pick(i)) continue;
        trace(g, i);
        any = true;
      }
      if (any) g.fill();
    };
    const floor = (i: number) => tiles[i] === TILE_FLOOR;
    pass(look.seen, (i) => floor(i) && state[i] === 1);
    pass(look.visited, (i) => floor(i) && state[i] === 2);
    pass(look.wall, (i) => tiles[i] === TILE_WALL && state[i] !== 0);
    g.fillStyle = look.dot;
    const d = Math.max(1, Math.round(ppm * 0.18));
    for (const i of cells) {
      if (!floor(i) || state[i] !== 1) continue;
      hexToWorld(i % w, (i / w) | 0, pt);
      g.fillRect(Math.round(pt.x * ppm - d / 2), Math.round(pt.z * ppm - d / 2), d, d);
    }
  }

  function paintMemory(cells: readonly number[]): void {
    if (!mx || cells.length === 0) return;
    const t0 = performance.now();
    paint(mx, cells, FOG.memory);
    rev++;
    paints.count++;
    paints.ms += performance.now() - t0;
  }

  function paintView(c0: number, r0: number): void {
    if (!vx || !view) return;
    const t0 = performance.now();
    if (viewBox) vx.clearRect(viewBox[0], viewBox[1], viewBox[2], viewBox[3]);
    const core: number[] = [];
    const edge: number[] = [];
    for (const i of visList) (vis[i] === 2 ? edge : core).push(i);
    vx.globalAlpha = 1;
    paint(vx, core, FOG.view);
    vx.globalAlpha = FOG.feather;
    paint(vx, edge, FOG.view);
    vx.globalAlpha = 1;
    // Bounding box of this view for the next clear (radius + 1 hexes, in px).
    hexToWorld(c0, r0, pt);
    const rad = (FOG.revealRadius + 2) * 1.1 * ppm;
    viewBox = [
      Math.floor(pt.x * ppm - rad),
      Math.floor(pt.z * ppm - rad),
      Math.ceil(2 * rad),
      Math.ceil(2 * rad),
    ];
    rev++;
    paints.count++;
    paints.ms += performance.now() - t0;
  }

  function cellsOfRoom(ri: number): number[] {
    const r = rooms[ri];
    const out: number[] = [];
    if (!r) return out;
    for (let row = Math.max(0, r.y); row < Math.min(h, r.y + r.h); row++)
      for (let col = Math.max(0, r.x); col < Math.min(w, r.x + r.w); col++) out.push(row * w + col);
    return out;
  }

  return {
    get canvas() {
      return memory;
    },
    get viewCanvas() {
      return view;
    },
    get ppm() {
      return ppm;
    },
    get rev() {
      return rev;
    },
    visits,
    paints,
    fovCost,
    reset(map, roomList) {
      w = map.w;
      h = map.h;
      tiles = map.tiles;
      rooms = roomList;
      visits.clear();
      lastCol = -9999;
      lastRow = -9999;
      viewBox = null;
      visList = [];
      rev++;
      if (w <= 0 || h <= 0) {
        memory = view = null;
        mx = vx = null;
        state = new Uint8Array(0);
        vis = new Uint8Array(0);
        return;
      }
      ppm = Math.max(w, h) > 120 ? 5 : 8;
      const { worldW, worldH } = hexWorldBounds(w, h);
      const cw = Math.max(4, Math.ceil(worldW * ppm));
      const ch = Math.max(4, Math.ceil(worldH * ppm));
      memory = memory ?? document.createElement('canvas');
      view = view ?? document.createElement('canvas');
      for (const c of [memory, view]) {
        c.width = cw;
        c.height = ch;
      }
      mx = memory.getContext('2d');
      vx = view.getContext('2d');
      mx?.clearRect(0, 0, cw, ch);
      vx?.clearRect(0, 0, cw, ch);
      state = new Uint8Array(w * h);
      vis = new Uint8Array(w * h);
      roomOf = new Int16Array(w * h).fill(-1);
      for (let row = 0; row < h; row++)
        for (let col = 0; col < w; col++) roomOf[row * w + col] = roomAt(rooms, col, row);
      if (Math.max(w, h) <= FOG.smallMap) {
        const all: number[] = [];
        for (let i = 0; i < w * h; i++) {
          if (tiles[i] === TILE_FLOOR || tiles[i] === TILE_WALL) {
            state[i] = 1;
            all.push(i);
          }
        }
        paintMemory(all);
      }
    },
    update(x, z, feather = true) {
      if (!mx) return;
      const hp = worldToHex(x, z);
      if (hp.col === lastCol && hp.row === lastRow && feather === lastFeather) return;
      lastCol = hp.col;
      lastRow = hp.row;
      lastFeather = feather;

      // Line of sight.
      const t0 = performance.now();
      for (const i of visList) vis[i] = 0;
      visList = [];
      for (const [c, r] of hexFov(open, hp.col, hp.row, FOG.revealRadius)) {
        if (!inside(c, r)) continue;
        const i = r * w + c;
        if (tiles[i] !== TILE_FLOOR && tiles[i] !== TILE_WALL) continue;
        vis[i] = 1;
        visList.push(i);
      }
      if (feather) {
        // Edge: a visible cell with a non-visible floor or wall neighbour (offset 6-neighbourhood).
        for (const i of visList) {
          const c = i % w;
          const r = (i / w) | 0;
          const odd = r & 1;
          const nb = [
            [c + 1, r],
            [c - 1, r],
            [c - 1 + odd, r - 1],
            [c + odd, r - 1],
            [c - 1 + odd, r + 1],
            [c + odd, r + 1],
          ];
          for (const [nc, nr] of nb) {
            if (!inside(nc as number, nr as number)) continue;
            const j = (nr as number) * w + (nc as number);
            if (vis[j] === 0 && tiles[j] !== 0) {
              vis[i] = 2;
              break;
            }
          }
        }
      }
      fovCost.count++;
      fovCost.ms += performance.now() - t0;

      // Memory: newly seen cells, path, room entered.
      const changed: number[] = [];
      for (const i of visList) {
        if (state[i] !== 0) continue;
        const ri = roomOf[i] ?? -1;
        state[i] = tiles[i] === TILE_FLOOR && ri >= 0 && visits.visited.has(ri) ? 2 : 1;
        changed.push(i);
      }
      for (const i of visList) {
        if (tiles[i] !== TILE_FLOOR || state[i] === 2) continue;
        const dc = (i % w) - hp.col;
        const dr = ((i / w) | 0) - hp.row;
        if (dc * dc + dr * dr > FOG.pathRadius * FOG.pathRadius) continue;
        state[i] = 2;
        changed.push(i);
      }
      const ri = visits.enter(rooms, x, z);
      if (ri >= 0) {
        for (const i of cellsOfRoom(ri)) {
          if (tiles[i] !== TILE_FLOOR || state[i] !== 1) continue;
          state[i] = 2;
          changed.push(i);
        }
      }
      paintMemory(changed);
      paintView(hp.col, hp.row);
    },
    isRevealed(col, row) {
      if (!inside(col, row)) return false;
      return (state[row * w + col] ?? 0) !== 0;
    },
    isVisible(col, row) {
      if (!inside(col, row)) return false;
      return (vis[row * w + col] ?? 0) !== 0;
    },
    isFloor(col, row) {
      return open(col, row);
    },
  };
}

/** Markers of things that move (or vanish) are shown only in view; fixed ones once seen. */
const MOVING = new Set(['enemy', 'elite', 'boss', 'drop', 'pack']);

/** Whether a marker of `kind` at world (x, z) is drawn under the fog of war. */
export function shownUnderFog(fog: FogLayer, kind: string, x: number, z: number): boolean {
  const c = worldToHex(x, z);
  return MOVING.has(kind) ? fog.isVisible(c.col, c.row) : fog.isRevealed(c.col, c.row);
}
