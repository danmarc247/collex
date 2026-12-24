/**
 * Adaptive resolution: a slow governor on the render scale, driven by the time between frames.
 * Pure (no three, no DOM) so Node tests can feed it frame times.
 *
 * The scale multiplies the tier's base pixel ratio. It steps down by `down` when the smoothed
 * frame time stays over the budget for `overSeconds`, never below `floor`, and steps up by `up`
 * after `underSeconds` of frames on budget, never above 1. A step up that is followed by a step
 * down within `backoffWindow` seconds doubles the wait before the next step up (up to
 * `maxUnderSeconds`), so a scale on the edge does not see-saw.
 *
 * Frame time is compared with the larger of the tier's budget and the display's own refresh
 * interval: a 60 Hz screen cannot show 8.3 ms frames, so it is never "over" for that reason.
 */
export interface AdaptiveConfig {
  /** Frame target of the tier, ms (GAME.md, Quality bar). */
  budgetMs: number;
  /** Lowest scale, as a fraction of the tier's resolution. */
  floor: number;
  /** Multiplier applied on each step down. */
  down: number;
  /** Added on each step up. */
  up: number;
  /** Smoothed frame time above budget x overFactor counts as over. */
  overFactor: number;
  /** Smoothed frame time below budget x underFactor counts as on budget. */
  underFactor: number;
  overSeconds: number;
  underSeconds: number;
  maxUnderSeconds: number;
  backoffWindow: number;
  /** Weight of a new frame in the smoothed frame time. */
  smoothing: number;
}

export const ADAPTIVE_DEFAULTS: Omit<AdaptiveConfig, 'budgetMs'> = {
  floor: 0.6,
  down: 0.85,
  up: 0.05,
  overFactor: 1.1,
  underFactor: 1.08,
  overSeconds: 0.65,
  underSeconds: 4,
  maxUnderSeconds: 32,
  backoffWindow: 10,
  smoothing: 0.1,
};

/** A longer frame is a stall (tab switch, breakpoint, level load), unless slow frames led up to it. */
const STALL_MS = 250;
/** From this many frames over `SLOW_MS` in a row on, the computer itself is slow. */
const SLOW_RUN = 3;
const SLOW_MS = 100;

export interface AdaptiveResolution {
  /** Current scale, floor..1. */
  readonly scale: number;
  /** Smoothed frame time, ms. */
  readonly smoothedMs: number;
  /** Estimated display refresh interval, ms. */
  readonly refreshMs: number;
  /** Feeds one frame interval in ms. Returns true when the scale changed. */
  update(frameMs: number): boolean;
  /** Forgets the history (after a pause, a level load or a resize): no step until it refills. */
  reset(): void;
}

export function createAdaptiveResolution(
  config: Partial<AdaptiveConfig> & Pick<AdaptiveConfig, 'budgetMs'>,
): AdaptiveResolution {
  const c: AdaptiveConfig = { ...ADAPTIVE_DEFAULTS, ...config };
  let scale = 1;
  let smoothed = c.budgetMs;
  let refresh = 1000 / 60;
  let over = 0;
  let under = 0;
  let slowRun = 0;
  let wait = c.underSeconds;
  /** Seconds since the last step up; Infinity when there was none. */
  let sinceUp = Number.POSITIVE_INFINITY;

  const forget = () => {
    smoothed = Math.max(c.budgetMs, refresh);
    over = 0;
    under = 0;
  };

  return {
    get scale() {
      return scale;
    },
    get smoothedMs() {
      return smoothed;
    },
    get refreshMs() {
      return refresh;
    },
    reset() {
      forget();
      slowRun = 0;
    },
    update(intervalMs) {
      slowRun = intervalMs > SLOW_MS ? slowRun + 1 : 0;
      // A stall says nothing about the frame cost.
      if (!(intervalMs > 0) || (intervalMs > STALL_MS && slowRun < SLOW_RUN)) {
        forget();
        return false;
      }
      const frameMs = Math.min(intervalMs, STALL_MS);
      // Refresh interval: follows a shorter frame at once, and drifts back up slowly, capped at
      // 60 Hz (16.67 ms) so a GPU stuck at 30 fps never tricks the governor into a 30 Hz target.
      refresh = Math.min(frameMs, Math.min(1000 / 60, refresh + (frameMs - refresh) * 0.002));
      refresh = Math.min(50, Math.max(4, refresh));
      smoothed += (frameMs - smoothed) * c.smoothing;
      const seconds = frameMs / 1000;
      sinceUp += seconds;
      const budget = Math.max(c.budgetMs, refresh);
      if (smoothed > budget * c.overFactor) {
        over += seconds;
        under = 0;
      } else if (smoothed < budget * c.underFactor) {
        under += seconds;
        over = 0;
      } else {
        over = 0;
        under = 0;
      }
      if (over >= c.overSeconds && scale > c.floor) {
        if (sinceUp < c.backoffWindow) wait = Math.min(c.maxUnderSeconds, wait * 2);
        scale = Math.max(c.floor, scale * c.down);
        over = 0;
        under = 0;
        smoothed = budget;
        return true;
      }
      if (under >= wait && scale < 1) {
        scale = Math.min(1, scale + c.up);
        under = 0;
        sinceUp = 0;
        return true;
      }
      return false;
    },
  };
}
