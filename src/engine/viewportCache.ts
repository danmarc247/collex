/**
 * Zero-layout-thrash viewport bounds cache and zero-allocation Canvas2D sparkline helper.
 *
 * `createViewportCache(el)` caches `{ left, top, width, height }` via `ResizeObserver`
 * (with a safe fallback when `ResizeObserver` or `window` is absent in Node tests) so
 * pointer-move, wheel, and render-tick paths never trigger `getBoundingClientRect()` or
 * `clientWidth`/`clientHeight` reflows.
 *
 * `drawCanvasSparkline(ctx, samples, opts)` renders high-frequency telemetry directly to
 * Canvas2D with zero per-tick allocations and zero SVG DOM nodes.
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

  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;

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
    ro.observe(el as Element);
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    const onWindowChange = () => {
      if (!disposed) dirty = true;
    };
    const listenerOpts = ac ? { signal: ac.signal, passive: true } : { passive: true };
    window.addEventListener('resize', onWindowChange, listenerOpts);
    window.addEventListener('scroll', onWindowChange, {
      ...listenerOpts,
      capture: true,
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
      ro?.disconnect();
      ro = null;
      ac?.abort();
    },
  };
}

export interface CanvasSparklineContext {
  canvas?: { width: number; height: number } | null;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  fillStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  clearRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  stroke(): void;
  fill(): void;
}

export interface SparklineOptions {
  width?: number;
  height?: number;
  padding?: number;
  min?: number;
  max?: number;
  stroke?: string;
  lineWidth?: number;
  fill?: string;
  threshold?: number;
  thresholdColor?: string;
  clear?: boolean;
  start?: number;
  count?: number;
}

const DEFAULT_STROKE = '#38bdf8';
const DEFAULT_THRESHOLD_COLOR = 'rgba(255, 36, 66, 0.45)';
const EMPTY_OPTS: SparklineOptions = {};

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function mapY(v: number, lo: number, span: number, pad: number, innerH: number): number {
  if (span <= 0) return pad + innerH * 0.5;
  const t = clamp01((v - lo) / span);
  return pad + innerH * (1 - t);
}

function drawSparklineRange(
  ctx: CanvasSparklineContext,
  samples: ArrayLike<number>,
  opts: SparklineOptions,
  startRaw: number,
  countRaw: number,
): void {
  const w = opts.width ?? ctx.canvas?.width ?? 120;
  const h = opts.height ?? ctx.canvas?.height ?? 32;
  if (!(w > 0 && h > 0)) return;

  if (opts.clear !== false) ctx.clearRect(0, 0, w, h);

  const cap = samples.length;
  if (cap <= 0) return;

  const count = countRaw < cap ? (countRaw > 0 ? countRaw | 0 : 0) : cap;
  if (count <= 0) return;

  const start = ((startRaw % cap) + cap) % cap;

  let dataMin = Infinity;
  let dataMax = -Infinity;
  let validCount = 0;

  for (let i = 0; i < count; i++) {
    const idx = (start + i) % cap;
    const v = samples[idx];
    if (v === undefined || !Number.isFinite(v)) continue;
    if (v < dataMin) dataMin = v;
    if (v > dataMax) dataMax = v;
    validCount++;
  }
  if (validCount === 0) return;

  const lo = opts.min !== undefined && Number.isFinite(opts.min) ? opts.min : dataMin;
  const hi = opts.max !== undefined && Number.isFinite(opts.max) ? opts.max : dataMax;
  const span = hi - lo;

  const rawPad = opts.padding ?? 2;
  const maxPad = Math.min(w, h) * 0.45;
  const pad = Math.max(0, Math.min(maxPad, rawPad));
  const innerW = Math.max(1, w - pad * 2);
  const innerH = Math.max(1, h - pad * 2);

  if (opts.threshold !== undefined && Number.isFinite(opts.threshold)) {
    const ty = mapY(opts.threshold, lo, span, pad, innerH);
    ctx.strokeStyle = opts.thresholdColor ?? DEFAULT_THRESHOLD_COLOR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, ty);
    ctx.lineTo(pad + innerW, ty);
    ctx.stroke();
  }

  const stepX = count > 1 ? innerW / (count - 1) : 0;

  if (opts.fill) {
    ctx.fillStyle = opts.fill;
    ctx.beginPath();
    let started = false;
    let firstX = pad;
    let lastX = pad;
    const baseY = pad + innerH;

    for (let i = 0; i < count; i++) {
      const idx = (start + i) % cap;
      const v = samples[idx];
      if (v === undefined || !Number.isFinite(v)) {
        if (started) {
          ctx.lineTo(lastX, baseY);
          ctx.lineTo(firstX, baseY);
          ctx.closePath();
          started = false;
        }
        continue;
      }
      const x = count === 1 ? pad : pad + i * stepX;
      const y = mapY(v, lo, span, pad, innerH);
      if (!started) {
        ctx.moveTo(x, y);
        firstX = x;
        lastX = x;
        started = true;
      } else {
        ctx.lineTo(x, y);
        lastX = x;
      }
    }
    if (started) {
      if (count === 1) {
        lastX = pad + innerW;
        ctx.lineTo(lastX, mapY(samples[start] ?? lo, lo, span, pad, innerH));
      }
      ctx.lineTo(lastX, baseY);
      ctx.lineTo(firstX, baseY);
      ctx.closePath();
    }
    ctx.fill();
  }

  ctx.strokeStyle = opts.stroke ?? DEFAULT_STROKE;
  ctx.lineWidth = opts.lineWidth ?? 1.5;
  ctx.beginPath();

  if (count === 1) {
    const v = samples[start];
    if (v !== undefined && Number.isFinite(v)) {
      const y = mapY(v, lo, span, pad, innerH);
      ctx.moveTo(pad, y);
      ctx.lineTo(pad + innerW, y);
      ctx.stroke();
    }
    return;
  }

  let started = false;
  for (let i = 0; i < count; i++) {
    const idx = (start + i) % cap;
    const v = samples[idx];
    if (v === undefined || !Number.isFinite(v)) {
      started = false;
      continue;
    }
    const x = pad + i * stepX;
    const y = mapY(v, lo, span, pad, innerH);
    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.lineTo(x, y);
    }
  }
  if (started || validCount > 0) ctx.stroke();
}

export function drawCanvasSparkline(
  ctx: CanvasSparklineContext,
  samples: ArrayLike<number>,
  opts: SparklineOptions = EMPTY_OPTS,
): void {
  drawSparklineRange(ctx, samples, opts, opts.start ?? 0, opts.count ?? samples.length);
}

export interface SparklineRing {
  readonly capacity: number;
  readonly length: number;
  readonly data: Float32Array;
  push(value: number): void;
  clear(): void;
  draw(ctx: CanvasSparklineContext, opts?: Omit<SparklineOptions, 'start' | 'count'>): void;
}

export function createSparklineRing(capacity: number): SparklineRing {
  const cap = Math.max(1, capacity | 0);
  const data = new Float32Array(cap);
  let head = 0;
  let len = 0;

  return {
    get capacity() {
      return cap;
    },
    get length() {
      return len;
    },
    data,
    push(value: number): void {
      data[head] = value;
      head = (head + 1) % cap;
      if (len < cap) len++;
    },
    clear(): void {
      head = 0;
      len = 0;
    },
    draw(ctx: CanvasSparklineContext, opts: Omit<SparklineOptions, 'start' | 'count'> = EMPTY_OPTS): void {
      const start = len < cap ? 0 : head;
      drawSparklineRange(ctx, data, opts, start, len);
    },
  };
}
