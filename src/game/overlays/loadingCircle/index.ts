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
const MAX_PIXELS_ACROSS = 1280;

type Order = Exclude<CircleOrder, { type: 'start' }>;

let worker: Worker | null = null;
let workerBroken = false;
const workerErrorListeners = new Set<() => void>();

function handleWorkerCrash(): void {
  if (workerBroken && !worker) return;
  workerBroken = true;
  worker = null;
  for (const notify of [...workerErrorListeners]) notify();
}

function circleWorker(): Worker | null {
  if (workerBroken || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
  if (worker) return worker;
  try {
    const created = new Worker(new URL('./circle.worker.ts', import.meta.url), { type: 'module' });
    created.addEventListener('error', handleWorkerCrash);
    created.addEventListener('messageerror', handleWorkerCrash);
    worker = created;
  } catch {
    workerBroken = true;
  }
  return worker;
}

function size(): { width: number; height: number } {
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 720;
  const scale = Math.min(window.devicePixelRatio || 1, 1, MAX_PIXELS_ACROSS / Math.max(w, h));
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
    holdAtFull: plan === 'travel',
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
    const onWorkerError = () => {
      news('full');
      news('gone');
    };
    workerErrorListeners.add(onWorkerError);
    listeners.signal.addEventListener('abort', () => workerErrorListeners.delete(onWorkerError), {
      once: true,
    });
    offscreen.addEventListener('message', (e: MessageEvent<CircleNews>) => news(e.data), {
      signal: listeners.signal,
    });
    const start: CircleOrder = { type: 'start', canvas: off, ...size(), look, steps };
    try {
      offscreen.postMessage(start, [off]);
      send = (order) => {
        if (worker === offscreen && !workerBroken) offscreen.postMessage(order);
      };
    } catch {
      handleWorkerCrash();
    }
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
