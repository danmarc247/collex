import { beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { stationTitle } from '../../src/game/hud/strings';
import { createRng } from '../../src/sim/core';
import { generateItem, starterInventory } from '../../src/sim/items';
import { smallText } from '../shared/smallText';
import { makeItem } from './characterItem';

let hud: Hud;
const store = createHudStore();
const host = document.createElement('div');
const idle = () => {};

beforeEach(() => {
  document.body.append(host);
  hud = createHud(host, store, {
    flow: idle,
    command: idle,
    openStation: idle,
    toggleInventory: idle,
    uiSound: idle,
    settings: (patch) => store.setState({ settings: { ...store.getState().settings, ...patch } }),
  });
  return () => {
    hud.dispose();
    host.remove();
    store.setState(store.getInitialState(), true);
  };
});

test('Station ids and panel titles', () => {
  for (const [kind, title] of [
    ['merchant', 'QUARTERMASTER-09 // SUPPLY'],
    ['gaffer', 'OPTICS LAB // MODULES'],
    ['supervisor', 'TELEMETRY ARCHIVE // LOGS'],
    ['vending', 'FABRICATOR // SUPPLY CACHE'],
    ['proptable', 'CALIBRATION BENCH // UPGRADES'],
    ['dubbing', 'REFORGE TERMINAL // RECALIBRATION'],
    ['gate', 'TRANSIT GATE // ZONES'],
  ] as const) {
    store.setState({ flow: 'playing', scene: 'hub', depth: 0, openStation: kind });
    expect(host.querySelector('[data-testid=station-panel]')?.textContent).toContain(title);
  }
  expect(stationTitle('exit')).toBe('');
});

test('Cost line for a cue core', () => {
  const rng = createRng(7);
  const item = generateItem(rng, starterInventory(rng), { kind: 'cue', level: 10, tier: 3 });
  store.setState({
    flow: 'playing',
    scene: 'hub',
    openStation: 'supervisor',
    stock: {
      merchant: [],
      gaffer: [],
      supervisor: [{ item, currency: 'redactions', price: 3 }],
      gamblePrice: 60,
      stimPrice: 25,
    },
  });
  const button = host.querySelector('[data-testid=buy-supervisor-0]');
  expect(button?.getAttribute('aria-label')).toContain('3 Cipher Keys');
});

test('Text size options update the HUD root', async () => {
  store.setState({ flow: 'title', settings: { ...store.getState().settings, uiScale: 1 } });
  await expect.poll(() => host.querySelector('[data-testid=title-settings]')).toBeTruthy();
  host.querySelector<HTMLButtonElement>('[data-testid=title-settings]')?.click();
  const size = host.querySelector<HTMLInputElement>('[data-testid=set-hudScale]');
  if (!size) throw Error('Missing size slider');
  expect([size.min, size.max, size.step]).toEqual(['0.85', '1.3', '0.05']);
  for (const value of [0.85, 1, 1.15, 1.3]) {
    size.value = String(value);
    size.dispatchEvent(new Event('input'));
    expect(host.querySelector<HTMLElement>('.hud')?.style.getPropertyValue('--hud-scale')).toBe(
      String(value),
    );
  }
});

test('Unified bag filters and sort cycle leave source items in place', () => {
  const items = [
    makeItem(8, { kind: 'chest', tier: 2, level: 25 }),
    makeItem(7, { kind: 'weapon', tier: 3, level: 1 }),
    makeItem(4, { kind: 'cue', tier: 1, level: 1, junk: true }),
    makeItem(5, { kind: 'weapon', tier: 3, level: 1 }),
  ];
  const before = structuredClone(items);
  store.setState({ flow: 'playing', items });
  hud.toggleInventory(true);
  const ids = () =>
    Array.from(host.querySelectorAll<HTMLElement>('.bag-item[data-item-id]'), (el) =>
      Number(el.dataset.itemId),
    );
  function press(id: string) {
    const button = host.querySelector<HTMLButtonElement>(`[data-testid=bag-${id}]`);
    if (!button) throw Error(id);
    button.click();
    expect(items).toEqual(before);
  }
  expect(ids()).toEqual([5, 7, 8, 4]);
  press('filter-gear');
  expect(ids()).toEqual([5, 7, 8]);
  press('filter-augmentations');
  expect(ids()).toEqual([4]);
  press('filter-junk');
  expect(ids()).toEqual([4]);
  press('filter-all');
  press('sort');
  expect(host.querySelector('[data-testid=bag-sort]')?.textContent).toContain('POWER');
  expect(ids()).toEqual([8, 5, 7, 4]);
  press('sort');
  expect(ids()).toEqual([5, 7, 8, 4]);
  press('sort');
  expect(ids()).toEqual([5, 7, 8, 4]);
});

test.each([
  [1280, 720],
  [3840, 2160],
])('Three columns at %ix%i', async (w, h) => {
  await page.viewport(w, h);
  try {
    store.setState({
      flow: 'playing',
      items: [makeItem(7)],
      equipped: { ...store.getState().equipped, weapon: makeItem(5) },
    });
    hud.toggleInventory(true);
    await document.fonts.ready;
    await expect.poll(() => host.querySelector('.inv-viz')).toBeTruthy();
    expect(smallText()).toEqual([]);
    let right = 0;
    for (const id of ['character', 'paperdoll', 'bag']) {
      const el = host.querySelector<HTMLElement>(`[data-testid=inv-col-${id}]`);
      if (!el) throw Error(id);
      const rect = el.getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual(right);
      expect(rect.width).toBeGreaterThan(0);
      expect(el.scrollWidth, id).toBeLessThanOrEqual(el.clientWidth);
      if (el.scrollHeight > el.clientHeight) {
        expect(['auto', 'scroll']).toContain(getComputedStyle(el).overflowY);
        el.scrollTop = el.scrollHeight;
        expect(el.scrollTop + el.clientHeight).toBeGreaterThanOrEqual(el.scrollHeight - 1);
      }
      right = rect.right;
    }
    expect(right).toBeLessThanOrEqual(w);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(w);
    expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(h);
  } finally {
    await page.viewport(1280, 720);
  }
});
