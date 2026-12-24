/** Units and differences of angles in radians. */

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

/** Wraps an angle in radians into [-PI, PI). */
export function normalizeAngleRad(angleRad: number): number {
  let a = (angleRad + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

/** Shortest signed way from `b` to `a`, in [-PI, PI]. */
export function angleDiff(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return d;
}
