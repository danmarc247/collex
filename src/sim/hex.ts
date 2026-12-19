/**
 * True hexagonal tiling geometry and coordinates (pointy-top hexes, odd-r offset layout).
 *
 * Pure math (no Three.js, no DOM). Shared by simulation (nav, collision, level generation),
 * 3D rendering (hex floor meshes, hex wall prisms, floor mask), and HUD (hex minimap).
 *
 * Grid cell (col, row) is stored at index = row * w + col.
 * Odd rows are shifted +0.5 * HEX_W along +x.
 */

export const SQRT3 = Math.sqrt(3);

/** Circumradius of each hex cell in metres (area ~ 1.00 m^2, matching 1 m world scale). */
export const HEX_R = 0.62;
/** Centre-to-centre horizontal spacing between adjacent hexes in the same row. */
export const HEX_W = SQRT3 * HEX_R;
/** Centre-to-centre vertical spacing between adjacent rows. */
export const HEX_ROW = 1.5 * HEX_R;
/** Distance from hex centre to the midpoint of each flat edge (inner radius). */
export const HEX_APOTHEM = SQRT3 * 0.5 * HEX_R;

/** Precomputed unit-circle corner offsets (dx, dz) for pointy-top hex corners 0..5, clockwise from -30 deg. */
export const HEX_CORNER_X: readonly number[] = [HEX_APOTHEM, HEX_APOTHEM, 0, -HEX_APOTHEM, -HEX_APOTHEM, 0];
export const HEX_CORNER_Z: readonly number[] = [
  -0.5 * HEX_R,
  0.5 * HEX_R,
  HEX_R,
  0.5 * HEX_R,
  -0.5 * HEX_R,
  -HEX_R,
];

/** Outward unit normals (nx, nz) for edges 0..5 (Edge i connects Corner i -> Corner (i+1)%6). */
export const HEX_EDGE_NX: readonly number[] = [1, 0.5, -0.5, -1, -0.5, 0.5];
export const HEX_EDGE_NZ: readonly number[] = [0, SQRT3 * 0.5, SQRT3 * 0.5, 0, -SQRT3 * 0.5, -SQRT3 * 0.5];

/**
 * Odd-r neighbour offsets [dCol, dRow] for edges 0..5 (E, SE, SW, W, NW, NE).
 * Index by `row & 1` (0 = even row, 1 = odd row).
 */
export const HEX_DIRS: readonly (readonly (readonly [number, number])[])[] = [
  // Even rows (row & 1 === 0)
  [
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
  ],
  // Odd rows (row & 1 === 1)
  [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
  ],
];

/** World-space centre (x, z) of hex cell (col, row). */
export function hexToWorld(
  col: number,
  row: number,
  out?: { x: number; z: number },
): { x: number; z: number } {
  const x = (col + (row & 1) * 0.5 + 0.5) * HEX_W;
  const z = (row + 0.5) * HEX_ROW;
  if (out) {
    out.x = x;
    out.z = z;
    return out;
  }
  return { x, z };
}

/** Exact world-space bounding box of a w x h hex grid (in metres). */
export function hexWorldBounds(w: number, h: number): { worldW: number; worldH: number } {
  return {
    worldW: (w + 0.5) * HEX_W,
    worldH: h * HEX_ROW + 0.5 * HEX_R,
  };
}

/** Exact hex cell (col, row) containing world point (x, z) via axial cube rounding. */
export function worldToHex(
  x: number,
  z: number,
  out?: { col: number; row: number },
): { col: number; row: number } {
  const px = x - 0.5 * HEX_W;
  const pz = z - 0.5 * HEX_ROW;
  const rf = pz / HEX_ROW;
  const qf = px / HEX_W - rf * 0.5;
  const sf = -qf - rf;
  let rq = Math.round(qf);
  let rr = Math.round(rf);
  const rs = Math.round(sf);
  const dq = Math.abs(rq - qf);
  const dr = Math.abs(rr - rf);
  const ds = Math.abs(rs - sf);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  const col = (rq + ((rr - (rr & 1)) >> 1)) | 0;
  const row = rr | 0;
  if (out) {
    out.col = col;
    out.row = row;
    return out;
  }
  return { col, row };
}

/** Exact hex step distance between two offset cells. */
export function hexDistance(c1: number, r1: number, c2: number, r2: number): number {
  const q1 = c1 - ((r1 - (r1 & 1)) >> 1);
  const q2 = c2 - ((r2 - (r2 & 1)) >> 1);
  const dq = q1 - q2;
  const dr = r1 - r2;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) * 0.5;
}

/**
 * Closest point on the 6-sided pointy-top hexagon centred at (hx, hz) to point (px, pz).
 * If (px, pz) is inside the hexagon, returns inside = true and the shortest push vector out.
 */
export function pushCircleOutOfHex(
  pos: { x: number; z: number },
  hx: number,
  hz: number,
  radius: number,
): boolean {
  const lx = pos.x - hx;
  const lz = pos.z - hz;
  // Quick bounding-circle reject.
  const maxD = HEX_R + radius;
  if (lx * lx + lz * lz >= maxD * maxD) return false;

  // Test the 6 edge half-spaces: signed distance > 0 means outside that face.
  let maxDist = Number.NEGATIVE_INFINITY;
  let bestEdge = 0;
  for (let i = 0; i < 6; i++) {
    const nx = HEX_EDGE_NX[i] as number;
    const nz = HEX_EDGE_NZ[i] as number;
    const sd = lx * nx + lz * nz - HEX_APOTHEM;
    if (sd > maxDist) {
      maxDist = sd;
      bestEdge = i;
    }
  }
  if (maxDist >= radius) return false;

  // Inside the hexagon: push out along the nearest face normal.
  if (maxDist <= 0) {
    const nx = HEX_EDGE_NX[bestEdge] as number;
    const nz = HEX_EDGE_NZ[bestEdge] as number;
    const push = radius - maxDist + 1e-5;
    pos.x += nx * push;
    pos.z += nz * push;
    return true;
  }

  // Outside the hexagon: find exact closest point on the 6 boundary edges (handles corners smoothly!).
  let bestD2 = radius * radius;
  let bestOx = 0;
  let bestOz = 0;
  let hit = false;
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    const ax = HEX_CORNER_X[i] as number;
    const az = HEX_CORNER_Z[i] as number;
    const bx = HEX_CORNER_X[j] as number;
    const bz = HEX_CORNER_Z[j] as number;
    const ex = bx - ax;
    const ez = bz - az;
    const e2 = ex * ex + ez * ez;
    const t = Math.max(0, Math.min(1, ((lx - ax) * ex + (lz - az) * ez) / e2));
    const qx = ax + ex * t;
    const qz = az + ez * t;
    const ox = lx - qx;
    const oz = lz - qz;
    const d2 = ox * ox + oz * oz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestOx = ox;
      bestOz = oz;
      hit = true;
    }
  }
  if (!hit) return false;
  const d = Math.sqrt(bestD2);
  if (d > 1e-9) {
    const push = radius - d + 1e-5;
    pos.x += (bestOx / d) * push;
    pos.z += (bestOz / d) * push;
  } else {
    const nx = HEX_EDGE_NX[bestEdge] as number;
    const nz = HEX_EDGE_NZ[bestEdge] as number;
    pos.x += nx * (radius + 1e-5);
    pos.z += nz * (radius + 1e-5);
  }
  return true;
}
