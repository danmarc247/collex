/**
 * Clean Adapter for `labyrinthos@1.1.2` procedural maze & cellular dungeon generation.
 *
 * Isolates `labyrinthos`'s mutable TileMap API behind a pure, deterministic Uint8Array mask
 * (`1 = floor`, `0 = wall`) so `src/sim/level/generate.ts` can compose Labyrinthos mazes,
 * cellular caves, and Metroidvania layouts directly onto our odd-r hexagonal grid.
 */
import labyrinthos from 'labyrinthos';

export type LabyrinthAlgo = 'cellular' | 'backtrack' | 'ellers' | 'metroidvania';

export function generateLabyrinthMask(algo: LabyrinthAlgo, w: number, h: number, seed: number): Uint8Array {
  const map = new labyrinthos.TileMap({ width: w, height: h });
  map.seed(seed);
  map.fill(1);
  if (algo === 'cellular') labyrinthos.mazes.CellularAutomata(map, {});
  else if (algo === 'ellers') labyrinthos.mazes.EllersAlgorithm(map, {});
  else if (algo === 'metroidvania') labyrinthos.mazes.Metroidvania(map, {});
  else labyrinthos.mazes.RecursiveBacktrack(map, {});

  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) {
    // Labyrinthos convention: 0 = open path, non-zero = wall/obstacle.
    out[i] = map.data[i] === 0 ? 1 : 0;
  }
  return out;
}
