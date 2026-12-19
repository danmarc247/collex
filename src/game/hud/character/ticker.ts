/**
 * The one animation-frame loop of the character screen. Modules hand it D3 interpolators; it eases
 * them and stops as soon as nothing moves or the screen closes. Under reduced motion and in test mode
 * (`isReducedMotion`) every value takes its end state at once, in the same call.
 */
import { isReducedMotion } from '../../../engine/reducedMotion';
import { easeCubicOut } from './d3Adapter';

interface Job {
  start: number;
  dur: number;
  interp: (t: number) => unknown;
  apply: (v: unknown) => void;
}

export interface Ticker {
  /** Animate `apply(interp(t))` for t 0..1 over `ms`. A new job with the same key replaces the old one. */
  run<T>(key: string, interp: (t: number) => T, apply: (v: T) => void, ms?: number): void;
  /** The screen opened or closed. Closing finishes every job at its end state and cancels the frame. */
  setOpen(open: boolean): void;
  /** True while an animation frame is requested (test hook). */
  pending(): boolean;
}

export function createTicker(root: HTMLElement): Ticker {
  const jobs = new Map<string, Job>();
  let raf = 0;
  let open = false;
  /** Test hook on the root: "1" while a frame is requested. */
  const mark = () => {
    root.dataset.csAnim = raf ? '1' : '0';
  };

  const finishAll = () => {
    for (const j of jobs.values()) j.apply(j.interp(1));
    jobs.clear();
  };

  const frame = (now: number) => {
    raf = 0;
    if (!open) {
      finishAll();
      return;
    }
    for (const [key, j] of jobs) {
      if (j.start < 0) j.start = now;
      const t = Math.min(1, (now - j.start) / j.dur);
      j.apply(j.interp(easeCubicOut(t)));
      if (t >= 1) jobs.delete(key);
    }
    if (jobs.size > 0) raf = requestAnimationFrame(frame);
    mark();
  };

  return {
    run(key, interp, apply, ms = 420) {
      if (!open || isReducedMotion(root)) {
        jobs.delete(key);
        apply(interp(1));
        return;
      }
      jobs.set(key, {
        start: -1,
        dur: Math.max(1, ms),
        interp,
        apply: apply as (v: unknown) => void,
      });
      if (!raf) raf = requestAnimationFrame(frame);
      mark();
    },
    setOpen(o) {
      open = o;
      if (!o) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        finishAll();
        mark();
      }
    },
    pending: () => raf !== 0,
  };
}
