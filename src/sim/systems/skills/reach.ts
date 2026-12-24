/** How far a skill gets before a wall. */
import { Tile } from '../../level';
import { cellAt } from '../../world/nav';
import type { SimInternal } from '../internal';

export function maxWallFreeRange(
  sim: SimInternal,
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxRange: number,
): number {
  const steps = Math.max(1, Math.ceil(maxRange / 0.25));
  for (let i = 1; i <= steps; i++) {
    const d = (maxRange * i) / steps;
    const c = cellAt(sim.nav, ox + dx * d, oz + dz * d);
    if (c < 0 || sim.level.tiles[c] === Tile.WALL) {
      return (maxRange * (i - 1)) / steps;
    }
  }
  return maxRange;
}
