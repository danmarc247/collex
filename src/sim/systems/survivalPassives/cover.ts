/** Whether the hero stands next to a wall. */
import { HEX_R, HEX_ROW, HEX_W, hexToWorld, pushCircleOutOfHex, worldToHex } from '../../core';
import { type Level, Tile } from '../../level';
import { PASSIVE_DEFS } from './passives.data';

/** Checks whether `(x, z)` is adjacent to a wall tile or an unbroken solid prop within `range` metres. */
export function isNearCover(
  level: Pick<Level, 'w' | 'h' | 'tiles' | 'props'>,
  x: number,
  z: number,
  range: number = PASSIVE_DEFS.reinforced_bulkhead.coverRange,
  brokenProps?: ReadonlySet<number>,
): boolean {
  const r2 = range * range;
  const { col, row } = worldToHex(x, z);
  const span = Math.ceil((range + 2 * HEX_R) / Math.min(HEX_W, HEX_ROW));
  const point = { x, z };
  const centre = { x: 0, z: 0 };
  for (let r = Math.max(0, row - span); r <= Math.min(row + span, level.h - 1); r++) {
    for (let c = Math.max(0, col - span); c <= Math.min(col + span, level.w - 1); c++) {
      if (level.tiles[r * level.w + c] !== Tile.WALL) continue;
      hexToWorld(c, r, centre);
      // A miss leaves point unchanged. On contact we return immediately.
      if (pushCircleOutOfHex(point, centre.x, centre.z, range + 1e-9)) return true;
    }
  }

  for (const [i, prop] of level.props.entries()) {
    if (!prop.solid || brokenProps?.has(i)) continue;
    const distX = prop.x - x;
    const distZ = prop.z - z;
    if (distX * distX + distZ * distZ <= r2) return true;
  }

  return false;
}
