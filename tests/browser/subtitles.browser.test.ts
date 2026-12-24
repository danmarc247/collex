import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createInput, type InputState } from '../../src/engine/input';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';

const intents: HudIntents = {
  command: () => {},
  flow: () => {},
  openStation: () => {},
  toggleInventory: () => {},
  settings: () => {},
  uiSound: () => {},
};

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;

beforeEach(() => {
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0';
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, intents);
  store.setState({ flow: 'playing' });
});
afterEach(async () => {
  hud.dispose();
  host.remove();
  await page.viewport(1280, 720);
});

describe('Readable subtitles', () => {
  test('Small window: the box keeps a readable width and stays in the window', async () => {
    const line = 'Every supply crate you pried open was calibrated to you.';
    store.setState({ barks: [{ id: 1, speaker: 'sovereign', line }] });
    for (const width of [1024, 800, 600, 360]) {
      await page.viewport(width, 600);
      const stack = host.querySelector('.barks')?.getBoundingClientRect();
      const row = host.querySelector('.bark') as HTMLElement;
      const text = document.createRange();
      text.selectNodeContents(row);
      const lines = new Set([...text.getClientRects()].map((r) => Math.round(r.bottom / 8))).size;
      expect(stack?.width, `${width}`).toBeGreaterThanOrEqual(260);
      expect(stack?.left, `${width}`).toBeGreaterThanOrEqual(0);
      expect(stack?.right, `${width}`).toBeLessThanOrEqual(width);
      expect(lines, `${width}`).toBeLessThanOrEqual(4);
    }
  });

  test('Lines to read again: the pause screen lists the last 20, newest first, also without subtitles', () => {
    const settings = { ...store.getState().settings, subtitles: false };
    for (let id = 1; id <= 25; id++)
      store.setState({ settings, barks: [{ id, speaker: 'sovereign', line: `Line ${id}.` }] });
    const list = host.querySelector<HTMLElement>('[data-testid="recent-lines"]');
    expect(list?.checkVisibility()).toBe(false);
    store.setState({ flow: 'paused' });
    expect(list?.checkVisibility()).toBe(true);
    const rows = [...(list?.querySelectorAll('li') ?? [])].map((row) => row.textContent);
    expect(rows).toHaveLength(20);
    expect(rows[0]).toMatch(/^\S.* Line 25\.$/);
    expect(rows.at(-1)).toMatch(/Line 6\.$/);
  });

  test('No lines yet: the pause screen shows no empty list', () => {
    store.setState({ flow: 'paused' });
    expect(host.querySelector('[data-testid="recent-lines"]')?.checkVisibility()).toBe(false);
  });

  test('Speaker names: the name of the cast, and none for a stage direction', () => {
    store.setState({
      barks: [
        { id: 1, speaker: 'sovereign', line: 'Welcome.' },
        { id: 2, speaker: 'stage', line: 'The rain stops.' },
      ],
    });
    expect([...host.querySelectorAll('.bark')].map((r) => r.textContent)).toEqual([
      'THE PALE SOVEREIGNWelcome.',
      'The rain stops.',
    ]);
  });
});

describe('Camera keys during play', () => {
  let input: InputState;
  const press = (code: string) => {
    const key = code.slice(3).toLowerCase();
    const opts = { code, key, bubbles: true, cancelable: true };
    document.body.dispatchEvent(new KeyboardEvent('keydown', opts));
    const held = [input.held('camLeft'), input.held('camRight')];
    document.body.dispatchEvent(new KeyboardEvent('keyup', opts));
    return { held, overlay: host.querySelector('.hud')?.getAttribute('data-overlay') };
  };

  test('Z and X turn the camera and open nothing; C opens the character sheet', () => {
    const canvas = document.createElement('canvas');
    host.append(canvas);
    input = createInput(canvas);
    try {
      expect(press('KeyZ')).toEqual({ held: [true, false], overlay: 'none' });
      expect(press('KeyX')).toEqual({ held: [false, true], overlay: 'none' });
      expect(press('KeyC')).toEqual({ held: [false, false], overlay: 'inventory' });
    } finally {
      input.dispose();
    }
  });
});
