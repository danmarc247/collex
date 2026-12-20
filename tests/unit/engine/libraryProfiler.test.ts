import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  LIBRARY_EST_CODE_KB,
  profileLibraryCall,
  recordLibraryCpu,
  resetLibraryProfiler,
  snapshotLibraryProfile,
} from '../../../src/engine/libraryProfiler';
import { LOADED_LIBRARIES } from '../../../src/engine/libraryRegistry';

afterEach(() => {
  resetLibraryProfiler();
  vi.restoreAllMocks();
});

describe('libraryProfiler', () => {
  test('produces a row for every registered library with static code size estimates', () => {
    const snap = snapshotLibraryProfile();
    expect(snap.rows.length).toBe(LOADED_LIBRARIES.length);
    expect(snap.totalEstCodeKb).toBeGreaterThan(1000);
    for (const lib of LOADED_LIBRARIES) {
      expect(LIBRARY_EST_CODE_KB[lib.pkg]).toBeGreaterThan(0);
    }
  });

  test('records per-library CPU durations, max, average, and 60fps frame budget percentage', () => {
    recordLibraryCpu('yuka', 1.5, 12.4);
    recordLibraryCpu('yuka', 2.5, 4.0);

    const snap = snapshotLibraryProfile();
    const yuka = snap.rows.find((r) => r.pkg === 'yuka');
    expect(yuka).toBeDefined();
    expect(yuka?.timedCalls).toBe(2);
    expect(yuka?.lastCpuMs).toBeCloseTo(2.5, 3);
    expect(yuka?.avgCpuMs).toBeCloseTo(2.0, 3);
    expect(yuka?.maxCpuMs).toBeCloseTo(2.5, 3);
    expect(yuka?.totalCpuMs).toBeCloseTo(4.0, 3);
    expect(yuka?.frameBudgetPct).toBeCloseTo((2.0 / (1000 / 60)) * 100, 1);
    expect(yuka?.lastHeapDeltaKb).toBeCloseTo(4.0, 3);
  });

  test('profileLibraryCall times an async workload and attributes it cleanly', async () => {
    const { result, durationMs } = await profileLibraryCall('gsap', async () => {
      let sum = 0;
      for (let i = 0; i < 1000; i++) sum += i;
      return sum;
    });
    expect(result).toBe(499500);
    expect(durationMs).toBeGreaterThanOrEqual(0);

    const gsapRow = snapshotLibraryProfile().rows.find((r) => r.pkg === 'gsap');
    expect(gsapRow?.timedCalls).toBe(1);
    expect(gsapRow?.totalCpuMs).toBeGreaterThanOrEqual(0);
  });
});
