export interface Point {
  readonly x: number;
  readonly z: number;
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}

/** Which side of the line through a and b the point is on (sign), 0 on the line. */
const side = (p: Point, a: Point, b: Point): number => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);

/** True when the way from p to q passes through the segment from a to b. */
export function crosses(p: Point, q: Point, a: Point, b: Point): boolean {
  return side(p, a, b) * side(q, a, b) < 0 && side(a, p, q) * side(b, p, q) < 0;
}
