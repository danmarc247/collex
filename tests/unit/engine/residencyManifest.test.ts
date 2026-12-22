import { statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { ANIMS, CHARACTERS, SURFACES } from '../../../src/engine/assets/manifest';
import {
  BOOT_CRITICAL_BUDGET_BYTES,
  buildSectorResidencyManifest,
  computeResidencyProgress,
  LEVEL_DOWNLOAD_BUDGET_BYTES,
  type ResidencyManifestEntry,
  summarizeResidencyManifest,
} from '../../../src/engine/assets/residencyManifest';
import { type AssetTier, createAssetStreamQueue } from '../../../src/engine/assets/streamQueue';
import type { SectorId } from '../../../src/engine/sectors/types';

const ALL_SECTORS: readonly SectorId[] = [1, 2, 3, 4, 5];
const ALL_TIERS: readonly AssetTier[] = ['boot', 'critical', 'near', 'far'];

describe('residencyManifest budget constants', () => {
  test('match GAME.md Quality Bar download limits (5 MB boot+critical, 25 MB per level)', () => {
    expect(BOOT_CRITICAL_BUDGET_BYTES).toBe(5 * 1024 * 1024);
    expect(LEVEL_DOWNLOAD_BUDGET_BYTES).toBe(25 * 1024 * 1024);
  });
});

describe('buildSectorResidencyManifest', () => {
  test('every declared byte count matches the shipped files, including all three surface maps', () => {
    const surfaces = new Map(Object.values(SURFACES).map((s) => [s.color, s]));
    for (const sector of ALL_SECTORS) {
      for (const entry of buildSectorResidencyManifest(sector)) {
        const surface = surfaces.get(entry.path);
        const files = surface ? [surface.color, surface.normal, surface.orm] : [entry.path];
        const bytes = files.reduce((total, file) => total + statSync(`public/${file}`).size, 0);
        expect.soft(entry.byteSize, entry.path).toBe(bytes);
      }
    }
  });
  test('builds deterministic 4-tier manifests with unique entries and valid byte sizes for all 5 Sectors', () => {
    for (const sectorId of ALL_SECTORS) {
      const first = buildSectorResidencyManifest(sectorId);
      const second = buildSectorResidencyManifest(sectorId);

      expect(first).toEqual(second);
      expect(first.length).toBeGreaterThan(0);

      const seenIds = new Set<string>();
      const seenPaths = new Set<string>();
      const tiersSeen = new Set<AssetTier>();
      const kindsSeen = new Set<ResidencyManifestEntry['kind']>();

      for (const entry of first) {
        expect(seenIds.has(entry.id)).toBe(false);
        seenIds.add(entry.id);

        expect(seenPaths.has(entry.path)).toBe(false);
        seenPaths.add(entry.path);

        expect(Number.isInteger(entry.byteSize)).toBe(true);
        expect(entry.byteSize).toBeGreaterThan(0);

        tiersSeen.add(entry.tier);
        kindsSeen.add(entry.kind);

        if (entry.tier === 'boot') {
          expect(entry.scope).toBe('core');
        } else {
          expect(entry.scope === 'core' || entry.scope === `sector-${sectorId}`).toBe(true);
        }
      }

      for (const tier of ALL_TIERS) {
        expect(tiersSeen.has(tier)).toBe(true);
      }
      expect(kindsSeen).toEqual(new Set(['texture', 'model', 'story']));
    }
  });

  test('uses real byte sizes from SURFACES, CHARACTERS, and ANIMS in manifest.ts', () => {
    const manifest1 = buildSectorResidencyManifest(1);
    const byId = new Map(manifest1.map((entry) => [entry.id, entry]));

    expect(byId.get('boot:model:auditor')?.byteSize).toBe(CHARACTERS.auditor.bytes);
    expect(byId.get('boot:model:anim_medium')?.byteSize).toBe(ANIMS.medium?.bytes);
    expect(byId.get('boot:texture:concrete_wall')?.byteSize).toBe(SURFACES.concrete_wall.bytes);
    expect(byId.get('boot:texture:rust')?.byteSize).toBe(SURFACES.rust.bytes);
    expect(byId.get('critical:texture:ph_extra_clean_asphalt')?.byteSize).toBe(
      SURFACES.ph_extra_clean_asphalt.bytes,
    );
    expect(byId.get('critical:model:standin')?.byteSize).toBe(CHARACTERS.standin.bytes);
    expect(byId.get('near:texture:ph_painted_concrete')?.byteSize).toBe(SURFACES.ph_painted_concrete.bytes);
  });

  test('includes wet_room_finale boss (boss_06_pale_sovereign) only in Sector 5 far tier', () => {
    for (const id of ALL_SECTORS) {
      const entries = buildSectorResidencyManifest(id);
      const paleSovereign = entries.find((entry) => entry.id === 'far:model:boss_06_pale_sovereign');
      if (id === 5) {
        expect(paleSovereign).toBeDefined();
        expect(paleSovereign?.tier).toBe('far');
      } else {
        expect(paleSovereign).toBeUndefined();
      }
    }
  });

  test('throws RangeError for invalid sector IDs', () => {
    expect(() => buildSectorResidencyManifest(0 as SectorId)).toThrow(RangeError);
    expect(() => buildSectorResidencyManifest(6 as SectorId)).toThrow(RangeError);
  });
});

describe('summarizeResidencyManifest', () => {
  test('verifies all 5 Sectors stay strictly within 5 MB boot+critical and 25 MB level budgets', () => {
    for (const sectorId of ALL_SECTORS) {
      const entries = buildSectorResidencyManifest(sectorId);
      const summary = summarizeResidencyManifest(entries);

      expect(summary.bootAndCriticalWithinBudget).toBe(true);
      expect(summary.totalWithinLevelBudget).toBe(true);

      const expectedTotal =
        summary.bytesByTier.boot +
        summary.bytesByTier.critical +
        summary.bytesByTier.near +
        summary.bytesByTier.far;
      expect(summary.totalBytes).toBe(expectedTotal);

      expect(summary.bytesByTier.boot + summary.bytesByTier.critical).toBeLessThanOrEqual(
        BOOT_CRITICAL_BUDGET_BYTES,
      );
      expect(summary.totalBytes).toBeLessThanOrEqual(LEVEL_DOWNLOAD_BUDGET_BYTES);

      const expectedCount =
        summary.countByTier.boot +
        summary.countByTier.critical +
        summary.countByTier.near +
        summary.countByTier.far;
      expect(expectedCount).toBe(entries.length);
    }
  });

  test('enforces exact budget boundaries for boot+critical and total level download', () => {
    const makeEntry = (id: string, tier: AssetTier, byteSize: number): ResidencyManifestEntry => ({
      id,
      path: `assets/${id}.bin`,
      tier,
      scope: tier === 'boot' ? 'core' : 'sector-1',
      byteSize,
      kind: 'model',
    });

    const exactBootCrit = summarizeResidencyManifest([
      makeEntry('b', 'boot', 2 * 1024 * 1024),
      makeEntry('c', 'critical', 3 * 1024 * 1024),
    ]);
    expect(exactBootCrit.bootAndCriticalWithinBudget).toBe(true);
    expect(exactBootCrit.totalWithinLevelBudget).toBe(true);

    const overBootCrit = summarizeResidencyManifest([
      makeEntry('b', 'boot', 2 * 1024 * 1024),
      makeEntry('c', 'critical', 3 * 1024 * 1024 + 1),
    ]);
    expect(overBootCrit.bootAndCriticalWithinBudget).toBe(false);
    expect(overBootCrit.totalWithinLevelBudget).toBe(true);

    const exactLevel = summarizeResidencyManifest([
      makeEntry('b', 'boot', 1 * 1024 * 1024),
      makeEntry('n', 'near', 24 * 1024 * 1024),
    ]);
    expect(exactLevel.bootAndCriticalWithinBudget).toBe(true);
    expect(exactLevel.totalWithinLevelBudget).toBe(true);

    const overLevel = summarizeResidencyManifest([
      makeEntry('b', 'boot', 1 * 1024 * 1024),
      makeEntry('n', 'near', 24 * 1024 * 1024 + 1),
    ]);
    expect(overLevel.bootAndCriticalWithinBudget).toBe(true);
    expect(overLevel.totalWithinLevelBudget).toBe(false);
  });

  test('handles empty manifests and sanitizes non-finite or negative byte sizes', () => {
    const emptySummary = summarizeResidencyManifest([]);
    expect(emptySummary).toEqual({
      totalBytes: 0,
      bytesByTier: { boot: 0, critical: 0, near: 0, far: 0 },
      countByTier: { boot: 0, critical: 0, near: 0, far: 0 },
      bootAndCriticalWithinBudget: true,
      totalWithinLevelBudget: true,
    });

    const dirtySummary = summarizeResidencyManifest([
      {
        id: 'neg',
        path: 'a',
        tier: 'boot',
        scope: 'core',
        byteSize: -500,
        kind: 'model',
      },
      {
        id: 'nan',
        path: 'b',
        tier: 'near',
        scope: 'sector-1',
        byteSize: Number.NaN,
        kind: 'texture',
      },
      {
        id: 'ok',
        path: 'c',
        tier: 'far',
        scope: 'sector-1',
        byteSize: 1024,
        kind: 'story',
      },
    ]);
    expect(dirtySummary.totalBytes).toBe(1024);
    expect(dirtySummary.bytesByTier).toEqual({ boot: 0, critical: 0, near: 0, far: 1024 });
    expect(dirtySummary.countByTier).toEqual({ boot: 1, critical: 0, near: 1, far: 1 });
  });
});

describe('computeResidencyProgress & streamQueue integration', () => {
  test('computes exact loadedBytes / totalBytes progress matching streamQueue.getProgress()', () => {
    const entries = buildSectorResidencyManifest(1);
    const summary = summarizeResidencyManifest(entries);

    expect(computeResidencyProgress(entries, [])).toEqual({
      loadedBytes: 0,
      totalBytes: summary.totalBytes,
      ratio: 0,
    });

    const bootAndCriticalIds = entries
      .filter((entry) => entry.tier === 'boot' || entry.tier === 'critical')
      .map((entry) => entry.id);

    const expectedBootCritBytes = summary.bytesByTier.boot + summary.bytesByTier.critical;
    const partial = computeResidencyProgress(entries, bootAndCriticalIds);
    expect(partial.loadedBytes).toBe(expectedBootCritBytes);
    expect(partial.totalBytes).toBe(summary.totalBytes);
    expect(partial.ratio).toBeCloseTo(expectedBootCritBytes / summary.totalBytes, 10);

    // Cross-check against createAssetStreamQueue
    let nowMs = 0;
    const queue = createAssetStreamQueue({ frameBudgetMs: 100, now: () => nowMs });
    for (const entry of entries) {
      queue.enqueue({
        id: entry.id,
        tier: entry.tier,
        distanceM: entry.tier === 'far' ? 40 : 5,
        byteSize: entry.byteSize,
        integrate: () => {
          nowMs += 0.1;
        },
      });
    }

    expect(queue.getProgress()).toEqual({
      loadedBytes: 0,
      totalBytes: summary.totalBytes,
      ratio: 0,
    });

    while (queue.getPendingCount() > 0) {
      queue.drainFrame();
    }

    expect(queue.getProgress()).toEqual({
      loadedBytes: summary.totalBytes,
      totalBytes: summary.totalBytes,
      ratio: 1,
    });
    expect(
      computeResidencyProgress(
        entries,
        entries.map((e) => e.id),
      ),
    ).toEqual({
      loadedBytes: summary.totalBytes,
      totalBytes: summary.totalBytes,
      ratio: 1,
    });
  });

  test('returns ratio 1 for an empty manifest', () => {
    expect(computeResidencyProgress([], [])).toEqual({
      loadedBytes: 0,
      totalBytes: 0,
      ratio: 1,
    });
  });
});
