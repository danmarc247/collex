import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/game/base.css';
import { createHud, createHudStore } from '../../src/game/hud';
import { startIntroLoader } from '../../src/game/hud/introLoader';
import type { HudIntents } from '../../src/game/hud/state';

const intents: HudIntents = {
  command: () => {},
  flow: () => {},
  openStation: () => {},
  toggleInventory: () => {},
  settings: () => {},
  uiSound: () => {},
};

let cleanup: (() => void) | null = null;
afterEach(async () => {
  cleanup?.();
  await page.viewport(1280, 720);
});

/** Buttons of the title that a click at their centre does not reach, after scrolling to them. */
function blocked(host: HTMLElement): string[] {
  const out: string[] = [];
  for (const el of host.querySelectorAll<HTMLElement>('.dlg-title-screen button')) {
    if ((el as HTMLButtonElement).disabled) continue;
    el.scrollIntoView({ block: 'center' });
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    if (!el.contains(hit))
      out.push(`${el.dataset.testid ?? el.textContent} <- ${hit?.className || hit?.tagName}`);
  }
  return out;
}

test.each([
  [640, 360],
  [1280, 720],
])('Title is usable as soon as it is shown, without waiting for animation frames: %i x %i', async (w, h) => {
  await page.viewport(w, h);
  const host = document.createElement('div');
  host.id = 'hud';
  document.body.append(host);
  const loader = startIntroLoader(true);
  const hud = createHud(host, createHudStore(), intents);
  cleanup = () => {
    loader.dispose();
    hud.dispose();
    host.remove();
    document.body.classList.remove('intro-reveal');
  };
  // A slow machine: hardly any animation frame arrives.
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  loader.finish();
  // The fade-in takes just over a second; a loaded machine starts it late.
  const until = performance.now() + 6000;
  let result = blocked(host);
  while (result.length && performance.now() < until) {
    await new Promise((r) => setTimeout(r, 100));
    result = blocked(host);
  }
  window.requestAnimationFrame = raf;
  expect(result).toEqual([]);
});
