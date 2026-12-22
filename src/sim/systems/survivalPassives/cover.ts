/** Whether the hero stands next to a wall. */
import { type Level, Tile } from '../../level';
import { PASSIVE_DEFS } from './passives.data';

/** Checks whether `(x, z)` is adjacent to a wall tile or solid prop within `range` metres. */
export function isNearCover(
  level: Pick<Level, 'w' | 'h' | 'tiles' | 'props'>,
  x: number,
  z: number,
  range: number = PASSIVE_DEFS.reinforced_bulkhead.coverRange,
): boolean {
  const r2 = range * range;
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  const span = Math.ceil(range);

  for (let dz = -span; dz <= span; dz++) {
    const ty = cz + dz;
    if (ty < 0 || ty >= level.h) continue;
    for (let dx = -span; dx <= span; dx++) {
      const tx = cx + dx;
      if (tx < 0 || tx >= level.w) continue;
      const tile = level.tiles[ty * level.w + tx];
      if (tile !== Tile.WALL) continue;
      const nearX = Math.max(tx, Math.min(x, tx + 1));
      const nearZ = Math.max(ty, Math.min(z, ty + 1));
      const distX = x - nearX;
      const distZ = z - nearZ;
      if (distX * distX + distZ * distZ <= r2) return true;
    }
  }

  for (const prop of level.props) {
    if (!prop.solid) continue;
    const distX = prop.x - x;
    const distZ = prop.z - z;
    if (distX * distX + distZ * distZ <= r2) return true;
  }

  return false;
}
