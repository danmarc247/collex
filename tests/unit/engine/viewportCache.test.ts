import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  type CanvasSparklineContext,
  createSparklineRing,
  createViewportCache,
  type ViewportRectLike,
} from '../../../src/engine/viewportCache';

interface DrawCall {
  op: 'clearRect' | 'beginPath' | 'moveTo' | 'lineTo' | 'closePath' | 'stroke' | 'fill';
  args: number[];
  strokeStyle?: unknown;
  fillStyle?: unknown;
  lineWidth?: number;
}

function makeMockCanvasCtx(
  width = 120,
  height = 32,
): {
  ctx: CanvasSparklineContext;
  calls: DrawCall[];
} {
  const calls: DrawCall[] = [];
  const ctx: CanvasSparklineContext = {
    canvas: { width, height },
    strokeStyle: '#000',
    fillStyle: '#000',
    lineWidth: 1,
    clearRect(x, y, w, h) {
      calls.push({ op: 'clearRect', args: [x, y, w, h] });
    },
    beginPath() {
      calls.push({ op: 'beginPath', args: [] });
    },
    moveTo(x, y) {
      calls.push({ op: 'moveTo', args: [x, y] });
    },
    lineTo(x, y) {
      calls.push({ op: 'lineTo', args: [x, y] });
    },
    closePath() {
      calls.push({ op: 'closePath', args: [] });
    },
    stroke() {
      calls.push({
        op: 'stroke',
        args: [],
        strokeStyle: ctx.strokeStyle,
        lineWidth: ctx.lineWidth,
      });
    },
    fill() {
      calls.push({
        op: 'fill',
        args: [],
        fillStyle: ctx.fillStyle,
      });
    },
  };
  return { ctx, calls };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createViewportCache', () => {
  test('invokes getBoundingClientRect zero times across repeated read() calls in steady state', () => {
    let rect: ViewportRectLike = { left: 12, top: 24, width: 1280, height: 720 };
    const getBoundingClientRect = vi.fn(() => rect);
    const cache = createViewportCache({ getBoundingClientRect });

    expect(getBoundingClientRect).toHaveBeenCalledTimes(1);
    getBoundingClientRect.mockClear();

    const first = cache.read();
    expect(first).toEqual({ left: 12, top: 24, width: 1280, height: 720 });

    for (let i = 0; i < 60; i++) {
      const b = cache.read();
      expect(b).toBe(first);
    }
    expect(getBoundingClientRect).toHaveBeenCalledTimes(0);

    // Mutate underlying rect and invalidate: next read() refreshes once, then caches again.
    rect = { left: 40, top: 60, width: 1024, height: 576 };
    cache.invalidate();
    expect(getBoundingClientRect).toHaveBeenCalledTimes(0);

    const updated = cache.read();
    expect(updated).toEqual({ left: 40, top: 60, width: 1024, height: 576 });
    expect(getBoundingClientRect).toHaveBeenCalledTimes(1);

    for (let i = 0; i < 60; i++) {
      cache.read();
    }
    expect(getBoundingClientRect).toHaveBeenCalledTimes(1);

    cache.dispose();
  });

  test('updates cached bounds via ResizeObserver and disconnects cleanly on dispose()', () => {
    let observerCb: ((entries: Array<{ contentRect: DOMRectReadOnly }>) => void) | null = null;
    const observe = vi.fn();
    const disconnect = vi.fn();

    class MockResizeObserver {
      constructor(cb: (entries: Array<{ contentRect: DOMRectReadOnly }>) => void) {
        observerCb = cb;
      }
      observe = observe;
      disconnect = disconnect;
      unobserve = vi.fn();
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    let rect: ViewportRectLike = { left: 0, top: 0, width: 800, height: 600 };
    const getBoundingClientRect = vi.fn(() => rect);
    const el = { getBoundingClientRect };

    const cache = createViewportCache(el);
    expect(observe).toHaveBeenCalledWith(el);
    expect(cache.read()).toEqual({ left: 0, top: 0, width: 800, height: 600 });

    getBoundingClientRect.mockClear();
    rect = { left: 16, top: 8, width: 1440, height: 900 };
    (observerCb as ((entries: { contentRect: DOMRectReadOnly }[]) => void) | null)?.([
      { contentRect: { width: 1440, height: 900 } as DOMRectReadOnly },
    ]);

    // After ResizeObserver fires, 60 reads incur zero getBoundingClientRect calls.
    expect(getBoundingClientRect).toHaveBeenCalledTimes(1);
    getBoundingClientRect.mockClear();

    for (let i = 0; i < 60; i++) {
      expect(cache.read()).toEqual({ left: 16, top: 8, width: 1440, height: 900 });
    }
    expect(getBoundingClientRect).toHaveBeenCalledTimes(0);

    cache.dispose();
    expect(disconnect).toHaveBeenCalledTimes(1);

    // Late ResizeObserver callbacks or invalidate() after dispose() are ignored.
    rect = { left: 99, top: 99, width: 100, height: 100 };
    (observerCb as ((entries: { contentRect: DOMRectReadOnly }[]) => void) | null)?.([
      { contentRect: { width: 100, height: 100 } as DOMRectReadOnly },
    ]);
    cache.invalidate();
    expect(cache.read()).toEqual({ left: 16, top: 8, width: 1440, height: 900 });
    expect(getBoundingClientRect).toHaveBeenCalledTimes(0);
  });

  test('falls back safely when ResizeObserver and getBoundingClientRect are absent in Node', () => {
    expect(typeof ResizeObserver).toBe('undefined');

    const el = { clientWidth: 640, clientHeight: 360 };
    const cache = createViewportCache(el);
    expect(cache.read()).toEqual({ left: 0, top: 0, width: 640, height: 360 });

    el.clientWidth = 960;
    el.clientHeight = 540;
    expect(cache.read()).toEqual({ left: 0, top: 0, width: 640, height: 360 });

    cache.invalidate();
    expect(cache.read()).toEqual({ left: 0, top: 0, width: 960, height: 540 });
    cache.dispose();
  });

  test('subscribes to window resize/scroll when available and aborts listeners on dispose()', () => {
    const listeners = new Map<string, Set<() => void>>();
    const addEventListener = vi.fn((type: string, fn: () => void, opts?: { signal?: AbortSignal }) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
      opts?.signal?.addEventListener('abort', () => set?.delete(fn));
    });
    vi.stubGlobal('window', { addEventListener });

    let rect: ViewportRectLike = { left: 10, top: 10, width: 500, height: 400 };
    const getBoundingClientRect = vi.fn(() => rect);
    const cache = createViewportCache({ getBoundingClientRect });

    expect(listeners.get('resize')?.size).toBe(1);
    expect(listeners.get('scroll')?.size).toBe(1);

    getBoundingClientRect.mockClear();
    rect = { left: 25, top: 50, width: 500, height: 400 };
    for (const fn of listeners.get('scroll') ?? []) fn();
    expect(getBoundingClientRect).toHaveBeenCalledTimes(0);

    expect(cache.read()).toEqual({ left: 25, top: 50, width: 500, height: 400 });
    expect(getBoundingClientRect).toHaveBeenCalledTimes(1);

    cache.dispose();
    expect(listeners.get('resize')?.size).toBe(0);
    expect(listeners.get('scroll')?.size).toBe(0);
  });

  test('guards non-finite bounding rect values to 0', () => {
    const cache = createViewportCache({
      getBoundingClientRect: () => ({
        left: Number.NaN,
        top: Number.POSITIVE_INFINITY,
        width: 300,
        height: Number.NEGATIVE_INFINITY,
      }),
    });
    expect(cache.read()).toEqual({ left: 0, top: 0, width: 300, height: 0 });
    cache.dispose();
  });
});

