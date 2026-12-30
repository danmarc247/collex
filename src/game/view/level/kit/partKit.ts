/** Animated effect ids read by the kit materials. */
export const FX = {
  NONE: 0,
  /** CRT screen: scanlines, rolling bar, flicker. */
  SCREEN: 1,
  /** Blinking indicator LED. */
  BLINK: 2,
  /** Exit lift ring: pulse, colour from the exit-open uniform. */
  EXIT_RING: 3,
  /** Rotating beacon sweep around the part's uv origin. */
  BEACON: 4,
  /** Flame tongues (noise flicker), for barrel fires. */
  FLAME: 5,
  /** Glow driven by the per-instance light level (fixtures). */
  LAMP: 6,
  FAULT: 7,
} as const;

/** Detail texture ids read by the kit materials. */
export const DETAIL = { NONE: 0, RUST: 1, PLYWOOD: 2, PLASTIC: 3 } as const;
