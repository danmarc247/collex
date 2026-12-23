/** Station side panels leave the place title and the action dock free and scroll inside. */
import { afterEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import '../../src/game/base.css';
import type { StationKind } from '../../src/sim/level/schema';

let host: HTMLElement;
let hud: Hud;

afterEach(() => {
  hud.dispose();
  host.remove();
});

function open(station: StationKind, hudScale: number, uiScale = 1): (sel: string) => HTMLElement {
  host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const none = () => {};
  hud = createHud(host, store, {
    command: none,
    flow: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  store.setState((s) => ({
    flow: 'playing',
    scene: 'hub',
    depth: 1,
    place: station === 'merchant' ? 'OUTPOST II // SODIUM SANCTUARY' : 'OUTPOST V // COLLAPSE SANCTUARY',
    prompt: { station, text: 'Open the gate schedule' } as never,
    settings: { ...s.settings, hudScale, uiScale, reducedMotion: true },
    openStation: station,
  }));
  return (sel) => {
    const el = host.querySelector<HTMLElement>(sel);
    if (!el) throw new Error(`missing ${sel}`);
    return el;
  };
}

describe('side panel', () => {
  test.each([
    ['merchant', 0.85, 1],
    ['merchant', 1, 1],
    ['gate', 1, 1],
    ['proptable', 1, 1],
    ['merchant', 1.25, 1],
    ['merchant', 1.3, 1],
    ['merchant', 1, 1.5],
    ['merchant', 1, 2],
    ['merchant', 1.3, 2],
  ] as const)(
    '%s at 1280x720, text %f and interface %f: clear of title and dock, even with long content',
    async (station, scale, uiScale) => {
      await page.viewport(1280, 720);
      const get = open(station, scale, uiScale);
      expect(get('.hud').style.getPropertyValue('--hud-scale')).toBe(String(scale * uiScale));
      const panel = get('[data-testid=station-panel]');
      const body = get('[data-testid=station-panel] .dlg-body');
      const filler = document.createElement('div');
      filler.style.cssText = 'flex:none;height:2000px';
      body.append(filler);
      const shots = import.meta.env.VITE_PANEL_SHOTS;
      await document.fonts.ready;
      if (shots && uiScale === 2 && scale === 1.3) {
        await page.screenshot({ path: `${shots}/station-260.png` });
      }
      const box = panel.getBoundingClientRect();
      if (uiScale === 2 && scale === 1.3) expect(box.width).toBeGreaterThanOrEqual(760);
      if (uiScale === 1 && scale === 1) expect(box.width).toBeCloseTo(540, 0);
      const title = get('.place').getBoundingClientRect();
      const dock = get('.action-dock').getBoundingClientRect();
      const seen = `title ..${title.bottom} panel ${box.top}..${box.bottom} dock ${dock.top}..`;
      expect(box.top, seen).toBeGreaterThanOrEqual(title.bottom);
      expect(box.bottom, seen).toBeLessThanOrEqual(dock.top);
      expect(box.height, seen).toBeGreaterThan(440);
      expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
      expect(getComputedStyle(get('.prompt')).visibility).toBe('hidden');
    },
  );

  test('an open merchant panel survives compact resizing without a title anchor', async () => {
    await page.viewport(1280, 720);
    const get = open('merchant', 1.3, 2);
    const panel = get('[data-testid=station-panel]');
    const title = get('.place');
    title.style.setProperty('anchor-name', 'none');
    const body = get('[data-testid=station-panel] .dlg-body');
    const bounds = () => panel.getBoundingClientRect();
    await document.fonts.ready;
    await page.viewport(640, 360);
    await expect.poll(() => bounds().bottom).toBeLessThanOrEqual(352);
    expect(bounds().top).toBeGreaterThanOrEqual(8);
    expect(bounds().height).toBeCloseTo(344, 0);
    await page.viewport(1280, 720);
    await expect.poll(() => bounds().top).toBeGreaterThanOrEqual(title.getBoundingClientRect().bottom);
    expect(bounds().bottom).toBeLessThanOrEqual(get('.action-dock').getBoundingClientRect().top);
    expect(body.clientHeight).toBeGreaterThan(0);
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    expect(panel.isConnected).toBe(true);
  });

  test('640x360: the panel takes the full height of the window', async () => {
    await page.viewport(640, 360);
    const box = open('merchant', 1)('[data-testid=station-panel]').getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(8);
    expect(box.bottom).toBeLessThanOrEqual(352);
  });
});
