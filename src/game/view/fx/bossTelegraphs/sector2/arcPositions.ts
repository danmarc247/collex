/** Points of an arc or a full ring on the floor. */

export function buildSectorArcRingPositions(
  radius: number,
  y: number,
  startAngle: number,
  endAngle: number,
  segments: number,
): Float32Array {
  const pts = new Float32Array((segments + 1) * 3);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = startAngle + (endAngle - startAngle) * t;
    pts[i * 3] = Math.sin(theta) * radius;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = Math.cos(theta) * radius;
  }
  return pts;
}
