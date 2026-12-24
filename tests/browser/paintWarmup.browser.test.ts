import { afterEach, describe, expect, test, vi } from 'vitest';
import { warmHudPaint } from '../../src/game/boot/paintWarmup';

const mounted = () => document.querySelector<HTMLElement>('[data-paint-warmup]');

describe('HUD paint prepared while loading', () => {
  afterEach(() => mounted()?.remove());

  test('a clip edge between two pixels cuts a solid mark, at every common display scale', () => {
    warmHudPaint(document.body, new AbortController().signal);
    const clip = mounted()?.firstElementChild as HTMLElement;
    const mark = clip.firstElementChild as HTMLElement;
    const box = clip.getBoundingClientRect();
    const cut = mark.getBoundingClientRect();
    expect(getComputedStyle(clip).overflow).toBe('hidden');
    // Otherwise the browser drops the clip and compiles a different, cheaper program.
    expect(cut.left).toBeLessThan(box.right);
    expect(cut.right).toBeGreaterThan(box.right);
    for (const dpr of [1, 1.25, 1.5, 1.75, 2, 2.5, 3]) {
      const part = (box.left * dpr) % 1;
      expect(part, `scale ${dpr}`).toBeGreaterThan(0.05);
      expect(part, `scale ${dpr}`).toBeLessThan(0.95);
    }
  });

  test('is painted above the loading screen but cannot be seen, read out or clicked', () => {
    warmHudPaint(document.body, new AbortController().signal);
    const el = mounted() as HTMLElement;
    const mark = el.querySelector('i') as HTMLElement;
    const alpha = Number(getComputedStyle(mark).backgroundColor.match(/, ([\d.]+)\)$/)?.[1]);
    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThanOrEqual(1 / 250);
    expect(getComputedStyle(el).visibility).toBe('visible');
    expect(Number(getComputedStyle(el).zIndex)).toBe(2147483647);
    expect(getComputedStyle(el).pointerEvents).toBe('none');
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });

  test('goes away when loading ends or fails', () => {
    const { signal } = new AbortController();
    const done = warmHudPaint(document.body, signal);
    const dropped = vi.spyOn(signal, 'removeEventListener');
    done();
    expect(mounted()).toBeNull();
    expect(dropped, 'keeps nothing alive for the rest of the session').toHaveBeenCalledOnce();
    const failed = new AbortController();
    warmHudPaint(document.body, failed.signal);
    failed.abort();
    expect(mounted()).toBeNull();
  });
});
