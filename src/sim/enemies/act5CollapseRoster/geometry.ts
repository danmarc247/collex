/** Angle, distance and rounding helpers of the Act V mechanics. */

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

/** Wraps an angle in radians into [-PI, PI]. */
export function normalizeAngleRad(angleRad: number): number {
  let a = (angleRad + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

export function round4(value: number): number {
  return Number(value.toFixed(4));
}

export function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-9) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}
