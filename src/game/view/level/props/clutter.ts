/**
 * Clutter placement: scanned decoration (boxes, cans, tyres, bags) pushed against walls and
 * into corners, chosen deterministically from the level seed. Pure function of the level;
 * the pieces are visual only (not solid, not in the simulation).
 */
import type { PropId } from '../../../../engine/assets/manifest';
import { PROPS } from '../../../../engine/assets/manifest';
import { cellIndex, type Level, Tile } from '../../../../sim/level/schema';
import { seedOf, viewRng } from '../rng';
import { CLUTTER } from '../tuning';
import type { Placement } from './propsView';

export function placeClutter(level: Level, max: number): Map<PropId, Placement[]> {
  const out = new Map<PropId, Placement[]>();
  if (max <= 0) return out;
  const { w, h } = level;
  const rng = viewRng(seedOf(level.seed, 4711));
  const floor = (cx: number, cy: number) =>
    cx >= 0 && cy >= 0 && cx < w && cy < h && level.tiles[cellIndex(level, cx, cy)] === Tile.FLOOR;

  // Cells kept clear: props, near stations, start and exit.
  const blocked = new Uint8Array(w * h);
  const block = (x: number, z: number, r: number) => {
    const cx = Math.floor(x);
    const cy = Math.floor(z);
    for (let y = cy - r; y <= cy + r; y++)
      for (let xx = cx - r; xx <= cx + r; xx++)
        if (xx >= 0 && y >= 0 && xx < w && y < h) blocked[y * w + xx] = 1;
  };
  for (const p of level.props) block(p.x, p.z, 0);
  for (const s of level.stations) block(s.x, s.z, CLUTTER.keepClear);
  block(level.start.x, level.start.z, CLUTTER.keepClear);
  block(level.exit.x, level.exit.z, CLUTTER.keepClear);

  // Candidate cells: a wall on one side (or two adjacent sides: a corner), never a 1-wide passage.
  type Cand = { cx: number; cy: number; nx: number; nz: number; corner: boolean };
  const cands: Cand[] = [];
  let floorCells = 0;
  for (let cy = 0; cy < h; cy++)
    for (let cx = 0; cx < w; cx++) {
      if (!floor(cx, cy)) continue;
      floorCells++;
      if (blocked[cy * w + cx]) continue;
      const n = !floor(cx, cy - 1);
      const s = !floor(cx, cy + 1);
      const e = !floor(cx + 1, cy);
      const wv = !floor(cx - 1, cy);
      if ((n && s) || (e && wv)) continue;
      const nx = (e ? 1 : 0) - (wv ? 1 : 0);
      const nz = (s ? 1 : 0) - (n ? 1 : 0);
      if (nx === 0 && nz === 0) continue;
      cands.push({ cx, cy, nx, nz, corner: nx !== 0 && nz !== 0 });
    }
  // Shuffle (Fisher-Yates), corners first so they fill before plain walls.
  for (let i = cands.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = cands[i];
    const b = cands[j];
    if (a && b) {
      cands[i] = b;
      cands[j] = a;
    }
  }
  cands.sort((a, b) => Number(b.corner) - Number(a.corner));

  // Kinds for this level.
  const pool: PropId[] = [...CLUTTER.ids];
  const kinds: PropId[] = [];
  while (kinds.length < CLUTTER.kindsPerLevel && pool.length > 0) {
    const i = Math.floor(rng() * pool.length);
    const id = pool.splice(i, 1)[0];
    if (id) kinds.push(id);
  }
  if (kinds.length === 0) return out;

  const count = Math.min(max, Math.floor(floorCells / CLUTTER.cellsPerPiece), cands.length);
  const taken = new Uint8Array(w * h);
  let placed = 0;
  for (const c of cands) {
    if (placed >= count) break;
    // One piece per 2x2 neighbourhood.
    let near = false;
    for (let y = c.cy - 1; y <= c.cy + 1 && !near; y++)
      for (let x = c.cx - 1; x <= c.cx + 1; x++)
        if (x >= 0 && y >= 0 && x < w && y < h && taken[y * w + x]) near = true;
    if (near) continue;
    const id = kinds[Math.floor(rng() * kinds.length)];
    if (!id) continue;
    const size = PROPS[id].size;
    // Face away from the wall (models face +z); push the back against it.
    const yaw = Math.atan2(-c.nx, -c.nz) + (rng() * 2 - 1) * CLUTTER.yawJitter;
    const push = 0.5 - size.z * 0.5 - CLUTTER.wallGap;
    const side = 0.5 - Math.max(size.x, size.z) * 0.5 - CLUTTER.wallGap;
    const along = c.corner ? 0 : (rng() * 2 - 1) * 0.2;
    let x = c.cx + 0.5;
    let z = c.cy + 0.5;
    if (c.corner) {
      x += c.nx * side;
      z += c.nz * side;
    } else if (c.nx !== 0) {
      x += c.nx * push;
      z += along;
    } else {
      z += c.nz * push;
      x += along;
    }
    const list = out.get(id) ?? [];
    list.push({ x, z, yaw });
    out.set(id, list);
    taken[c.cy * w + c.cx] = 1;
    placed++;
  }
  return out;
}
