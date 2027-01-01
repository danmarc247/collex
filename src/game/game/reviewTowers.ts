/** Where the hero stands for the jumps to towers and light bars. */
import { hexToWorld, worldToHex } from '../../sim/core';
import { cellIndex, clearOfWalls, type Level, Tile } from '../../sim/level';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { keepClear } from '../view/level/litter/keepClear';
import { resolveTileset } from '../view/level/tilesets';
import { placeBars } from '../view/level/towers/lightBars';
import { placeMass } from '../view/level/towers/placeTowers';
import { floorOf } from '../view/level/towers/sightLine';
import { TOWER_ROWS } from '../view/level/towers/towerTable';

interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Metres of floor around the hero. */
const ROOM = 2;
/** Metres above the ground from which no wall may hide the hero in the play view. */
const SHOWN = 0.3;
/** Metres from the middle of the great mass along each axis. */
const BEFORE = 5;

function roomy(level: Level, { x, z }: Spot): boolean {
  if (!clearOfWalls(level, { x, z }, SHOWN)) return false;
  return [0, 1, 2, 3, 4, 5, 6, 7].every((k) => {
    const at = worldToHex(x + Math.sin((k * Math.PI) / 4) * ROOM, z + Math.cos((k * Math.PI) / 4) * ROOM);
    return level.tiles[cellIndex(level, at.col, at.row)] === Tile.FLOOR;
  });
}

/** The roomy place in plain view that scores highest. */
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

/** Between the bars before the gate, or before the great mass. null for other reviews. */
export function spotAmongTowers(sim: Sim, id: Review['id']): Spot | null {
  if (id !== 'noir-gate' && !id.endsWith('-towers') && id !== 'motion-glint') return null;
  const { level } = sim;
  const row = TOWER_ROWS[resolveTileset(level).id];
  if (id.endsWith('-towers')) {
    const [left, right] = placeMass(level, floorOf(level), row?.mass ?? 0);
    if (!left || !right) return null;
    // The camera looks along -x and -z, so the mass stands in the upper half of the picture.
    const before = { x: (left.x + right.x) / 2 + BEFORE, z: (left.z + right.z) / 2 + BEFORE };
    return bestPlace(level, ({ x, z }) => -Math.hypot(x - before.x, z - before.z));
  }
  const bars = row ? placeBars(level, row, keepClear(sim)) : [];
  const n = Math.max(1, bars.length);
  const mid = bars.length
    ? { x: bars.reduce((s, b) => s + b.x, 0) / n, z: bars.reduce((s, b) => s + b.z, 0) / n }
    : level.exit;
  return bestPlace(level, ({ x, z }) => -Math.hypot(x - mid.x, z - mid.z));
}
