import { afterEach, describe, expect, test, vi } from 'vitest';
import { createViewportCache, type ViewportRectLike } from '../../../src/engine/viewportCache';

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
