import type { Rng } from '../core';

type Cell = [number, number];

/** Split row-major cells at doors, corners and changes of wall direction. */
export function wallRuns(cells: Cell[], face: (x: number, y: number) => number) {
  const lines = new Map<string, Cell[][]>();
  for (const cell of cells) {
    const [x, y] = cell;
    const dir = face(x, y),
      horizontal = dir % 2 === 0;
    const key = `${dir}:${horizontal ? y : x}`;
    const runs = lines.get(key) ?? [];
    const previous = runs.at(-1)?.at(-1);
    if (!previous || Math.abs(x - previous[0]) + Math.abs(y - previous[1]) !== 1) runs.push([]);
    runs.at(-1)?.push(cell);
    lines.set(key, runs);
  }
  return [...lines.values()].flat();
}

/** Divide a total into bounded random parts without stranding a one-cell bank. */
function partition(n: number, parts: number, min: number, max: number, rng: Rng) {
  const values: number[] = [];
  for (let left = parts - 1; left >= 0; left--) {
    const part = rng.int(Math.max(min, n - left * max), Math.min(max, n - left * min));
    values.push(part);
    n -= part;
  }
  return values;
}

/** Choose a feasible bank count and leave excess space at the ends on sparse walls. */
export function bankOrder(length: number, count: number, rng: Rng) {
  if (count <= 0) return [];
  if (count === 1) return [rng.int(0, length - 1)];
  const low = Math.max(
    Math.ceil(count / 5),
    Math.min(Math.floor(count / 2), Math.floor((length - count) / 6)),
  );
  const high = Math.min(Math.floor(count / 2), Math.floor((length - count) / 2) + 1);
  if (low > high) return Array.from({ length: count }, (_, i) => i);
  const banks = rng.int(low, high);
  const sizes = partition(count, banks, 2, 5, rng);
  const spaces = partition(Math.min(length - count, (banks + 1) * 6), banks + 1, 0, 6, rng);
  const middleTotal = Math.min(
    (banks - 1) * 6,
    Math.max((banks - 1) * 2, length - count - (spaces[0] ?? 0) - (spaces.at(-1) ?? 0)),
  );
  const gaps = partition(middleTotal, banks - 1, 2, 6, rng);
  const extra = length - count - middleTotal;
  let pos = rng.int(Math.min(6, Math.max(0, extra - 6)), Math.min(6, extra));
  // At the dense threshold rounding can leave more than twelve empty end cells.
  // Share the excess across both ends, then the interior, without another RNG draw.
  if (length >= 16 && count >= Math.round(length * 0.2) && extra - pos > 8) {
    pos = Math.min(8, extra - 8);
    let excess = extra - pos - 8;
    for (let i = 0; i < gaps.length && excess > 0; i++) {
      const gap = gaps[i] ?? 0;
      const add = Math.min(excess, 8 - gap);
      gaps[i] = gap + add;
      excess -= add;
    }
  }
  const result: number[] = [];
  for (const [i, n] of sizes.entries()) {
    for (let j = 0; j < n; j++) result.push(pos++);
    pos += gaps[i] ?? 0;
  }
  return result;
}

/** Try banks first. Rejections may use the remaining cells to meet the room target. */
export function wallOrder(runs: Cell[][], count: number, rng: Rng) {
  const total = runs.reduce((n, r) => n + r.length, 0);
  const chosen: Cell[] = [],
    remaining: Cell[] = [];
  let covered = 0;
  for (const run of rng.shuffle(runs)) {
    covered += run.length;
    const target = Math.round((covered * count) / total) - chosen.length;
    const indices = new Set(bankOrder(run.length, target, rng));
    for (const [i, cell] of run.entries()) (indices.has(i) ? chosen : remaining).push(cell);
  }
  return [...chosen, ...rng.shuffle(remaining)];
}
