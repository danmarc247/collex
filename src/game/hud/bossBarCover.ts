/**
 * Makes the boss bar see-through while the boss stands behind it. The place of the bar is measured only
 * after its layout has changed, never in a frame.
 */
import { toggleClass } from './dom';
import { boxesMeet, type ScreenBox } from './screenBox';

/** The boss must be this far from the bar before the bar turns solid again, so that it does not flicker. */
const LEAVE_GAP = 16;

export function createBossBarCover(el: HTMLElement) {
  let bar: ScreenBox | null = null;
  let through = false;
  const measure = (): void => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    bar = right > left && bottom > top ? { left, top, right, bottom } : null;
  };
  // The first call comes once the bar is laid out; the parent grows when a line above the bar appears.
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  sizes?.observe(el);
  let column: Element | null = null;

  return {
    update(boss: Readonly<ScreenBox> | null | undefined): void {
      if (sizes && column !== el.parentElement) {
        if (column) sizes.unobserve(column);
        column = el.parentElement;
        if (column) sizes.observe(column);
      }
      const next = !!boss && !!bar && boxesMeet(bar, boss, through ? LEAVE_GAP : 0);
      if (next === through) return;
      through = next;
      toggleClass(el, 'is-see-through', through);
    },
    dispose: () => sizes?.disconnect(),
  };
}
