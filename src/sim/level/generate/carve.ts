import type { Rng } from '../../rng';
import { type LevelBuilder, type Rect, rectCenter } from '../builder';
import { fastHexDist } from '../placement/grid';
import type { scatter } from '../scatter';
import { Tile } from '../schema';
import { type AnchorTemplate, PROP_CHARS, SURFACE_CHARS } from '../templates';
import { LIGHT_RECIPES, PALETTE, type SectorParams } from '../tuning';
import { SURF_PLYWOOD, TILE_FLOOR } from './grid';
import type { GenRoom, Segment } from './layout';

// ---------------------------------------------------------------- carving

export function carveRoom(
  b: LevelBuilder,
  room: GenRoom,
  noise: (x: number, y: number) => number,
  ply: (x: number, y: number) => number,
  plywood: number,
) {
  const st = room.style;
  // Non-template procedural rooms carve genuine hexagonal chambers (clipped corners via hexDistance),
  // while static anchor templates keep their exact authored footprint.
  const useHexChamber = !room.template && room.w >= 7 && room.h >= 7;
  const organicRim = useHexChamber && room.w >= 11 && room.h >= 11;
  const cx = room.x + Math.floor(room.w / 2);
  const cy = room.y + Math.floor(room.h / 2);
  const hexRadius = Math.max(3, Math.floor(Math.min(room.w, room.h) * 0.58));
  const w = b.w;
  const tiles = b.tiles;
  const surface = b.surface;
  const roomOf = b.roomOf;
  for (let y = room.y; y < room.y + room.h; y++) {
    const rowOff = y * w;
    for (let x = room.x; x < room.x + room.w; x++) {
      if (useHexChamber) {
        const d = fastHexDist(x, y, cx, cy);
        const rimJitter = organicRim ? Math.round(noise(x * 0.22 + 19.3, y * 0.22 - 11.7)) : 0;
        const limit = Math.max(hexRadius - 1, hexRadius + rimJitter);
        if (d > limit) continue;
      }
      let s = st.surface;
      if (st.patchAmount > 0 && noise(x * 0.16, y * 0.16) > 1 - st.patchAmount * 2) s = st.patch;
      if (plywood > 0 && ply(x * 0.09, y * 0.09) < -1 + plywood * 2) s = SURF_PLYWOOD;
      const i = rowOff + x;
      tiles[i] = TILE_FLOOR;
      surface[i] = s;
      roomOf[i] = room.id;
    }
  }
}

function intersects(a: Rect, c: Rect) {
  return a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
}

export function carveCorridor(
  b: LevelBuilder,
  ra: GenRoom,
  rc: GenRoom,
  wd: number,
  p: SectorParams,
  exitRoom: GenRoom,
  touchesExit: boolean,
  out: Segment[],
  rng: Rng,
) {
  const a = rectCenter(ra);
  const c = rectCenter(rc);
  const off = Math.floor((wd - 1) / 2);
  const plan = (hFirst: boolean): Segment[] => {
    const bend = hFirst ? { x: c.x, y: a.y } : { x: a.x, y: c.y };
    const s1 = seg(a, bend);
    const s2 = seg(bend, c);
    return [s1, s2];
  };
  const seg = (from: { x: number; y: number }, to: { x: number; y: number }): Segment => {
    const horizontal = from.y === to.y;
    const x0 = Math.min(from.x, to.x) - off;
    const y0 = Math.min(from.y, to.y) - off;
    return {
      x: x0,
      y: y0,
      w: Math.abs(to.x - from.x) + wd,
      h: Math.abs(to.y - from.y) + wd,
      horizontal,
    };
  };
  const guard: Rect = { x: exitRoom.x - 1, y: exitRoom.y - 1, w: exitRoom.w + 2, h: exitRoom.h + 2 };
  const first = rng.chance(0.5);
  let segs = plan(first);
  if (!touchesExit && segs.some((s) => intersects(s, guard))) {
    const other = plan(!first);
    if (!other.some((s) => intersects(s, guard))) segs = other;
  }
  for (const s of segs) {
    for (let y = s.y; y < s.y + s.h; y++)
      for (let x = s.x; x < s.x + s.w; x++) {
        if (x < 1 || y < 1 || x > b.w - 2 || y > b.h - 2) continue;
        const i = b.idx(x, y);
        if (b.tiles[i] !== Tile.FLOOR) b.setFloor(x, y, p.corridorSurface);
        b.lane[i] = 1;
      }
    if (s.w > wd || s.h > wd) out.push(s);
  }
}

function forTemplate(room: GenRoom, fn: (ch: string, x: number, y: number) => void) {
  const t = room.template as AnchorTemplate;
  t.rows.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++) fn(row[tx] as string, room.x + tx, room.y + ty);
  });
}

export function stampTemplateTiles(b: LevelBuilder, room: GenRoom) {
  forTemplate(room, (ch, x, y) => {
    const i = b.idx(x, y);
    if (ch === '#') {
      if (!b.lane[i]) b.setWall(x, y);
      return;
    }
    const s = SURFACE_CHARS[ch];
    if (s !== undefined) b.setFloor(x, y, s);
  });
}

export function stampTemplateProps(b: LevelBuilder, room: GenRoom, add: ReturnType<typeof scatter>['add']) {
  const t = room.template as AnchorTemplate;
  forTemplate(room, (ch, x, y) => {
    const kind = PROP_CHARS[ch];
    if (kind) add(kind, x, y, b.faceAwayFromWall(x, y));
    const li = '1234'.indexOf(ch);
    const tl = li >= 0 ? t.lights[li] : undefined;
    if (tl) {
      const recipe = LIGHT_RECIPES[tl.kind];
      b.lights.push({
        kind: tl.kind,
        x: x + 0.5,
        y: recipe.y[1],
        z: y + 0.5,
        color: PALETTE[tl.color],
        intensity: recipe.intensity[1],
        radius: recipe.radius[1],
        flicker: tl.flicker,
        rot: 0,
      });
    }
  });
}

// ---------------------------------------------------------------- props
