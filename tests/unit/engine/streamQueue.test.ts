import { describe, expect, test } from 'vitest';
import {
  createAssetStreamQueue,
  DEFAULT_FRAME_SLICE_MS,
  DEFAULT_REVEAL_DURATION_MS,
  LOD_DEMOTE_DISTANCE_M,
  LOD_PROMOTE_DISTANCE_M,
  PREDICTIVE_PREFETCH_CLEARANCE_THRESHOLD,
  shouldTriggerPredictivePrefetch,
  stepDitherReveal,
  stepLodHysteresis,
} from '../../../src/engine/assets/streamQueue';

describe('streamQueue constants', () => {
  test('match zero-pop-in streaming budgets and thresholds', () => {
    expect(DEFAULT_FRAME_SLICE_MS).toBe(4.0);
    expect(DEFAULT_REVEAL_DURATION_MS).toBe(220);
    expect(LOD_PROMOTE_DISTANCE_M).toBe(22);
    expect(LOD_DEMOTE_DISTANCE_M).toBe(28);
    expect(LOD_DEMOTE_DISTANCE_M - LOD_PROMOTE_DISTANCE_M).toBe(6);
    expect(PREDICTIVE_PREFETCH_CLEARANCE_THRESHOLD).toBe(0.75);
  });
});

