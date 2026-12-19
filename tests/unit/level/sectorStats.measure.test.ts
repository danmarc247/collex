/**
 * Measurement for `growing-sectors` task 1.1. Opt-in (slow): `MEASURE_SECTORS=1 npx vitest run
 * tests/unit/level/sectorStats.measure.test.ts`. Prints, per sector, the median side, floor cells,
 * spawn total and density per 100 floor cells over seeds 1 to 40, and the largest opening pack.
 */
import { describe, test } from 'vitest';
import { buildLevel } from '../../../src/sim/level/index';
import type { SectorTheme } from '../../../src/sim/level/tuning';
import { median, sectorStats } from './sectorStats';

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const SECTORS: { theme: SectorTheme; depth: number }[] = [
  { theme: 'tenement', depth: 0 },
  { theme: 'foundry', depth: 0 },
  ...Array.from({ length: 15 }, (_, d) => ({ theme: 'stacks' as const, depth: d })),
];

describe.skipIf(!process.env.MEASURE_SECTORS)('Sector measurement (growing-sectors 1.1)', () => {
  test('seeds 1 to 40 per sector', () => {
    const rows: string[] = ['sector        side  floor  total  per100  maxOpenPack  minTotal'];
    for (const { theme, depth } of SECTORS) {
      const stats = SEEDS.map((seed) => sectorStats(buildLevel(theme, seed, depth)));
      const name = theme === 'stacks' ? `stacks ${depth}` : theme;
      rows.push(
        [
          name.padEnd(12),
          String(median(stats.map((s) => s.side))).padStart(5),
          String(median(stats.map((s) => s.floor))).padStart(6),
          String(median(stats.map((s) => s.total))).padStart(6),
          median(stats.map((s) => s.per100))
            .toFixed(2)
            .padStart(7),
          String(Math.max(0, ...stats.flatMap((s) => s.openingPacks))).padStart(12),
          String(Math.min(...stats.map((s) => s.total))).padStart(9),
        ].join(' '),
      );
    }
    console.log(rows.join('\n'));
  }, 900_000);
});
