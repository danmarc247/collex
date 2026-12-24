import { hexDistance } from '../../core';

type Cell = [number, number];

/** Per placement pass. The result is scratch space and is overwritten by the next selection. */
export function createPackCellSelector() {
  const distanceTo = hexDistance;
  const nearest: Cell[] = [];
  const distances: number[] = [];
  return (cells: readonly Cell[], cx: number, cy: number, radius: number, size: number): Cell[] => {
    nearest.length = 0;
    if (size === 0) return nearest;
    // Packs occupy only a few cells. Keep the nearest ones ordered instead of sorting the room.
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i] as Cell;
      const y = cell[1];
      if (Math.abs(y - cy) > radius) continue;
      const x = cell[0];
      if (Math.abs(x - cx) > radius) continue;
      const distance = distanceTo(x, y, cx, cy);
      if (distance > radius) continue;
      let slot = nearest.length;
      while (slot > 0) {
        const prev = nearest[slot - 1] as Cell;
        const cmp = distance - (distances[slot - 1] as number) || y - prev[1] || x - prev[0];
        if (cmp >= 0) break;
        if (slot < size) {
          nearest[slot] = prev;
          distances[slot] = distances[slot - 1] as number;
        }
        slot--;
      }
      if (slot < size) {
        nearest[slot] = cell;
        distances[slot] = distance;
      }
    }
    return nearest;
  };
}
