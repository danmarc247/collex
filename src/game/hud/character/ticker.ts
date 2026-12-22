/**
 * The one animation-frame loop of the character screen. Modules hand it D3 interpolators; it eases
 * them and stops as soon as nothing moves or the screen closes. Under reduced motion and in test mode
 * (`isReducedMotion`) every value takes its end state at once, in the same call.
 */
import { isReducedMotion } from '../../../engine/reducedMotion';

/** Same curve as d3-ease; written here so the start download needs no d3. */
export const easeCubicOut = (t: number): number => 1 - (1 - t) ** 3;

interface Job {
  start: number;
  elapsed: number;
  dur: number;
  interp: (t: number) => unknown;
  apply: (v: unknown) => void;
}

export interface Ticker {
  /** Animate `apply(interp(t))` for t 0..1 over `ms`. A new job with the same key replaces the old one. */
  run<T>(key: string, interp: (t: number) => T, apply: (v: T) => void, ms?: number): void;
  /** The screen opened or closed. Closing finishes every job at its end state and cancels the frame. */
  setOpen(open: boolean): void;
  /** Pause or resume active jobs (e.g. on tab switch or panel hide) without settling them. */
  setPaused(paused: boolean): void;
  /** True while an animation frame is requested (test hook). */
  pending(): boolean;
  /** Cancel pending frames and detach document listeners. */
  dispose?(): void;
}

function isDocumentHidden(): boolean {
  if (typeof document === 'undefined') return false;
  return document.hidden === true || document.visibilityState === 'hidden';
}

export function createTicker(root: HTMLElement): Ticker & { dispose(): void } {
  const jobs = new Map<string, Job>();
  const ac = new AbortController();
  let raf = 0;
  let open = false;
  let paused = false;
  let disposed = false;
  let docHidden = isDocumentHidden();
  let lastNow = -1;

  const isPaused = () => paused || docHidden;

  /** Test hook on the root: "1" while a frame is requested. */
  const mark = () => {
    root.dataset.csAnim = raf ? '1' : '0';
  };

  const cancelRaf = () => {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const pauseJobs = () => {
    for (const j of jobs.values()) {
      if (j.start >= 0 && lastNow >= j.start) {
        j.elapsed += lastNow - j.start;
      }
      j.start = -1;
    }
  };

  const finishAll = () => {
    for (const j of jobs.values()) j.apply(j.interp(1));
    jobs.clear();
  };

  const frame = (now: number) => {
    raf = 0;
    lastNow = now;
    if (disposed) return;
    if (!open) {
      finishAll();
      mark();
      return;
    }
    if (isPaused()) {
      pauseJobs();
      mark();
      return;
    }
    for (const [key, j] of jobs) {
      if (j.start < 0) j.start = now;
      const elapsed = j.elapsed + Math.max(0, now - j.start);
      const t = Math.min(1, elapsed / j.dur);
      j.apply(j.interp(easeCubicOut(t)));
      if (t >= 1) jobs.delete(key);
    }
    if (open && !isPaused() && jobs.size > 0 && !raf) {
      raf = requestAnimationFrame(frame);
    }
    mark();
  };

  const syncPause = () => {
    if (disposed) return;
    if (isPaused()) {
      cancelRaf();
      pauseJobs();
      mark();
    } else if (open && jobs.size > 0 && !raf) {
      raf = requestAnimationFrame(frame);
      mark();
    }
  };

  const onVisibilityChange = () => {
    if (disposed || ac.signal.aborted) return;
    docHidden = isDocumentHidden();
    syncPause();
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange, { signal: ac.signal });
  }

  return {
    run(key, interp, apply, ms = 420) {
      if (disposed) return;
      if (!open || isReducedMotion(root)) {
        jobs.delete(key);
        apply(interp(1));
        return;
      }
      docHidden = isDocumentHidden();
      jobs.set(key, {
        start: -1,
        elapsed: 0,
        dur: Math.max(1, ms),
        interp,
        apply: apply as (v: unknown) => void,
      });
      if (!isPaused() && !raf) raf = requestAnimationFrame(frame);
      mark();
    },
    setOpen(o) {
      if (disposed) return;
      open = o;
      docHidden = isDocumentHidden();
      if (!o) {
        cancelRaf();
        finishAll();
        mark();
      } else if (!isPaused() && jobs.size > 0 && !raf) {
        raf = requestAnimationFrame(frame);
        mark();
      }
    },
    setPaused(p) {
      if (disposed) return;
      paused = p;
      syncPause();
    },
    pending: () => raf !== 0,
    dispose() {
      if (disposed) return;
      disposed = true;
      open = false;
      cancelRaf();
      jobs.clear();
      mark();
      ac.abort();
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    },
  };
}