describe('createAssetStreamQueue', () => {
  test('drainFrame stops cleanly once the 4.0 ms frame slice budget is spent', () => {
    let clockMs = 100;
    const queue = createAssetStreamQueue({
      frameBudgetMs: DEFAULT_FRAME_SLICE_MS,
      now: () => clockMs,
    });

    const executed: string[] = [];
    for (const [id, costMs] of [
      ['a', 1.5],
      ['b', 1.5],
      ['c', 1.2],
      ['d', 1.0],
    ] as const) {
      queue.enqueue({
        id,
        tier: 'near',
        priority: 0,
        distanceM: 10,
        byteSize: 1024,
        integrate: () => {
          executed.push(id);
          clockMs += costMs;
        },
      });
    }

    // Frame 1: a (1.5 ms) + b (1.5 ms) + c (1.2 ms) = 4.2 ms >= 4.0 ms -> d deferred.
    const frame1 = queue.drainFrame();
    expect(frame1.integratedIds).toEqual(['a', 'b', 'c']);
    expect(frame1.remainingCount).toBe(1);
    expect(frame1.elapsedMs).toBeCloseTo(4.2, 6);
    expect(executed).toEqual(['a', 'b', 'c']);

    // Frame 2: drains remaining item d.
    const frame2 = queue.drainFrame();
    expect(frame2.integratedIds).toEqual(['d']);
    expect(frame2.remainingCount).toBe(0);
    expect(frame2.elapsedMs).toBeCloseTo(1.0, 6);

    // Empty frame: no-op.
    const frame3 = queue.drainFrame();
    expect(frame3.integratedIds).toEqual([]);
    expect(frame3.remainingCount).toBe(0);
    expect(frame3.elapsedMs).toBe(0);
  });

  test('drainFrame integrates at least 1 item per frame so heavy assets never starve', () => {
    let clockMs = 0;
    const queue = createAssetStreamQueue({
      frameBudgetMs: 4.0,
      now: () => clockMs,
    });

    queue.enqueue({
      id: 'heavy-mesh',
      tier: 'critical',
      priority: 1,
      distanceM: 5,
      byteSize: 4096,
      integrate: () => {
        clockMs += 9.5;
      },
    });
    queue.enqueue({
      id: 'next-mesh',
      tier: 'critical',
      priority: 1,
      distanceM: 6,
      byteSize: 2048,
      integrate: () => {
        clockMs += 1.0;
      },
    });

    const first = queue.drainFrame();
    expect(first.integratedIds).toEqual(['heavy-mesh']);
    expect(first.remainingCount).toBe(1);
    expect(first.elapsedMs).toBeCloseTo(9.5, 6);

    const second = queue.drainFrame();
    expect(second.integratedIds).toEqual(['next-mesh']);
    expect(second.remainingCount).toBe(0);
  });

  test('sorts by tier urgency (boot > critical > near > far) then distanceM ascending', () => {
    let clockMs = 0;
    const queue = createAssetStreamQueue({
      frameBudgetMs: 100,
      now: () => clockMs,
    });

    const order: string[] = [];
    const add = (id: string, tier: 'boot' | 'critical' | 'near' | 'far', distanceM: number, priority = 0) => {
      queue.enqueue({
        id,
        tier,
        priority,
        distanceM,
        byteSize: 512,
        integrate: () => {
          order.push(id);
          clockMs += 0.5;
        },
      });
    };

    add('far-close', 'far', 4);
    add('near-far', 'near', 30);
    add('critical-far', 'critical', 20);
    add('boot-1', 'boot', 50);
    add('near-close-low-prio', 'near', 8, 1);
    add('near-close-high-prio', 'near', 8, 5);
    add('critical-close', 'critical', 5);

    const result = queue.drainFrame();
    expect(result.remainingCount).toBe(0);
    expect(order).toEqual([
      'boot-1',
      'critical-close',
      'critical-far',
      'near-close-high-prio',
      'near-close-low-prio',
      'near-far',
      'far-close',
    ]);
  });

  test('getProgress reports real byte-based loading progress without fake timers', () => {
    let clockMs = 0;
    const queue = createAssetStreamQueue({
      frameBudgetMs: 4.0,
      now: () => clockMs,
    });

    // Empty queue has 100% progress (nothing pending).
    expect(queue.getProgress()).toEqual({
      loadedBytes: 0,
      totalBytes: 0,
      ratio: 1,
    });

    queue.enqueue({
      id: 'boot-tex',
      tier: 'boot',
      priority: 1,
      distanceM: 0,
      byteSize: 2000,
      integrate: () => {
        clockMs += 4.5;
      },
    });
    queue.enqueue({
      id: 'crit-geo',
      tier: 'critical',
      priority: 1,
      distanceM: 5,
      byteSize: 6000,
      integrate: () => {
        clockMs += 2.0;
      },
    });

    expect(queue.getProgress()).toEqual({
      loadedBytes: 0,
      totalBytes: 8000,
      ratio: 0,
    });

    queue.drainFrame();
    expect(queue.getProgress()).toEqual({
      loadedBytes: 2000,
      totalBytes: 8000,
      ratio: 0.25,
    });

    queue.drainFrame();
    expect(queue.getProgress()).toEqual({
      loadedBytes: 8000,
      totalBytes: 8000,
      ratio: 1,
    });
  });

  test('hasVisiblePendingAssets enforces zero-pop-in invariant across item states', () => {
    let clockMs = 0;
    const queue = createAssetStreamQueue({
      frameBudgetMs: 4.0,
      now: () => clockMs,
    });

    queue.enqueue({
      id: 'pillar',
      tier: 'near',
      priority: 1,
      distanceM: 12,
      byteSize: 1000,
      visible: false,
      integrate: () => {
        clockMs += 1.0;
      },
    });

    // Hidden while pending -> safe.
    expect(queue.hasVisiblePendingAssets()).toBe(false);

    // Exposing an asset while pending, staging, or compiling violates zero-pop-in.
    queue.setVisible('pillar', true);
    expect(queue.hasVisiblePendingAssets()).toBe(true);

    queue.setState('pillar', 'staging');
    expect(queue.hasVisiblePendingAssets()).toBe(true);

    queue.setState('pillar', 'compiling');
    expect(queue.hasVisiblePendingAssets()).toBe(true);

    // Ready, revealing, visible, and evicted never trigger pending-visible violation.
    for (const safeState of ['ready', 'revealing', 'visible', 'evicted'] as const) {
      queue.setState('pillar', safeState);
      expect(queue.hasVisiblePendingAssets()).toBe(false);
    }

    // Standard integrate path marks item ready and clears visible-pending check.
    queue.enqueue({
      id: 'crate',
      tier: 'near',
      priority: 1,
      distanceM: 10,
      byteSize: 500,
      visible: true,
      integrate: () => {
        clockMs += 1.0;
      },
    });
    expect(queue.hasVisiblePendingAssets()).toBe(true);
    queue.drainFrame();
    expect(queue.getState('crate')).toBe('ready');
    expect(queue.hasVisiblePendingAssets()).toBe(false);
  });
});

