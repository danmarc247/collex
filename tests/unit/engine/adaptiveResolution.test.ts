import { describe, expect, test } from 'vitest';
import { createAdaptiveResolution } from '../../../src/engine/adaptiveResolution';

const VSYNC = 1000 / 60;

/** Feeds `seconds` of frames of `ms` each; returns the scales after every change. */
function run(ctrl: ReturnType<typeof createAdaptiveResolution>, ms: number, seconds: number): number[] {
  const changes: number[] = [];
  for (let t = 0; t < seconds * 1000; t += ms) if (ctrl.update(ms)) changes.push(ctrl.scale);
  return changes;
}

describe('adaptive resolution (spec smooth-frames)', () => {
  test('frames on a 60 Hz display at budget never change the scale', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    expect(run(c, VSYNC, 30)).toEqual([]);
    expect(c.scale).toBe(1);
  });

  test('a 60 Hz display never counts as over an 8.3 ms budget', () => {
    const c = createAdaptiveResolution({ budgetMs: 8.3 });
    expect(run(c, VSYNC, 30)).toEqual([]);
  });

  test('frames at 33 ms for about a second step the scale down by 0.9', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    run(c, VSYNC, 2);
    const changes = run(c, 33.3, 1.6);
    expect(changes.length).toBe(1);
    expect(c.scale).toBeCloseTo(0.9);
  });

  test('half a second of slow frames does not step', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    run(c, VSYNC, 2);
    expect(run(c, 33.3, 0.5)).toEqual([]);
    expect(run(c, VSYNC, 2)).toEqual([]);
    expect(c.scale).toBe(1);
  });

  test('sustained slow frames stop at the floor of 0.6', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    run(c, VSYNC, 2);
    run(c, 40, 30);
    expect(c.scale).toBeCloseTo(0.6);
  });

  test('after load drops, the scale climbs back by 0.05 every 4 s, up to 1', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    run(c, VSYNC, 2);
    run(c, 33.3, 1.6);
    expect(c.scale).toBeCloseTo(0.9);
    expect(run(c, VSYNC, 3.5)).toEqual([]);
    const ups = run(c, VSYNC, 9);
    expect(ups.length).toBe(2);
    expect(c.scale).toBeCloseTo(1);
    expect(run(c, VSYNC, 30)).toEqual([]);
  });

  test('hysteresis: a step up followed by a quick step down doubles the wait before the next step up', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    run(c, VSYNC, 2);
    run(c, 33.3, 1.6); // down to 0.9
    run(c, VSYNC, 4.6); // smoothed time settles, then 4 s on budget: up to 0.95
    expect(c.scale).toBeCloseTo(0.95);
    run(c, 33.3, 1.6); // down again within 10 s: wait becomes 8 s
    expect(c.scale).toBeCloseTo(0.855);
    expect(run(c, VSYNC, 6)).toEqual([]);
    expect(run(c, VSYNC, 3).length).toBe(1);
  });

  test('a stall (tab hidden, level load) is ignored', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    run(c, VSYNC, 2);
    expect(c.update(2000)).toBe(false);
    expect(run(c, VSYNC, 2)).toEqual([]);
    expect(c.scale).toBe(1);
  });

  test('a computer that is always slower than 250 ms a frame still scales down (spec slow-game-notice)', () => {
    for (const ms of [300, 900, 4000]) {
      const c = createAdaptiveResolution({ budgetMs: 16.6 });
      for (let i = 0; i < 60; i++) c.update(ms);
      expect(c.scale, `${ms} ms`).toBeCloseTo(0.6);
    }
  });

  test('frames on both sides of 250 ms scale down too', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    for (let i = 0; i < 60; i++) c.update(i % 2 ? 200 : 300);
    expect(c.scale).toBeCloseTo(0.6);
  });

  test('two long frames in a row, as around a level load, change nothing', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    for (let round = 0; round < 10; round++) {
      run(c, VSYNC, 1);
      expect(c.update(3000)).toBe(false);
      expect(c.update(700)).toBe(false);
    }
    run(c, VSYNC, 1);
    expect(c.scale).toBe(1);
  });

  test('long frames before a reset do not count with those after it', () => {
    const c = createAdaptiveResolution({ budgetMs: 16.6 });
    for (let i = 0; i < 20; i++) {
      c.update(900);
      c.update(900);
      c.reset();
    }
    expect(c.scale).toBe(1);
  });

  test('a 120 Hz display is judged against the 8.3 ms budget', () => {
    const c = createAdaptiveResolution({ budgetMs: 8.3 });
    run(c, 1000 / 120, 3);
    expect(c.refreshMs).toBeLessThan(9);
    expect(run(c, VSYNC, 2).length).toBeGreaterThan(0);
    expect(c.scale).toBeLessThan(1);
  });
});

test('Sustained over-budget frames step resolution scale down smoothly', () => {
  const governor = createAdaptiveResolution({ budgetMs: 16.6, floor: 0.6 });
  const changes = [];
  for (let i = 0; i < 600; i++) {
    const before = governor.scale;
    if (governor.update(24)) changes.push(governor.scale);
    expect(governor.scale).toBeLessThanOrEqual(before);
    expect(governor.scale).toBeGreaterThanOrEqual(0.6);
  }
  expect(changes.length).toBeGreaterThan(1);
  expect(governor.scale).toBe(0.6);
});
