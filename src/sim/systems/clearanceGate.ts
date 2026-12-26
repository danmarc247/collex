import { HEX_DIRS, hexToWorld } from '../core';
import { cellAt } from '../world/nav';
import { Position } from '../world/traits';
import { emit, type SimInternal } from './internal';

/** Pick the most open pad four steps away. A short flood keeps it on this side of walls. */
export function openClearanceGate(sim: SimInternal) {
  const { level, nav } = sim;
  const p = sim.player?.get(Position);
  const station = level.stations.find((s) => s.kind === 'exit');
  if (p && station) {
    const start = cellAt(nav, p.x, p.z);
    const queue = [start],
      seen = new Set(queue);
    let best = start,
      score = -1;
    for (let depth = 0, head = 0; depth <= 4 && head < queue.length; depth++) {
      const end = queue.length;
      while (head < end) {
        const cell = queue[head++] as number;
        const row = Math.floor(cell / nav.w);
        let free = 0;
        for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
          const next = cell + dr * nav.w + dc;
          if (!nav.walk[next]) continue;
          free++;
          if (!seen.has(next)) {
            seen.add(next);
            queue.push(next);
          }
        }
        const value = depth * 2 + free;
        if (nav.walk[cell] && value > score) {
          best = cell;
          score = value;
        }
      }
    }
    if (score >= 0) {
      const point = hexToWorld(best % nav.w, Math.floor(best / nav.w));
      Object.assign(level.exit, point);
      Object.assign(station, point);
    }
  }
  emit(sim, { type: 'exitOpen', ...level.exit });
}
