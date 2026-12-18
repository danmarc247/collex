import type { NavGrid } from '../sim';

function blocked(nav: NavGrid, cx: number, cz: number): boolean {
  if (cx < 0 || cz < 0 || cx >= nav.w || cz >= nav.h) return true;
  return nav.walk[cz * nav.w + cx] !== 1;
}

/** Pushes a circle out of every blocked cell around it. */
function resolve(nav: NavGrid, pos: { x: number; z: number }, r: number): void {
  for (let pass = 0; pass < 2; pass++) {
    const cx = Math.floor(pos.x);
    const cz = Math.floor(pos.z);
    let moved = false;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bx = cx + dx;
        const bz = cz + dz;
        if (!blocked(nav, bx, bz)) continue;
        const qx = Math.max(bx, Math.min(pos.x, bx + 1));
        const qz = Math.max(bz, Math.min(pos.z, bz + 1));
        const ox = pos.x - qx;
        const oz = pos.z - qz;
        const d2 = ox * ox + oz * oz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-12) {
          const d = Math.sqrt(d2);
          const push = r - d + 1e-6;
          pos.x += (ox / d) * push;
          pos.z += (oz / d) * push;
        } else {
          // Centre inside the box: leave along the shortest axis.
          const left = pos.x - bx;
          const right = bx + 1 - pos.x;
          const up = pos.z - bz;
          const down = bz + 1 - pos.z;
          const m = Math.min(left, right, up, down);
          if (m === left) pos.x = bx - r - 1e-6;
          else if (m === right) pos.x = bx + 1 + r + 1e-6;
          else if (m === up) pos.z = bz - r - 1e-6;
          else pos.z = bz + 1 + r + 1e-6;
        }
        moved = true;
      }
    }
    if (!moved) return;
  }
}

/**
 * Moves a circle by (dx, dz) against the blocked cells of the grid, sliding along walls. Sub-steps keep
 * each move below half the radius so nothing tunnels.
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

/** True when a circle at this point overlaps no blocked cell. */
export function circleFree(nav: NavGrid, x: number, z: number, r: number): boolean {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const z0 = Math.floor(z - r);
  const z1 = Math.floor(z + r);
  for (let cz = z0; cz <= z1; cz++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (!blocked(nav, cx, cz)) continue;
      const qx = Math.max(cx, Math.min(x, cx + 1));
      const qz = Math.max(cz, Math.min(z, cz + 1));
      if ((x - qx) ** 2 + (z - qz) ** 2 < r * r - 1e-9) return false;
    }
  }
  return true;
}
