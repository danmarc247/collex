import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createBoundedToastQueue,
  createCounterRoller,
  createDenialShake,
  createRafDriver,
  expoOut,
  SWISS_GRID_TOKENS,
} from '../../../src/engine/motionCounters';

describe('SWISS_GRID_TOKENS', () => {
  test('matches Swiss-brutalist 4px/8px grid, 12px typography floor, and motion bounds', () => {
    expect(SWISS_GRID_TOKENS).toEqual({
      unitPx: 4,
      gapPx: 8,
      minFontPx: 12,
      revealMinMs: 160,
      revealMaxMs: 240,
      pressFeedbackMaxMs: 120,
      maxVisibleToasts: 4,
    });
  });
});

describe('expoOut', () => {
  test('anchors endpoints and clamps out-of-range / non-finite inputs', () => {
    expect(expoOut(0)).toBe(0);
    expect(expoOut(1)).toBe(1);
    expect(expoOut(-0.5)).toBe(0);
    expect(expoOut(1.5)).toBe(1);
    expect(expoOut(Number.NaN)).toBe(0);
    expect(expoOut(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(expoOut(Number.POSITIVE_INFINITY)).toBe(1);
  });

  test('is strictly monotonic with fast logarithmic deceleration', () => {
    let prev = 0;
    for (let i = 1; i <= 20; i++) {
      const next = expoOut(i / 20);
      expect(next).toBeGreaterThan(prev);
      prev = next;
    }
    expect(expoOut(0.1)).toBeCloseTo(0.5, 6);
    expect(expoOut(0.5)).toBeCloseTo(1 - 2 ** -5, 6);
    expect(expoOut(0.25) - expoOut(0)).toBeGreaterThan(expoOut(1) - expoOut(0.75));
  });
});

describe('createCounterRoller', () => {
  test('interpolates smoothly with expoOut and finishes at exact target', () => {
    const roller = createCounterRoller();
    const seen: Array<{ formatted: string; raw: number }> = [];

    roller.roll(
      'scrip',
      0,
      100,
      (formatted, raw) => {
        seen.push({ formatted, raw });
      },
      { durationMs: 200 },
    );

    expect(roller.isActive('scrip')).toBe(true);
    expect(roller.activeCount()).toBe(1);

    roller.step(100);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.raw).toBeCloseTo(100 * expoOut(0.5), 6);
    expect(seen[0]?.formatted).toBe(String(Math.round(100 * expoOut(0.5))));

    roller.step(100);
    expect(seen).toHaveLength(2);
    expect(seen[1]).toEqual({ formatted: '100', raw: 100 });
    expect(roller.isActive('scrip')).toBe(false);
    expect(roller.activeCount()).toBe(0);

    // Extra step after completion is a no-op.
    roller.step(50);
    expect(seen).toHaveLength(2);
  });

  test('supports custom formatters and downward rolls', () => {
    const roller = createCounterRoller();
    const updates: string[] = [];

    roller.roll('hp', 80, 20, (formatted) => updates.push(formatted), {
      durationMs: 160,
      format: (v) => `${Math.round(v)} HP`,
    });

    roller.step(80);
    expect(updates[0]).toBe(`${Math.round(80 + (20 - 80) * expoOut(0.5))} HP`);

    roller.step(100);
    expect(updates[1]).toBe('20 HP');
    expect(roller.isActive('hp')).toBe(false);
  });

  test('cancels any prior active roll on the same key before starting a new one', () => {
    const roller = createCounterRoller();
    const first = vi.fn();
    const second = vi.fn();

    roller.roll('xp', 0, 100, first, { durationMs: 200 });
    roller.step(50);
    expect(first).toHaveBeenCalledTimes(1);

    roller.roll('xp', 50, 200, second, { durationMs: 200 });
    roller.step(100);
    roller.step(100);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
    expect(second.mock.lastCall).toEqual(['200', 200]);
  });

  test('snaps immediately when instant is true or when from === to', () => {
    const roller = createCounterRoller();
    const instantCb = vi.fn();
    const activeCb = vi.fn();

    roller.roll('scrip', 10, 250, activeCb, { durationMs: 200 });
    expect(roller.isActive('scrip')).toBe(true);

    // Instant roll on same key cancels prior roll and snaps immediately.
    roller.roll('scrip', 10, 300, instantCb, { instant: true, format: (v) => `$${v}` });
    expect(instantCb).toHaveBeenCalledTimes(1);
    expect(instantCb).toHaveBeenCalledWith('$300', 300);
    expect(roller.isActive('scrip')).toBe(false);

    roller.step(200);
    expect(activeCb).not.toHaveBeenCalled();

    const sameCb = vi.fn();
    roller.roll('compliance', 42, 42, sameCb);
    expect(sameCb).toHaveBeenCalledWith('42', 42);
    expect(roller.activeCount()).toBe(0);
  });

  test('cancel, cancelAll, and invalid dtMs behave cleanly', () => {
    const roller = createCounterRoller();
    const hpCb = vi.fn();
    const scripCb = vi.fn();

    roller.roll('hp', 0, 50, hpCb, { durationMs: 200 });
    roller.roll('scrip', 0, 500, scripCb, { durationMs: 200 });

    roller.step(0);
    roller.step(-16);
    roller.step(Number.NaN);
    expect(hpCb).not.toHaveBeenCalled();
    expect(scripCb).not.toHaveBeenCalled();

    roller.cancel('hp');
    roller.step(100);
    expect(hpCb).not.toHaveBeenCalled();
    expect(scripCb).toHaveBeenCalledTimes(1);

    roller.cancelAll();
    expect(roller.activeCount()).toBe(0);
    roller.step(200);
    expect(scripCb).toHaveBeenCalledTimes(1);
  });

  test('handles re-entrant roll/cancel inside onUpdate without corrupting state', () => {
    const roller = createCounterRoller();
    const chained = vi.fn();

    roller.roll(
      'a',
      0,
      10,
      () => {
        roller.roll('a', 10, 20, chained, { durationMs: 100 });
      },
      { durationMs: 100 },
    );

    roller.step(100);
    expect(roller.isActive('a')).toBe(true);
    roller.step(100);
    expect(chained).toHaveBeenCalledWith('20', 20);
    expect(roller.isActive('a')).toBe(false);
  });
});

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

describe('createBoundedToastQueue', () => {
  test('caps visible toasts at maxVisible (default 4) using FIFO eviction', () => {
    const queue = createBoundedToastQueue();
    queue.push('Picked up Tape', 'pickup');
    queue.push('Guard bark', 'bark');
    queue.push('Level 2', 'levelup');
    queue.push('Low battery', 'warn');
    queue.push('Picked up Scrip', 'pickup');

    const items = queue.visible();
    expect(items).toHaveLength(4);
    expect(items.map((item) => item.message)).toEqual([
      'Guard bark',
      'Level 2',
      'Low battery',
      'Picked up Scrip',
    ]);
    expect(items.map((item) => item.kind)).toEqual(['bark', 'levelup', 'warn', 'pickup']);
  });

  test('expires toasts via step(dtMs) and supports clear()', () => {
    const queue = createBoundedToastQueue(2);
    queue.push('Short', 'bark', { durationMs: 1000 });
    queue.push('Long', 'levelup', { durationMs: 3000 });

    const snapshotBefore = queue.visible();
    expect(snapshotBefore).toHaveLength(2);

    queue.step(0);
    queue.step(-50);
    expect(queue.visible()).toHaveLength(2);

    queue.step(1000);
    const afterExpire = queue.visible();
    expect(afterExpire).toHaveLength(1);
    expect(afterExpire[0]?.message).toBe('Long');
    expect(afterExpire[0]?.remainingMs).toBe(2000);

    // Prior snapshot array was not mutated by subsequent queue steps.
    expect(snapshotBefore).toHaveLength(2);

    queue.clear();
    expect(queue.visible()).toEqual([]);
  });

  test('handles maxVisible = 0 cleanly', () => {
    const queue = createBoundedToastQueue(0);
    queue.push('Ignored', 'info');
    expect(queue.visible()).toEqual([]);
  });
});

describe('optional requestAnimationFrame driver', () => {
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

  test('drives counter roller and stops automatically when active rolls complete', () => {
    const callbacks = new Map<number, FrameRequestCallback>();
    let nextHandle = 1;
    const cancelSpy = vi.fn((id: number) => {
      callbacks.delete(id);
    });
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      const id = nextHandle++;
      callbacks.set(id, cb);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', cancelSpy);

    const roller = createCounterRoller({ autoRaf: true });
    const seen: string[] = [];
    roller.roll('hp', 0, 100, (v) => seen.push(v), { durationMs: 100 });

    expect(callbacks.size).toBe(1);
    const first = [...callbacks.values()][0];
    callbacks.clear();
    first?.(1000); // first tick uses ~16.67ms delta

    expect(seen.length).toBe(1);
    expect(callbacks.size).toBe(1);

    const second = [...callbacks.values()][0];
    callbacks.clear();
    second?.(1100); // 100ms delta -> completes and stops rAF

    expect(seen[seen.length - 1]).toBe('100');
    expect(roller.activeCount()).toBe(0);
    expect(callbacks.size).toBe(0);

    // Cancel mid-flight stops pending rAF handle cleanly.
    roller.roll('scrip', 0, 50, () => {}, { durationMs: 200 });
    expect(callbacks.size).toBe(1);
    roller.cancelAll();
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(callbacks.size).toBe(0);
  });
});
