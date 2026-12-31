import { HEX_APOTHEM, HEX_R, HEX_ROW, HEX_W, SQRT3 } from '../../../sim/core';
import { type Level, Tile } from '../../../sim/level';

// Separating axes for the sight segment and a pointy hexagon. Positive values
// are gaps. Project onto three wall normals and the screen's horizontal axis.
function gap(start: number, end: number): number {
  return Math.max(Math.min(start, end), -Math.max(start, end)) - HEX_APOTHEM;
}

export function obstruction(
  level: Level,
  x: number,
  z: number,
  ux: number,
  uz: number,
  length: number,
): number {
  if (length <= 0) return 0;
  const dx = ux * length,
    dz = uz * length;
  const width = Math.max(Math.abs(ux) * HEX_R, Math.abs(uz) * HEX_APOTHEM + (Math.abs(ux) * HEX_R) / 2);
  const reach = HEX_R + 0.4;
  const first = Math.max(0, Math.ceil((z + Math.min(0, dz) - reach) / HEX_ROW - 0.5));
  const last = Math.min(level.h - 1, Math.floor((z + Math.max(0, dz) + reach) / HEX_ROW - 0.5));
  let nearest = 0.4;
  for (let row = first; row <= last; row++) {
    const offset = (row & 1) * 0.5 + 0.5;
    const left = Math.max(0, Math.ceil((x + Math.min(0, dx) - reach) / HEX_W - offset));
    const right = Math.min(level.w - 1, Math.floor((x + Math.max(0, dx) + reach) / HEX_W - offset));
    const b = (row + 0.5) * HEX_ROW - z;
    for (let col = left; col <= right; col++) {
      if (level.tiles[row * level.w + col] === Tile.FLOOR) continue;
      const a = (col + offset) * HEX_W - x;
      const side = Math.abs(a * uz - b * ux) - width;
      if (side >= nearest) continue;
      const distance = Math.max(
        side,
        gap(a, a - dx),
        gap((a + b * SQRT3) / 2, (a - dx + (b - dz) * SQRT3) / 2),
        gap((a - b * SQRT3) / 2, (a - dx - (b - dz) * SQRT3) / 2),
        -(a * ux + b * uz),
      );
      nearest = Math.min(nearest, distance);
      if (nearest <= 0.1) return 1;
    }
  }
  // Fade across the silhouette as a corner approaches the centre line.
  const t = (0.4 - nearest) / 0.3;
  return t * t * (3 - 2 * t);
}
