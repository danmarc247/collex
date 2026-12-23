import { afterEach, describe, expect, test, vi } from 'vitest';
import { createDenialShake, createRafDriver } from '../../../src/engine/denialShake';

describe('createDenialShake', () => {
  test('produces a crisp <= 180 ms damped horizontal shake and settles to 0 px', () => {
    const shake = createDenialShake();
    expect(shake.offsetPx('stim')).toBe(0);

    shake.trigger('stim');
    expect(shake.isActive('stim')).toBe(true);
    expect(shake.offsetPx('stim')).toBe(4);

    const samples: number[] = [shake.offsetPx('stim')];
    for (let ms = 20; ms < 180; ms += 20) {
      shake.step(20);
      samples.push(shake.offsetPx('stim'));
    }

    // Oscillates both positively and negatively within [-4, 4] and damps over time.
    expect(samples.some((x) => x > 0)).toBe(true);
    expect(samples.some((x) => x < 0)).toBe(true);
    for (const x of samples) {
      expect(Math.abs(x)).toBeLessThanOrEqual(4);
    }

    shake.step(20); // total 180 ms
    expect(shake.offsetPx('stim')).toBe(0);
    expect(shake.isActive('stim')).toBe(false);
  });

  test('instant === true cancels prior shake and returns 0 px immediately', () => {
    const shake = createDenialShake();
    shake.trigger('buy');
    expect(shake.offsetPx('buy')).not.toBe(0);

    shake.trigger('buy', { instant: true });
    expect(shake.offsetPx('buy')).toBe(0);
    expect(shake.isActive('buy')).toBe(false);

    shake.step(32);
    expect(shake.offsetPx('buy')).toBe(0);
  });

  test('clamps duration to <= 180 ms and supports cancel / cancelAll', () => {
    const shake = createDenialShake({ durationMs: 500 });
    shake.trigger('a');
    shake.trigger('b');

    shake.cancel('a');
    expect(shake.offsetPx('a')).toBe(0);
    expect(shake.offsetPx('b')).not.toBe(0);

    shake.step(180);
    expect(shake.offsetPx('b')).toBe(0);

    shake.trigger('b');
    shake.cancelAll();
    expect(shake.offsetPx('b')).toBe(0);
  });
});

describe('createRafDriver', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('is a safe no-op when requestAnimationFrame is unavailable (Node)', () => {
    vi.stubGlobal('requestAnimationFrame', undefined);
    const driver = createRafDriver(() => true);
    driver.start();
    expect(driver.isRunning()).toBe(false);
    driver.stop();
  });

  test('steps once per frame, stops when the step is done, and cancels a pending frame', () => {
    const frames = new Map<number, FrameRequestCallback>();
    let next = 1;
    const cancel = vi.fn((id: number) => frames.delete(id));
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frames.set(next, cb);
      return next++;
    });
    vi.stubGlobal('cancelAnimationFrame', cancel);
    const run = (now: number) => {
      const [cb] = frames.values();
      frames.clear();
      cb?.(now);
    };
    const steps: number[] = [];
    const driver = createRafDriver((dt) => {
      steps.push(dt);
      return steps.length < 2;
    });
    driver.start();
    run(1000);
    expect(frames.size).toBe(1);
    run(1050);
    expect(steps).toEqual([1000 / 60, 50]);
    expect(driver.isRunning()).toBe(false);
    expect(frames.size).toBe(0);

    driver.start();
    driver.stop();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
  });
});
