import { HEX_CORNER_X, HEX_CORNER_Z, hexToWorld, worldToHex } from '../../../sim/core';
import type { FogLayer } from './staticLayer';

export type RoutePoints = readonly { x: number; z: number }[];

/** Clip the entire stroke, including its half-pixel edges, to revealed floor hexes. */
export function drawRoute(
  ctx: CanvasRenderingContext2D,
  points: RoutePoints,
  fog: Pick<FogLayer, 'isRevealed' | 'isFloor'>,
  project: (x: number, z: number) => { x: number; y: number },
  color: string,
  reduced: boolean,
) {
  if (points.length < 2) return;
  const clip = new Path2D();
  const line = new Path2D();
  let lastCol = -1,
    lastRow = -1;
  let visible = false;
  for (const [i, b] of points.entries()) {
    const pixel = project(b.x, b.z);
    const a = points[i - 1];
    if (!a) {
      line.moveTo(pixel.x, pixel.y);
      continue;
    }
    line.lineTo(pixel.x, pixel.y);
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.279));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const { col, row } = worldToHex(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
      if (col === lastCol && row === lastRow) continue;
      lastCol = col;
      lastRow = row;
      if (!fog.isRevealed(col, row) || !fog.isFloor(col, row)) continue;
      visible = true;
      const centre = hexToWorld(col, row);
      for (let j = 0; j < 6; j++) {
        const p = project(centre.x + (HEX_CORNER_X[j] as number), centre.z + (HEX_CORNER_Z[j] as number));
        if (j === 0) clip.moveTo(p.x, p.y);
        else clip.lineTo(p.x, p.y);
      }
      clip.closePath();
    }
  }
  if (!visible) return;
  ctx.save();
  ctx.clip(clip);
  ctx.lineWidth = 1;
  ctx.strokeStyle = color;
  ctx.setLineDash([4, 3]);
  ctx.lineDashOffset = reduced ? 0 : -(performance.now() / 100) % 7;
  ctx.stroke(line);
  ctx.restore();
}
