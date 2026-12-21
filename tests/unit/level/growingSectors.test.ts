/**
 * Growing sectors: one test (at least) per scenario of
 * `openspec/changes/growing-sectors/specs/sector-growth/spec.md`.
 * "Still valid" (300 seeds per theme) lives in `biggerSectors.test.ts`; "A new character survives
 * first contact" is the end-to-end check in `tests/e2e/boot.spec.ts`.
 */
import { describe, expect, test } from 'vitest';
import { buildLevel } from '../../../src/sim/level/index';
import type { SectorTheme } from '../../../src/sim/level/tuning';
import { BUILD_136_DENSITY_PER_100, MAX_SPAWNS, SECTOR_PARAMS } from '../../../src/sim/level/tuning';
import { median, type SectorStats, sectorStats } from './sectorStats';

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const FLOORS = Array.from({ length: 15 }, (_, d) => d);

const sides = new Map<string, [number, number]>();
/** `[w, h]` of one built sector, remembered so seed 7 is generated once per file. */
function sizeOf(theme: SectorTheme, depth = 0, seed = 7): [number, number] {
  const key = `${theme}:${depth}:${seed}`;
  let size = sides.get(key);
  if (!size) {
    const l = buildLevel(theme, seed, depth);
    size = [l.w, l.h];
    sides.set(key, size);
  }
  return size;
}

const cache = new Map<string, SectorStats[]>();
/** Stats of seeds 1 to 40 for one sector (built once per file). */
function statsOf(theme: SectorTheme, depth = 0): SectorStats[] {
  const key = `${theme}:${depth}`;
  let s = cache.get(key);
  if (!s) {
    s = SEEDS.map((seed) => {
      const level = buildLevel(theme, seed, depth);
      sides.set(`${theme}:${depth}:${seed}`, [level.w, level.h]);
      return sectorStats(level);
    });
    cache.set(key, s);
  }
  return s;
}
const medianTotal = (theme: SectorTheme, depth = 0) => median(statsOf(theme, depth).map((s) => s.total));
const medianDensity = (theme: SectorTheme, depth = 0) => median(statsOf(theme, depth).map((s) => s.per100));

describe('Sector side follows progress', () => {
  test('First sector is the smallest: Tenement Row seed 7 is 170 cells a side', () => {
    expect(sizeOf('tenement')).toEqual([170, 170]);
  });

  test('Foundry is larger: Foundry Vaults seed 7 is 180 cells a side', () => {
    expect(sizeOf('foundry')).toEqual([180, 180]);
  });

  test('Stacks stop growing at the cap: floor 0 is 186, every floor from 1 on is 196', () => {
    const widths = FLOORS.map((d) => {
      const [w, h] = sizeOf('stacks', d);
      expect(h).toBe(w);
      return w;
    });
    expect(widths).toEqual([186, ...FLOORS.slice(1).map(() => 196)]);
    expect(Math.max(...widths)).toBeLessThanOrEqual(320);
  });
});

describe('Totals rise with progress', () => {
  test('Three zones in order: medians inside their ranges and rising', () => {
    const ten = medianTotal('tenement');
    const fou = medianTotal('foundry');
    const st0 = medianTotal('stacks', 0);
    expect(ten).toBeGreaterThanOrEqual(420);
    expect(ten).toBeLessThanOrEqual(520);
    expect(fou).toBeGreaterThanOrEqual(490);
    expect(fou).toBeLessThanOrEqual(590);
    expect(st0).toBeGreaterThanOrEqual(520);
    expect(st0).toBeLessThanOrEqual(599);
    expect(ten).toBeLessThan(fou);
    expect(fou).toBeLessThan(st0);
  }, 120_000);

  test('Stacks reach the cap and stay there', () => {
    const medians = FLOORS.map((d) => medianTotal('stacks', d));
    for (let d = 1; d < medians.length; d++) {
      expect(medians[d], `floor ${d}`).toBeGreaterThanOrEqual(medians[d - 1] as number);
      expect(medians[d], `floor ${d} is at the capped side`).toBe(MAX_SPAWNS);
    }
  }, 300_000);

  test('Never more than the cap', () => {
    for (const [key, stats] of cache)
      for (const s of stats) expect(s.total, key).toBeLessThanOrEqual(MAX_SPAWNS);
    for (const theme of ['tenement', 'foundry'] as const)
      for (const s of statsOf(theme)) expect(s.total).toBeLessThanOrEqual(MAX_SPAWNS);
  }, 120_000);
});

describe('Density never falls with depth', () => {
  test('Not thinner than Build 136 (97 % of the theme density, or 600 spawns)', () => {
    const sets: [SectorTheme, number][] = [
      ['tenement', 0],
      ['foundry', 0],
      ['stacks', 0],
      ['stacks', 1],
      ['stacks', 6],
      ['stacks', 12],
    ];
    for (const [theme, depth] of sets)
      statsOf(theme, depth).forEach((s, k) => {
        const kept = s.per100 >= 0.97 * BUILD_136_DENSITY_PER_100[theme] || s.total === MAX_SPAWNS;
        expect(kept, `${theme} d${depth} seed ${k + 1}: ${s.total} / ${s.floor}`).toBe(true);
      });
  }, 120_000);

  test('Deep floors are not thinner (within 8 %)', () => {
    const d1 = medianDensity('stacks', 1);
    const d6 = medianDensity('stacks', 6);
    const d12 = medianDensity('stacks', 12);
    expect(d6).toBeGreaterThanOrEqual(0.92 * d1);
    expect(d12).toBeGreaterThanOrEqual(0.92 * d6);
  }, 120_000);
});

describe('Calm opening', () => {
  test('Opening packs stay small (Tenement Row, seeds 1 to 40)', () => {
    const max = SECTOR_PARAMS.tenement.packSize[1];
    statsOf('tenement').forEach((s, k) => {
      for (const n of s.openingPacks) expect(n, `seed ${k + 1}`).toBeLessThanOrEqual(max);
    });
  }, 120_000);
});
