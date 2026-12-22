import { afterEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/game/base.css';
import { createHud, createHudStore } from '../../src/game/hud';
import type { HudIntents } from '../../src/game/hud/state';

const intents: HudIntents = {
  command: () => {},
  flow: () => {},
  openStation: () => {},
  toggleInventory: () => {},
  settings: () => {},
  uiSound: () => {},
};

let dispose: (() => void) | null = null;
afterEach(() => dispose?.());

describe('title screen in a short window (Collex-dr1y)', () => {
  test('scrolling brings character creation within reach of a click', async () => {
    await page.viewport(1280, 600);
    const host = document.createElement('div');
    host.id = 'hud';
    document.body.append(host);
    const hud = createHud(host, createHudStore(), intents);
    dispose = () => {
      hud.dispose();
      host.remove();
    };

    await expect.poll(() => host.querySelector('.dlg-title-screen')).toBeTruthy();
    const card = host.querySelector<HTMLElement>('[data-testid=title-screen]') as HTMLElement;
    const skip = host.querySelector<HTMLElement>('[data-testid=roster-create-5]') as HTMLElement;
    // The title menu fades in with GSAP and takes no clicks until then, hence the poll.
    await expect
      .poll(
        () => {
          card.scrollTop = card.scrollHeight;
          const box = skip.getBoundingClientRect();
          return skip.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        },
        { timeout: 10_000 },
      )
      .toBe(true);
  });
});