describe('stepLodHysteresis', () => {
  test('promotes low->high at <= 22 m, demotes high->low at >= 28 m, and prevents oscillation at 25 m', () => {
    // Inside 6 m deadband (22, 28): hold current LOD.
    expect(stepLodHysteresis('low', 22.01)).toBe('low');
    expect(stepLodHysteresis('low', 25)).toBe('low');
    expect(stepLodHysteresis('low', 27.99)).toBe('low');
    expect(stepLodHysteresis('high', 22.01)).toBe('high');
    expect(stepLodHysteresis('high', 25)).toBe('high');
    expect(stepLodHysteresis('high', 27.99)).toBe('high');

    // Exact transition thresholds.
    expect(stepLodHysteresis('low', 22)).toBe('high');
    expect(stepLodHysteresis('low', 15)).toBe('high');
    expect(stepLodHysteresis('high', 28)).toBe('low');
    expect(stepLodHysteresis('high', 40)).toBe('low');

    // Simulated camera jitter around 25 m causes zero LOD switches.
    let lod: 'high' | 'low' = 'high';
    for (const d of [24.2, 25.8, 23.1, 26.9, 25.0, 22.5, 27.5]) {
      lod = stepLodHysteresis(lod, d);
      expect(lod).toBe('high');
    }

    lod = 'low';
    for (const d of [25.8, 24.2, 27.5, 22.5, 25.0, 26.9, 23.1]) {
      lod = stepLodHysteresis(lod, d);
      expect(lod).toBe('low');
    }
  });
});

describe('stepDitherReveal', () => {
  test('advances monotonically from 0 to 1 over durationMs and clamps at 1', () => {
    let reveal = 0;
    const steps: number[] = [];

    for (let i = 0; i < 5; i++) {
      reveal = stepDitherReveal(reveal, 55, false);
      steps.push(reveal);
    }

    expect(steps[0]).toBeCloseTo(0.25, 6);
    expect(steps[1]).toBeCloseTo(0.5, 6);
    expect(steps[2]).toBeCloseTo(0.75, 6);
    expect(steps[3]).toBeCloseTo(1, 6);
    expect(steps[4]).toBe(1);

    // Zero or negative dtMs never moves reveal backwards.
    expect(stepDitherReveal(0.4, 0, false)).toBe(0.4);
    expect(stepDitherReveal(0.4, -16, false)).toBe(0.4);

    // Custom duration support.
    expect(stepDitherReveal(0, 150, false, 300)).toBeCloseTo(0.5, 6);
  });

  test('snaps immediately to 1 when reducedMotion is true', () => {
    expect(stepDitherReveal(0, 16.67, true)).toBe(1);
    expect(stepDitherReveal(0.35, 0, true)).toBe(1);
  });
});

describe('shouldTriggerPredictivePrefetch', () => {
  test('triggers when clearanceRatio >= 0.75 or distanceToExitM <= 18', () => {
    expect(shouldTriggerPredictivePrefetch(0.75, 50)).toBe(true);
    expect(shouldTriggerPredictivePrefetch(0.95, 100)).toBe(true);
    expect(shouldTriggerPredictivePrefetch(0.1, 18)).toBe(true);
    expect(shouldTriggerPredictivePrefetch(0, 5)).toBe(true);

    expect(shouldTriggerPredictivePrefetch(0.749, 18.01)).toBe(false);
    expect(shouldTriggerPredictivePrefetch(0.5, Number.POSITIVE_INFINITY)).toBe(false);
  });
});
