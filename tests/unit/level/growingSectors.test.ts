/**
 * Growing sectors: one test (at least) per scenario of
 * `openspec/changes/archive/2026-12-23-growing-sectors/specs/sector-growth/spec.md`.
 * "Still valid" (300 seeds per theme) lives in `biggerSectors.test.ts`; "A new character survives
 * first contact" is the end-to-end check in `tests/e2e/boot.spec.ts`.
 */

import { describe, expect, test } from 'vitest';
import type { SectorTheme } from '../../../src/shared/worldVocab';
import { buildLevel } from '../../../src/sim/level/index';

import { BUILD_136_DENSITY_PER_100, MAX_SPAWNS, SECTOR_PARAMS } from '../../../src/sim/level/tuning';
import { median, type SectorStats, sectorStats } from './sectorStats';

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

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

describe('Sector side follows progress', () => {
  test('First sector is the smallest: Tenement Row seed 7 is 82 cells a side', () => {
    expect(sizeOf('tenement')).toEqual([82, 82]);
  });

  test('Foundry is larger: Foundry Vaults seed 7 is 84 cells a side', () => {
    expect(sizeOf('foundry')).toEqual([84, 84]);
  });

  test('The Stacks have one size: 108 cells a side', () => {
    expect(sizeOf('stacks', 1)).toEqual([108, 108]);
  });
});

describe('Totals rise with progress', () => {
  test('Three zones in order: medians inside their ranges and rising', () => {
    const ten = medianTotal('tenement');
    const fou = medianTotal('foundry');
    const sta = medianTotal('stacks', 1);
    expect(ten).toBeGreaterThanOrEqual(165);
    expect(ten).toBeLessThanOrEqual(185);
    expect(fou).toBeGreaterThanOrEqual(180);
    expect(fou).toBeLessThanOrEqual(200);
    expect(sta).toBeGreaterThanOrEqual(240);
    expect(sta).toBeLessThanOrEqual(320);
    expect(ten).toBeLessThan(fou);
    expect(fou).toBeLessThan(sta);
  }, 120_000);

  test('Never more than the cap', () => {
    for (const [key, stats] of cache)
      for (const s of stats) expect(s.total, key).toBeLessThanOrEqual(MAX_SPAWNS);
    for (const theme of ['tenement', 'foundry'] as const)
      for (const s of statsOf(theme)) expect(s.total).toBeLessThanOrEqual(MAX_SPAWNS);
  }, 120_000);
});

describe('Density of the Debug floor', () => {
  test('Not thinner than Build 136 (97 % of the theme density, or 600 spawns)', () => {
    const sets: [SectorTheme, number][] = [['stacks', 1]];
    for (const [theme, depth] of sets)
      statsOf(theme, depth).forEach((s, k) => {
        const kept = s.per100 >= 0.97 * BUILD_136_DENSITY_PER_100[theme] || s.total === MAX_SPAWNS;
        expect(kept, `${theme} d${depth} seed ${k + 1}: ${s.total} / ${s.floor}`).toBe(true);
      });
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
