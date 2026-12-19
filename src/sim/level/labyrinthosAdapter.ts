/**
 * Adapter for `labyrinthos@1.1.2` maze and cellular-automata generation.
 *
 * Isolates Labyrinthos's mutable TileMap behind a pure Uint8Array mask (`1 = floor`, `0 = rock`).
 * Determinism: every algorithm offered here draws only from `TileMap.random()`, a Mersenne Twister
 * that `map.seed(seed)` re-initialises, so the mask is fully determined by `seed`. Labyrinthos's
 * `Metroidvania`, `TremauxsAlgorithm` and the noise helpers call the global RNG and are therefore
 * deliberately not offered.
 *
 * Grid mapping: mask index `y * w + x` is the odd-r hex cell (col x, row y). Square 4-neighbours
 * (x, y +- 1) and (x +- 1, y) are always hex neighbours in odd-r, so square connectivity carries over.
 */
import labyrinthos from 'labyrinthos';
import { markUsed } from '../usage';

export type LabyrinthAlgo = 'cellular' | 'backtrack' | 'ellers';

export interface CellularOptions {
  /** Initial rock chance per cell (Labyrinthos `wallChance`). */
  wallChance?: number;
  /** Rock neighbours (of 8, out of bounds counts as rock) that make a cell rock. */
  neighborThreshold?: number;
  iterations?: number;
}

export function generateLabyrinthMask(
  algo: LabyrinthAlgo,
  w: number,
  h: number,
  seed: number,
  options: CellularOptions = {},
): Uint8Array {
  markUsed('labyrinthos');
  const map = new labyrinthos.TileMap({ width: w, height: h });
  map.seed(seed >>> 0);
  map.fill(1);
  // Labyrinthos tile conventions differ per algorithm: CellularAutomata and Eller's write
  // floor = 1 / wall = 0, RecursiveBacktrack writes open path = 0 over a filled map.
  let floorIsOne: boolean;
  if (algo === 'cellular') {
    labyrinthos.mazes.CellularAutomata(map, { ...options });
    floorIsOne = true;
  } else if (algo === 'ellers') {
    labyrinthos.mazes.EllersAlgorithm(map, {});
    floorIsOne = true;
  } else {
    labyrinthos.mazes.RecursiveBacktrack(map, {});
    floorIsOne = false;
  }

  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) {
    const open = floorIsOne ? map.data[i] !== 0 : map.data[i] === 0;
    out[i] = open ? 1 : 0;
  }
  return out;
}
