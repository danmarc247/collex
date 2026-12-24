/**
 * Cover in arenas leaves room for the widest body (Collex-3yyr). A floor guard is 2.64 m wide and walks
 * along the same floor as everybody else, so a narrower gap beside cover holds it back.
 */
import { HEX_APOTHEM, HEX_R, HEX_ROW, HEX_W, hexDistance } from '../core';
import type { LevelBuilder } from './builder';
import type { Room } from './schema';

/** Narrowest gap between cover and other cover or a wall, metres. */
export const ARENA_GAP = 2.7;

/** Guards stand in boss and elite rooms; the boss of a Zone falls back to the exit. */
const ARENAS: readonly Room['kind'][] = ['boss', 'elite', 'exit'];

/** Free space between two cells that do not touch, with centres (dx, dz) apart. */
function gapBetween(dx: number, dz: number): number {
  // As far as one centre is from a hexagon of twice the size around the other.
  const x = Math.abs(dx);
  const z = Math.abs(dz);
  const side = 2 * HEX_APOTHEM;
  if (z <= HEX_R) return x - side;
  // The slanted edge runs from the corner (0, 2R) to the corner (side, R).
  const t = (x * side - (z - 2 * HEX_R) * HEX_R) / (side * side + HEX_R * HEX_R);
  const along = Math.max(0, Math.min(1, t));
  return Math.hypot(x - along * side, z - (2 - along) * HEX_R);
}

interface Near {
  readonly dx: number;
  readonly dy: number;
  /** Cells on the shortest ways between the two. */
  readonly between: readonly (readonly [number, number])[];
}

/** Every cell that is too close to a cell in an even or odd row, but does not touch it. */
const NEAR: readonly (readonly Near[])[] = [0, 1].map((row) => {
  const cells: [number, number][] = [];
  const steps = (dx: number, dy: number) => hexDistance(0, row, dx, row + dy);
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) cells.push([dx, dy]);
  return cells
    .filter(([dx, dy]) => {
      const shift = ((row + dy) & 1) - row;
      const gap = gapBetween((dx + shift * 0.5) * HEX_W, dy * HEX_ROW);
      return steps(dx, dy) > 1 && gap < ARENA_GAP;
    })
    .map(([dx, dy]) => {
      const far = steps(dx, dy);
      const between = cells.filter(([x, y]) => {
        const first = steps(x, y);
        return first > 0 && first < far && first + hexDistance(x, row + y, dx, row + dy) === far;
      });
      return { dx, dy, between };
    });
});

/**
 * True when the cell leaves a gap below `ARENA_GAP` to another blocked cell. Open floor has to lie between
 * them: cover against a wall, or beside other cover, makes no gap with it.
 */
export function narrowCoverGaps(
  blocked: Uint8Array,
  w: number,
  h: number,
  col: number,
  row: number,
): boolean {
  const isBlocked = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || blocked[y * w + x] === 1;
  return (NEAR[row & 1] ?? []).some(
    ({ dx, dy, between }) =>
      isBlocked(col + dx, row + dy) && between.every(([x, y]) => !isBlocked(col + x, row + y)),
  );
}

/**
 * Turns cover that leaves a narrow gap in an arena into flat rubble. Runs after the enemies are placed and
 * draws no random numbers, so spawns, lights and everything outside the arenas stay as they were.
 */
export function openArenas(b: LevelBuilder): void {
  const arenas = b.rooms.filter((r) => ARENAS.includes(r.kind));
  if (!arenas.length) return;
  const inArena = (x: number, y: number) =>
    arenas.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const blocked = new Uint8Array(b.w * b.h);
  for (let i = 0; i < blocked.length; i++) blocked[i] = b.walkable(i % b.w, Math.floor(i / b.w)) ? 0 : 1;
  const cover = b.props.flatMap((prop, at) => {
    const x = Math.floor(prop.x);
    const y = Math.floor(prop.z);
    return prop.solid && inArena(x, y) ? [{ at, x, y }] : [];
  });
  for (const { x, y } of cover) blocked[b.idx(x, y)] = 0;
  for (const { at, x, y } of cover) {
    const i = b.idx(x, y);
    if (!narrowCoverGaps(blocked, b.w, b.h, x, y)) {
      blocked[i] = 1;
      continue;
    }
    const prop = b.props[at];
    if (!prop) continue;
    b.solid[i] = 0;
    b.props[at] = { ...prop, kind: 'rubble', solid: false, breakable: false };
  }
}
