/**
 * Zero-layout-thrash viewport bounds cache.
 *
 * `createViewportCache(el)` caches `{ left, top, width, height }` via `ResizeObserver`
 * (with a safe fallback when `ResizeObserver` or `window` is absent in Node tests) so
 * pointer-move, wheel, and render-tick paths never trigger `getBoundingClientRect()` or
 * `clientWidth`/`clientHeight` reflows.
 */

export interface ViewportBounds {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface ViewportRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewportTarget {
  getBoundingClientRect?: () => ViewportRectLike;
  clientWidth?: number;
  clientHeight?: number;
}

export interface ViewportCache {
  /** Returns cached `{ left, top, width, height }` without forcing layout in steady state. */
  read(): ViewportBounds;
  /** Marks the cache stale so the next `read()` refreshes from the target element. */
  invalidate(): void;
  /** Disconnects `ResizeObserver` and removes window listeners. */
  dispose(): void;
}

function finiteOr(v: number | undefined, fallback: number): number {
  return v !== undefined && Number.isFinite(v) ? v : fallback;
}

export function createViewportCache(el: ViewportTarget): ViewportCache {
  const bounds = { left: 0, top: 0, width: 0, height: 0 };
  let dirty = false;
  let disposed = false;

  const measure = () => {
    if (disposed) return;
    if (typeof el.getBoundingClientRect === 'function') {
      const r = el.getBoundingClientRect();
      bounds.left = finiteOr(r.left, 0);
      bounds.top = finiteOr(r.top, 0);
      bounds.width = finiteOr(r.width, 0);
      bounds.height = finiteOr(r.height, 0);
    } else {
      bounds.left = 0;
      bounds.top = 0;
      bounds.width = finiteOr(el.clientWidth, 0);
      bounds.height = finiteOr(el.clientHeight, 0);
    }
    dirty = false;
  };

  // Measure once up front so steady-state read() calls invoke getBoundingClientRect() zero times.
  measure();

  const ac = new AbortController();

  let ro: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver((entries) => {
      if (disposed) return;
      if (typeof el.getBoundingClientRect === 'function') {
        measure();
        return;
      }
      const entry = entries[0];
      if (entry) {
        bounds.width = finiteOr(entry.contentRect.width, bounds.width);
        bounds.height = finiteOr(entry.contentRect.height, bounds.height);
        dirty = false;
      } else {
        dirty = true;
      }
    });
    ac.signal.addEventListener('abort', () => ro?.disconnect(), { once: true });
    ro.observe(el as Element);
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    const onWindowChange = () => {
      if (!disposed) dirty = true;
    };
    window.addEventListener('resize', onWindowChange, { passive: true, signal: ac.signal });
    window.addEventListener('scroll', onWindowChange, {
      passive: true,
      capture: true,
      signal: ac.signal,
    });
  }

  return {
    read(): ViewportBounds {
      if (dirty && !disposed) measure();
      return bounds;
    },
    invalidate(): void {
      if (!disposed) dirty = true;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      ac.abort();
      ro = null;
    },
  };
}
