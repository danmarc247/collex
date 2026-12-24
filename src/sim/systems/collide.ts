import { freeSteps, terrainRadius } from '../bodyRoom';
import { HEX_DIRS, hexToWorld, pushCircleOutOfHex, worldToHex } from '../hex';
import type { NavGrid } from '../sim';

const tmpHex = { col: 0, row: 0 };
const tmpWorld = { x: 0, z: 0 };
/** `freeSteps` of a cell without a wall beside it. */
const ALL_FREE = 0b111111;

function blocked(nav: NavGrid, col: number, row: number): boolean {
  if (col < 0 || row < 0 || col >= nav.w || row >= nav.h) return true;
  return nav.walk[row * nav.w + col] !== 1;
}

/**
 * Pushes a circle out of every blocked hexagonal cell around it across 4 passes.
 * Uses exact circle-vs-convex-hexagon geometry so entities glide smoothly along 60-degree
 * and 120-degree hex walls without ever getting stuck on corners.
 */
function resolve(nav: NavGrid, pos: { x: number; z: number }, r: number): void {
  for (let pass = 0; pass < 4; pass++) {
    const { col, row } = worldToHex(pos.x, pos.z, tmpHex);
    const inWall = blocked(nav, col, row);
    const free = freeSteps(nav, col, row);
    if (!inWall && free === ALL_FREE) return;
    let moved = false;

    // Check owning hex first (in case of deep penetration).
    if (inWall) {
      const c = hexToWorld(col, row, tmpWorld);
      if (pushCircleOutOfHex(pos, c.x, c.z, r)) moved = true;
    }

    // Check the 6 hex neighbours directly adjacent to the owning hex.
    const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
    for (let d = 0; d < 6; d++) {
      if (free & (1 << d)) continue;
      const pair = dirs[d] as readonly [number, number];
      const c = hexToWorld(col + pair[0], row + pair[1], tmpWorld);
      if (pushCircleOutOfHex(pos, c.x, c.z, r)) moved = true;
    }

    if (!moved) return;
  }
}

/**
 * Moves a circle by (dx, dz) against the blocked hexagons of the grid, sliding smoothly along
 * 60/120-degree walls. Sub-steps keep each move below half the radius so nothing tunnels.
 */
export function moveCircle(
  nav: NavGrid,
  pos: { x: number; z: number },
  dx: number,
  dz: number,
  r: number,
): void {
  const dist = Math.hypot(dx, dz);
  const n = Math.max(1, Math.ceil(dist / (r * 0.5)));
  const sx = dx / n;
  const sz = dz / n;
  for (let i = 0; i < n; i++) {
    pos.x += sx;
    pos.z += sz;
    resolve(nav, pos, r);
  }
}

/** Moves an enemy: against walls and cover it is narrower than its body, see `terrainRadius`. */
export function moveEnemy(
  nav: NavGrid,
  pos: { x: number; z: number },
  dx: number,
  dz: number,
  bodyRadius: number,
): void {
  moveCircle(nav, pos, dx, dz, terrainRadius(bodyRadius));
}

/** True when a circle at this world point overlaps no blocked hex cell. */
export function circleFree(nav: NavGrid, x: number, z: number, r: number): boolean {
  const probe = { x, z };
  const { col, row } = worldToHex(x, z, tmpHex);
  if (blocked(nav, col, row)) {
    const c = hexToWorld(col, row, tmpWorld);
    if (pushCircleOutOfHex(probe, c.x, c.z, r)) return false;
  }
  const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
  for (let d = 0; d < 6; d++) {
    const pair = dirs[d] as readonly [number, number];
    const nc = col + pair[0];
    const nr = row + pair[1];
    if (!blocked(nav, nc, nr)) continue;
    const c = hexToWorld(nc, nr, tmpWorld);
    probe.x = x;
    probe.z = z;
    if (pushCircleOutOfHex(probe, c.x, c.z, r)) return false;
  }
  return true;
}
