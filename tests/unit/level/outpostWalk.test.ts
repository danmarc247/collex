import { expect, test } from 'vitest';
import { HEX_DIRS, HEX_W, worldToHex } from '../../../src/sim/core';
import { buildLevel } from '../../../src/sim/level';
import { buildNav } from '../../../src/sim/world/nav';

test.each([0, 1, 2, 3, 4])('outpost depth %i has a short walk to the gate', (depth) => {
  const level = buildLevel('hub', 7, depth);
  const { w, stations, start } = level;
  const { walk } = buildNav(level);
  const gate = stations.find((s) => s.kind === 'gate');
  if (!gate) throw new Error('Missing gate');
  const target = worldToHex(gate.x, gate.z);
  const queue = [{ ...worldToHex(start.x, start.z), steps: 0 }];
  const seen = new Set<number>();
  for (const { col, row, steps } of queue) {
    const i = row * w + col;
    if (seen.has(i) || walk[i] !== 1) continue;
    seen.add(i);
    if (col === target.col && row === target.row) {
      expect(steps * HEX_W).toBeLessThanOrEqual(32);
      return;
    }
    for (const [x, y] of HEX_DIRS[row & 1] ?? [])
      queue.push({ col: col + x, row: row + y, steps: steps + 1 });
  }
  throw new Error('Unreachable gate');
});
