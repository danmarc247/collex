/**
 * Decides which struck enemies light up. A body lights at most three times a second and only a few at
 * a time, so an area attack into a crowd never turns into a flicker. The light itself is drawn by
 * jointedBatch.ts from one number per figure.
 */
import { FLASH_TIME } from './tuning';

export const HIT_FLASH = {
  /** Seconds between two flashes of one figure: three a second at most. */
  gap: 1 / 3,
  /** Figures lit at the same time. */
  most: 6,
  /** Light added at the start of a flash, linear RGB: warm, never white. */
  color: [0.85, 0.42, 0.12],
} as const;

export class HitFlashes {
  private readonly shownAt = new WeakMap<object, number>();
  /** Start times of the flashes that still burn. */
  private readonly burning: number[] = [];

  /**
   * Light of `figure`, 0 to 1. `struckAt` is the time of its latest hit and `now` the frame time, both
   * in seconds. `off` (reduced flashing) shows none.
   */
  read(figure: object, struckAt: number, now: number, off: boolean): number {
    if (off) return 0;
    let shown = this.shownAt.get(figure) ?? Number.NEGATIVE_INFINITY;
    if (struckAt > shown && now - struckAt < FLASH_TIME && now - shown >= HIT_FLASH.gap && this.room(now)) {
      shown = now;
      this.shownAt.set(figure, now);
      this.burning.push(now);
    }
    return Math.max(0, 1 - (now - shown) / FLASH_TIME);
  }

  private room(now: number): boolean {
    while (this.burning.length > 0 && now - (this.burning[0] as number) >= FLASH_TIME) this.burning.shift();
    return this.burning.length < HIT_FLASH.most;
  }
}
