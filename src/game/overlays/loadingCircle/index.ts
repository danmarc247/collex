/**
 * The loading circle on the page. The picture is drawn in a worker, so it runs smoothly while the page
 * downloads, builds and compiles. The page only says which step has begun.
 */
import type { CircleLook, CircleNews, CircleOrder } from './messages';
import { type LoadStep, rememberedSteps, rememberTimes } from './progress';
import { runCircle } from './run';

export interface LoadingCircle {
  begin(step: string): void;
  part(done: number): void;
  calm(on: boolean): void;
  /** Runs the number to 100. Resolves when it is there and the game behind may be shown. */
  finish(): Promise<void>;
  /** Opens the circle onto the game. Resolves when it has left the picture. */
  open(): Promise<void>;
  dispose(): void;
}

export interface CircleOptions extends CircleLook {
  /** Name of the plan, to keep its times. */
  readonly plan: string;
  progress?(percent: number): void;
  readonly steps: readonly LoadStep[];
}

/** A painter that has died must not lock the game. */
const FULL_WAIT_MS = 8000;
const OPEN_WAIT_MS = 1500;
const MAX_PIXELS_ACROSS = 1920;

type Order = Exclude<CircleOrder, { type: 'start' }>;

let worker: Worker | null = null;
let workerBroken = false;

function circleWorker(): Worker | null {
  if (workerBroken || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./circle.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    workerBroken = true;
  }
  return worker;
}

/** File of the thin figures, as the style sheet of the page names it. */
function figureFont(): string | undefined {
  for (const sheet of document.styleSheets ?? []) {
    try {
      for (const rule of sheet.cssRules) {
        if (!(rule instanceof CSSFontFaceRule)) continue;
        const { style } = rule;
        if (!/Inter/.test(style.getPropertyValue('font-family'))) continue;
        if (style.getPropertyValue('font-weight') !== '200') continue;
        if (!/U\+0?0?20-7E/i.test(style.getPropertyValue('unicode-range'))) continue;
        const file = /url\("?([^")]+)"?\)/.exec(style.getPropertyValue('src'))?.[1];
        if (file) return new URL(file, sheet.href ?? document.baseURI).href;
      }
    } catch {
      // A sheet of another host cannot be read.
    }
  }
  return undefined;
}

function size(): { width: number; height: number } {
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 720;
  const scale = Math.min(window.devicePixelRatio || 1, 1.5, MAX_PIXELS_ACROSS / Math.max(w, h));
  return { width: Math.max(2, Math.round(w * scale)), height: Math.max(2, Math.round(h * scale)) };
}

export function mountLoadingCircle(parent: HTMLElement, opts: CircleOptions): LoadingCircle {
  const canvas = document.createElement('canvas');
  canvas.className = 'loading-circle';
  canvas.setAttribute('aria-hidden', 'true');
  parent.append(canvas);
  const { seed, calm, still, plan } = opts;
  const look: CircleLook = {
    seed,
    calm,
    still,
    boot: plan === 'boot',
    externalDigits: plan === 'travel' && !!opts.progress,
  };
  const steps = rememberedSteps(plan, opts.steps);
  const listeners = new AbortController();
  const waiting = new Map<CircleNews, () => void>();
  const heard = new Set<CircleNews>();
  let disposed = false;

  const news = (what: CircleNews): void => {
    if (typeof what === 'number') {
      opts.progress?.(what);
      return;
    }
    heard.add(what);
    waiting.get(what)?.();
  };
  const hear = (what: CircleNews, limit: number): Promise<void> => {
    if (disposed || heard.has(what)) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        waiting.delete(what);
        resolve();
      };
      const timer = setTimeout(done, limit);
      waiting.set(what, done);
    });
  };

  let send: (order: Order) => void = () => {};
  const offscreen = typeof canvas.transferControlToOffscreen === 'function' ? circleWorker() : null;
  if (offscreen) {
    const off = canvas.transferControlToOffscreen();
    offscreen.addEventListener('message', (e: MessageEvent<CircleNews>) => news(e.data), {
      signal: listeners.signal,
    });
    const start: CircleOrder = { type: 'start', canvas: off, font: figureFont(), ...size(), look, steps };
    offscreen.postMessage(start, [off]);
    send = (order) => offscreen.postMessage(order);
  } else {
    Object.assign(canvas, size());
    const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (ctx) send = runCircle(ctx, look, steps, news);
    else {
      news('full');
      news('gone');
    }
  }
  window.addEventListener?.('resize', () => send({ type: 'size', ...size() }), { signal: listeners.signal });

  const times: Record<string, number> = {};
  let step = '';
  let since = 0;
  const close = () => {
    if (step) times[step] = (times[step] ?? 0) + performance.now() - since;
    since = performance.now();
  };

  return {
    begin(id) {
      if (disposed) return;
      close();
      step = id;
      send({ type: 'begin', id });
    },
    part: (done) => void (disposed || send({ type: 'part', done })),
    calm: (on) => void (disposed || send({ type: 'calm', calm: on })),
    finish() {
      if (disposed) return Promise.resolve();
      close();
      step = '';
      rememberTimes(plan, times);
      send({ type: 'finish' });
      return hear('full', document.hidden ? 1600 : FULL_WAIT_MS);
    },
    open() {
      if (disposed || still) return Promise.resolve();
      send({ type: 'open' });
      return hear('gone', OPEN_WAIT_MS);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      send({ type: 'stop' });
      listeners.abort();
      for (const done of [...waiting.values()]) done();
      canvas.remove();
    },
  };
}
