import { afterEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/game/base.css';
import { createHud, createHudStore } from '../../src/game/hud';
import type { HudIntents } from '../../src/game/hud/state';
import { startIntroLoader } from '../../src/game/overlays/introLoader';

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
    if ((el as HTMLButtonElement).disabled || !el.checkVisibility()) continue;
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
  try {
    loader.finish();
    // The fade-in takes just over a second; a loaded machine starts it late.
    await vi.waitFor(
      () => {
        expect(host.querySelectorAll('.dlg-title-screen button').length).toBeGreaterThan(0);
        expect(blocked(host)).toEqual([]);
      },
      { timeout: 6000 },
    );
  } finally {
    window.requestAnimationFrame = raf;
  }
});
