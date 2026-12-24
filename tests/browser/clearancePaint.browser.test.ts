import { expect, test } from 'vitest';
import { SECTOR_CLEARANCE_HUD_CSS } from '../../src/game/hud/sectorClearanceHud/styles';

test('clearance paints both segmented fills without compiling a gradient on the first kill', () => {
  const root = document.createElement('div');
  root.className = 'sector-clearance-hud';
  root.style.cssText =
    '--ui-accent-primary:cyan;--ui-primary-line:blue;--ui-accent-warn:orange;--ui-warn-line:red';
  const style = document.createElement('style');
  style.textContent = SECTOR_CLEARANCE_HUD_CSS;
  const fill = document.createElement('div');
  fill.className = 'sc-fill';
  fill.style.width = '50%';
  root.append(style, fill);
  document.body.append(root);
  try {
    for (const [cleanup, color, stripe] of [
      [false, 'rgb(0, 255, 255)', 'rgb(0, 0, 255)'],
      [true, 'rgb(255, 165, 0)', 'rgb(255, 0, 0)'],
    ] as const) {
      root.classList.toggle('is-cleanup', cleanup);
      const paint = getComputedStyle(fill);
      expect(paint.backgroundImage).toBe('none');
      expect(paint.backgroundColor).toBe(color);
      const tick = getComputedStyle(fill, '::after');
      expect(tick.backgroundColor).toBe(stripe);
      expect(tick.width).toBe('2px');
      expect(tick.left).toBe('8px');
      expect(tick.boxShadow).toContain('310px');
    }
  } finally {
    root.remove();
  }
});
