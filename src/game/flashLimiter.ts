/**
 * The one place that decides how bright the full-screen flash and the colour-shift pulse are.
 *
 * Photosensitive safety: flashes start at most 3 times per second, whatever their cause, and never exceed
 * an opacity of 0.25. A cause that arrives too early extends the running flash without raising it.
 * With *Reduce flashing* on there is no flash and no pulse at all.
 */
export const FLASH_LIMIT = {
  /** Highest opacity of a full-screen flash. */
  maxOpacity: 0.25,
  /** Seconds between two starts: a little over a third, so no second holds a fourth start. */
  minInterval: 0.35,
  /** Loss of opacity per second. */
  flashFade: 1.8,
  /** Loss of pulse per second. */
  pulseFade: 2.5,
} as const;

export interface FlashLimiter {
  /** Opacity of the full-screen flash now. */
  readonly level: number;
  readonly color: number;
  /** Strength of the colour shift now, 0..1. */
  readonly pulse: number;
  /** Flashes started so far. */
  readonly starts: number;
  flash(opacity: number, color: number): void;
  addPulse(amount: number): void;
  /** Once per rendered frame, before the values are read. */
  update(dt: number, reduceFlashing: boolean): void;
}

export function createFlashLimiter(): FlashLimiter {
  let level = 0;
  let color = 0xffffff;
  let pulse = 0;
  let starts = 0;
  let sinceStart = Number.POSITIVE_INFINITY;
  let extended = false;

  return {
    get level() {
      return level;
    },
    get color() {
      return color;
    },
    get pulse() {
      return pulse;
    },
    get starts() {
      return starts;
    },
    flash(opacity, hex) {
      if (sinceStart < FLASH_LIMIT.minInterval) {
        extended = true;
        return;
      }
      level = Math.max(level, Math.min(FLASH_LIMIT.maxOpacity, opacity));
      color = hex;
      starts++;
      sinceStart = 0;
    },
    addPulse(amount) {
      pulse = Math.max(pulse, amount);
    },
    update(dt, reduceFlashing) {
      sinceStart += dt;
      if (reduceFlashing) {
        level = 0;
        pulse = 0;
      } else {
        if (!extended) level = Math.max(0, level - dt * FLASH_LIMIT.flashFade);
        pulse = Math.max(0, pulse - dt * FLASH_LIMIT.pulseFade);
      }
      extended = false;
    },
  };
}
