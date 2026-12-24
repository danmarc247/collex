/**
 * Tells when the picture has stayed below a frame rate for a while. Pure: the caller feeds it frame
 * intervals and leaves out those that say nothing about play (loading, hidden tab, menus).
 */
export interface SlowFrames {
  /** Feeds one frame interval in ms. True once the rate stayed below the limit for the whole time. */
  frame(ms: number): boolean;
  /** Something else than play took the time: start again from zero. */
  reset(): void;
}

/** The rate is judged once a second, so single hitches and single quick frames do not matter. */
const WINDOW_MS = 1000;

export function createSlowFrames({ fps = 20, seconds = 10 } = {}): SlowFrames {
  let windowMs = 0;
  let frames = 0;
  let slowMs = 0;
  return {
    frame(ms) {
      // One frame fills one window at most: a computer waking up is not ten slow seconds.
      windowMs += Math.min(Math.max(ms, 0), WINDOW_MS);
      frames++;
      if (windowMs < WINDOW_MS) return false;
      slowMs = (frames * 1000) / windowMs < fps ? slowMs + windowMs : 0;
      windowMs = 0;
      frames = 0;
      return slowMs >= seconds * 1000;
    },
    reset() {
      windowMs = 0;
      frames = 0;
      slowMs = 0;
    },
  };
}
