import { expect, test } from 'vitest';
import { createHudMelt } from '../../src/game/finale/hudMelt';

test('melts a copy of the interface, shows the cursor, and leaves the interface as it was', () => {
  const root = document.createElement('div');
  root.innerHTML = '<div class="hud" data-testid="hud-root"><b data-testid="hp">RETENTION INDEX</b></div>';
  document.body.append(root);
  const hud = root.firstElementChild as HTMLElement;
  const melt = createHudMelt(root);
  const run = (frames: number) => Array.from({ length: frames }, () => melt.update(1 / 60)).includes(true);
  const layer = () => root.querySelector<HTMLElement>('.hud-melt');

  melt.start(false);
  expect(run(110)).toBe(false);
  expect(getComputedStyle(hud).visibility).toBe('hidden');
  expect(layer()?.textContent).toMatch(/^[0-9A-FRETNIODX]{9} [0-9A-FRETNIODX]{5}$/);
  expect(layer()?.textContent).not.toBe('RETENTION INDEX');
  expect(root.querySelectorAll('[data-testid=hp]')).toHaveLength(1);
  expect(run(20)).toBe(false);
  expect(layer()?.textContent).toBe('>');
  expect(run(60)).toBe(true);
  expect(layer()).toBeNull();
  expect(getComputedStyle(hud).visibility).toBe('visible');
  expect(hud.textContent).toBe('RETENTION INDEX');

  // Reduced motion: no flickering text, only the cursor.
  melt.start(true);
  run(5);
  expect(layer()?.textContent).toBe('>');
  melt.dispose();
  expect(layer()).toBeNull();
  root.remove();
});
