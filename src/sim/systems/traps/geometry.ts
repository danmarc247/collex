import { clamp } from '../internal';

export const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;

export function normalizeDir(dx: number, dz: number): { x: number; z: number } {
  const len = Math.hypot(dx, dz);
  if (len <= 1e-8) return { x: 0, z: 1 };
  return { x: dx / len, z: dz / len };
}

/** Ray-vs-circle intersection distance t >= 0, or null when no intersection. */
export function rayCircleIntersect(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  r: number,
): number | null {
  const fx = ox - cx;
  const fz = oz - cz;
  const b = fx * dx + fz * dz;
  const c = fx * fx + fz * fz - r * r;
  if (c <= 0) return 0;
  if (b > 0) return null;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return Math.max(t, 0);
}

/** Ray-vs-AABB intersection distance t >= 0, or null when no intersection. */
export function rayAabbIntersect(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
): number | null {
  let tmin = 0;
  let tmax = Number.POSITIVE_INFINITY;

  if (Math.abs(dx) <= 1e-9) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - ox) * invD;
    let t2 = (maxX - ox) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) <= 1e-9) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - oz) * invD;
    let t2 = (maxZ - oz) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin;
}

/** Squared distance from point (px, pz) to segment (ax, az)-(bx, bz). */
export function pointToSegmentDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-12) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / lenSq, 0, 1);
  const projX = ax + t * vx;
  const projZ = az + t * vz;
  const dx = px - projX;
  const dz = pz - projZ;
  return dx * dx + dz * dz;
}

function orient2d(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
}

function onSegment(ax: number, az: number, bx: number, bz: number, px: number, pz: number): boolean {
  return (
    px >= Math.min(ax, bx) - 1e-9 &&
    px <= Math.max(ax, bx) + 1e-9 &&
    pz >= Math.min(az, bz) - 1e-9 &&
    pz <= Math.max(az, bz) + 1e-9
  );
}

/** True when 2D segments AB and CD intersect (including endpoints and collinear overlap). */
export function segmentsIntersect(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number,
): boolean {
  const o1 = orient2d(ax, az, bx, bz, cx, cz);
  const o2 = orient2d(ax, az, bx, bz, dx, dz);
  const o3 = orient2d(cx, cz, dx, dz, ax, az);
  const o4 = orient2d(cx, cz, dx, dz, bx, bz);

  if (
    ((o1 > 1e-9 && o2 < -1e-9) || (o1 < -1e-9 && o2 > 1e-9)) &&
    ((o3 > 1e-9 && o4 < -1e-9) || (o3 < -1e-9 && o4 > 1e-9))
  ) {
    return true;
  }
  if (Math.abs(o1) <= 1e-9 && onSegment(ax, az, bx, bz, cx, cz)) return true;
  if (Math.abs(o2) <= 1e-9 && onSegment(ax, az, bx, bz, dx, dz)) return true;
  if (Math.abs(o3) <= 1e-9 && onSegment(cx, cz, dx, dz, ax, az)) return true;
  if (Math.abs(o4) <= 1e-9 && onSegment(cx, cz, dx, dz, bx, bz)) return true;
  return false;
}
