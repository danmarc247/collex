/** Where the hero stands for the jumps to towers and light bars. */
import { hexToWorld, worldToHex } from '../../sim/core';
import { cellIndex, type Level, Tile } from '../../sim/level';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { keepClear } from '../view/level/litter/keepClear';
import { placeBars } from '../view/level/towers/lightBars';
import { TOWER_ROWS } from '../view/level/towers/towerTable';

interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Metres of floor around the hero. */
const ROOM = 2;

function roomy(level: Level, { x, z }: Spot): boolean {
  return [0, 1, 2, 3, 4, 5, 6, 7].every((k) => {
    const at = worldToHex(x + Math.sin((k * Math.PI) / 4) * ROOM, z + Math.cos((k * Math.PI) / 4) * ROOM);
    return level.tiles[cellIndex(level, at.col, at.row)] === Tile.FLOOR;
  });
}

/** The roomy place that scores highest. */
function bestPlace(level: Level, score: (at: Spot) => number): Spot {
  let best: Spot | null = null;
  for (let row = 2; row < level.h - 2; row++)
    for (let col = 2; col < level.w - 2; col++) {
      const at = hexToWorld(col, row);
      if ((!best || score(at) > score(best)) && roomy(level, at)) best = at;
    }
  if (!best) throw Error('No place for the review');
  return best;
}

/** Between the bars before the gate, or at the right-hand rim of the Zone. null for other reviews. */
export function spotAmongTowers(sim: Sim, id: Review['id']): Spot | null {
  if (id !== 'noir-gate' && id !== 'noir-towers') return null;
  const { level } = sim;
  if (id === 'noir-towers') return bestPlace(level, ({ x, z }) => x - z);
  const row = TOWER_ROWS.corroded_noir;
  const bars = row ? placeBars(level, row, keepClear(sim)) : [];
  const n = Math.max(1, bars.length);
  const mid = bars.length
    ? { x: bars.reduce((s, b) => s + b.x, 0) / n, z: bars.reduce((s, b) => s + b.z, 0) / n }
    : level.exit;
  return bestPlace(level, ({ x, z }) => -Math.hypot(x - mid.x, z - mid.z));
}