/** A ring that holds exactly `samples`. */
function ringOf(samples: readonly number[]) {
  const ring = createSparklineRing(samples.length);
  for (const v of samples) ring.push(v);
  return ring;
}

describe('createSparklineRing', () => {
  test('renders a polyline with Y-axis inversion, threshold line, and optional fill', () => {
    const { ctx, calls } = makeMockCanvasCtx(104, 24);
    ringOf([10, 20, 30]).draw(ctx, {
      width: 104,
      height: 24,
      padding: 2,
      stroke: '#38bdf8',
      lineWidth: 2,
      fill: 'rgba(56, 189, 248, 0.2)',
      threshold: 20,
      thresholdColor: '#ff2442',
    });

    expect(calls[0]).toEqual({ op: 'clearRect', args: [0, 0, 104, 24] });

    // Threshold line at midpoint (v = 20 between 10 and 30 -> y = 2 + 20 * 0.5 = 12).
    expect(calls[1]).toEqual({ op: 'beginPath', args: [] });
    expect(calls[2]).toEqual({ op: 'moveTo', args: [2, 12] });
    expect(calls[3]).toEqual({ op: 'lineTo', args: [102, 12] });
    expect(calls[4]).toMatchObject({ op: 'stroke', strokeStyle: '#ff2442', lineWidth: 1 });

    // Fill area closes under the curve down to pad + innerH = 22.
    const fillIdx = calls.findIndex((c) => c.op === 'fill');
    expect(fillIdx).toBeGreaterThan(4);
    expect(calls[fillIdx]).toMatchObject({ op: 'fill', fillStyle: 'rgba(56, 189, 248, 0.2)' });

    // Final polyline stroke: x = [2, 52, 102], y = [22, 12, 2].
    const lastBegin = calls.findLastIndex((c) => c.op === 'beginPath');
    const polyline = calls.slice(lastBegin);
    expect(polyline).toEqual([
      { op: 'beginPath', args: [] },
      { op: 'moveTo', args: [2, 22] },
      { op: 'lineTo', args: [52, 12] },
      { op: 'lineTo', args: [102, 2] },
      { op: 'stroke', args: [], strokeStyle: '#38bdf8', lineWidth: 2 },
    ]);
  });

  test('handles constant, single-sample, empty, and NaN-gapped series without throwing', () => {
    const empty = makeMockCanvasCtx(100, 20);
    ringOf([]).draw(empty.ctx, { width: 100, height: 20 });
    expect(empty.calls).toEqual([{ op: 'clearRect', args: [0, 0, 100, 20] }]);

    const single = makeMockCanvasCtx(100, 20);
    ringOf([16.6]).draw(single.ctx, { width: 100, height: 20, padding: 2 });
    expect(single.calls).toContainEqual({ op: 'moveTo', args: [2, 10] });
    expect(single.calls).toContainEqual({ op: 'lineTo', args: [98, 10] });
    expect(single.calls.some((c) => c.op === 'stroke')).toBe(true);

    const flat = makeMockCanvasCtx(104, 24);
    ringOf([5, 5, 5]).draw(flat.ctx, { width: 104, height: 24, padding: 2 });
    expect(flat.calls).toContainEqual({ op: 'moveTo', args: [2, 12] });
    expect(flat.calls).toContainEqual({ op: 'lineTo', args: [52, 12] });
    expect(flat.calls).toContainEqual({ op: 'lineTo', args: [102, 12] });

    const gapped = makeMockCanvasCtx(104, 24);
    ringOf([0, Number.NaN, 10, 20]).draw(gapped.ctx, { width: 104, height: 24, padding: 2 });
    const moveTos = gapped.calls.filter((c) => c.op === 'moveTo');
    expect(moveTos.length).toBe(2);
  });

  test('ring buffer wraps chronologically across high-frequency updates with zero DOM/SVG creation', () => {
    const createElement = vi.fn();
    const createElementNS = vi.fn();
    vi.stubGlobal('document', { createElement, createElementNS });

    const ring = createSparklineRing(4);
    const { ctx, calls } = makeMockCanvasCtx(94, 24);

    // Push 6 samples into capacity-4 ring -> holds [30, 40, 50, 60] in chronological order.
    for (let i = 1; i <= 6; i++) ring.push(i * 10);
    expect(ring.capacity).toBe(4);
    expect(ring.length).toBe(4);

    ring.draw(ctx, { width: 94, height: 24, padding: 2, min: 0, max: 60 });
    const movesAndLines = calls.filter((c) => c.op === 'moveTo' || c.op === 'lineTo');
    expect(movesAndLines).toEqual([
      { op: 'moveTo', args: [2, 12] }, // 30 -> 50% height -> y = 2 + 20 * 0.5 = 12
      { op: 'lineTo', args: [32, 2 + 20 * (1 - 40 / 60)] },
      { op: 'lineTo', args: [62, 2 + 20 * (1 - 50 / 60)] },
      { op: 'lineTo', args: [92, 2] }, // 60 -> top -> y = 2
    ]);

    // Simulate 60 frames at 120 Hz (2 pushes per frame + draw).
    for (let f = 0; f < 60; f++) {
      ring.push(14 + (f % 5));
      ring.push(15 + (f % 3));
      ring.draw(ctx, { width: 94, height: 24 });
    }
    expect(createElement).toHaveBeenCalledTimes(0);
    expect(createElementNS).toHaveBeenCalledTimes(0);

    ring.clear();
    expect(ring.length).toBe(0);
  });
});
