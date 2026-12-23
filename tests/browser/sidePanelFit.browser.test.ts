/** Station side panels leave the place title and the action dock free and scroll inside. */
import { afterEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { StationKind } from '../../src/sim/level/schema';

let host: HTMLElement;
let hud: Hud;

afterEach(() => {
  hud.dispose();
  host.remove();
});

function open(station: StationKind, hudScale: number): (sel: string) => HTMLElement {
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
    place: 'OUTPOST V // COLLAPSE SANCTUARY',
    prompt: { station, text: 'Open the gate schedule' } as never,
    settings: { ...s.settings, hudScale },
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
    ['merchant', 0.85],
    ['merchant', 1],
    ['gate', 1],
    ['proptable', 1],
    ['merchant', 1.25],
    ['merchant', 1.5],
  ] as const)(
    '%s at 1280x720, HUD scale %f: clear of title and dock, even with long content',
    async (station, scale) => {
      await page.viewport(1280, 720);
      const get = open(station, scale);
      const panel = get('[data-testid=station-panel]');
      const body = get('[data-testid=station-panel] .dlg-body');
      const filler = document.createElement('div');
      filler.style.cssText = 'flex:none;height:2000px';
      body.append(filler);
      const box = panel.getBoundingClientRect();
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

  test('640x360: the panel takes the full height of the window', async () => {
    await page.viewport(640, 360);
    const box = open('merchant', 1)('[data-testid=station-panel]').getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(8);
    expect(box.bottom).toBeLessThanOrEqual(352);
  });
});
