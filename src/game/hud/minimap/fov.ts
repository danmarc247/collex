/**
 * Hex field of view for the minimap's classic fog of war (HUD side, pure, no DOM).
 *
 * Stand-in with the signature planned for `hexFov` in `src/sim/level/rotAdapter.ts` (rot.js
 * precise shadowcasting, hex topology). Until that exists this traces one hex line from the
 * viewer to every cell within `radius` hex steps: a cell is visible when every cell strictly
 * between is open. Blocking cells themselves (walls) are visible, so walls bound the view.
 * Follow-up: swap to the rot.js routine once it is exported.
 *
 * Offset layout: odd-r, as `src/sim/hex.ts`.
 */
import { hexDistance } from '../../../sim/hex';

const EPS = 1e-6;

/** Odd-r offset to cube (q, r). */
function toCube(col: number, row: number): [number, number] {
  return [col - ((row - (row & 1)) >> 1), row];
}

/** Rounds fractional cube (q, r) to offset (col, row). */
function roundCube(q: number, r: number): [number, number] {
  const s = -q - r;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return [rq + ((rr - (rr & 1)) >> 1), rr];
}

/**
 * True when every cell strictly between (c0, r0) and (c1, r1) on a hex line is open. Tries the
 * line nudged both ways so a line along a cell edge is not blocked by either neighbour alone.
 */
export function hexLineClear(
  open: (col: number, row: number) => boolean,
  c0: number,
  r0: number,
  c1: number,
  r1: number,
): boolean {
  const n = hexDistance(c0, r0, c1, r1);
  if (n <= 1) return true;
  const [q0, rr0] = toCube(c0, r0);
  const [q1, rr1] = toCube(c1, r1);
  for (const nudge of [EPS, -EPS]) {
    let ok = true;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const [c, r] = roundCube(q0 + (q1 - q0) * t + nudge, rr0 + (rr1 - rr0) * t + nudge * 2);
      if (!open(c, r)) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

/**
 * Cells visible from (col, row) within `radius` hex steps. `open(c, r)` says whether light
 * passes through a cell (floor). Returns [col, row] pairs including the viewer's cell.
 */
export function hexFov(
  open: (col: number, row: number) => boolean,
  col: number,
  row: number,
  radius: number,
): [number, number][] {
  const out: [number, number][] = [];
  for (let r = row - radius; r <= row + radius; r++) {
    for (let c = col - radius - 1; c <= col + radius + 1; c++) {
      if (hexDistance(col, row, c, r) > radius) continue;
      if (hexLineClear(open, col, row, c, r)) out.push([c, r]);
    }
  }
  return out;
}
