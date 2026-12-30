import '../../src/game/hud/hud.css';
import { afterEach, expect, test } from 'vitest';
import { createRehearsal, REHEARSAL_FRAMES } from '../../src/game/hud/inventory/rehearsal';

let hud: HTMLElement;
afterEach(() => hud.remove());

const frame = () => new Promise(requestAnimationFrame);

function panel(): HTMLElement {
  hud = document.createElement('div');
  hud.className = 'hud';
  // The closing motion of a screen style must not play when the panel goes away again.
  hud.dataset.screenMotion = 'on';
  hud.dataset.screenLeave = 'on';
  const el = document.createElement('section');
  el.className = 'dlg dlg-inventory';
  el.hidden = true;
  el.textContent = 'bag';
  hud.append(el);
  document.body.append(hud);
  return el;
}

test('a closed panel is laid out and painted for a few frames, but cannot be seen, focused or clicked', async () => {
  const el = panel();
  createRehearsal(el).start();
  await frame();
  await frame();
  const style = getComputedStyle(el);
  expect(el.getBoundingClientRect().height).toBeGreaterThan(0);
  // Fully transparent content is not painted, so it would prepare nothing.
  expect(Number(style.opacity)).toBeGreaterThan(0);
  expect(Number(style.opacity)).toBeLessThanOrEqual(1 / 250);
  expect(style.pointerEvents).toBe('none');
  expect(el.hidden).toBe(true);
  expect(el.hasAttribute('inert')).toBe(true);
  for (let i = 0; i < REHEARSAL_FRAMES + 1; i++) await frame();
  expect(getComputedStyle(el).display).toBe('none');
  expect(el.hasAttribute('inert')).toBe(false);
});

test('opening during the rehearsal shows the panel as usual at once', async () => {
  const el = panel();
  const rehearsal = createRehearsal(el);
  rehearsal.start();
  await frame();
  await frame();
  rehearsal.stop();
  el.hidden = false;
  expect(el.hasAttribute('data-rehearsal')).toBe(false);
  expect(el.hasAttribute('inert')).toBe(false);
  expect(getComputedStyle(el).opacity).toBe('1');
  await frame();
  await frame();
  expect(getComputedStyle(el).display).toBe('flex');
});
