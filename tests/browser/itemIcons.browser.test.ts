/**
 * Item icons in the HUD (OpenSpec change item-icons): inventory cells, equipment slots, vendor
 * rows and the tooltip show the item's line icon; icons are decorative; no per-frame DOM work.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { ICON_SET } from '../../src/game/hud/itemIcons';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { TIER_NAMES } from '../../src/sim/items/tuning';
import type { Item, ItemSlot } from '../../src/sim/items/types';
import { ITEM_SLOTS } from '../../src/sim/items/types';

function makeItem(id: number, over: Partial<Item> = {}): Item {
  return {
    id,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: 'Rebar Pole-Cannon',
    tier: 3,
    level: 5,
    weaponClass: 'halberd',
    stats: { damage: 12 },
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 20,
    ...over,
  };
}

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;

const q = <T extends Element = HTMLElement>(sel: string): T => {
  const el = host.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  const intents: HudIntents = {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  };
  store = createHudStore();
  hud = createHud(host, store, intents);
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

describe('item icons in the HUD', () => {
  test('Inventory cell shows the icon: a tier 3 Rebar Pole-Cannon cell holds its icon and names item and tier', async () => {
    store.setState({ flow: 'playing', items: [makeItem(11)] });
    hud.toggleInventory(true);
    const cell = q('[data-item-id="11"]');
    expect(cell.querySelector('svg.item-icon')?.getAttribute('data-icon')).toBe('rebar_halberd');
    const button = page.elementLocator(cell);
    await expect.element(button).toHaveAccessibleName(/Rebar Pole-Cannon/);
    await expect.element(button).toHaveAccessibleName(new RegExp(TIER_NAMES[3], 'i'));
    // Tooltip shows the 32 px icon and still the tier badge in words.
    cell.focus();
    const tip = q('.inspector');
    expect(tip.querySelector('svg.item-icon')?.getAttribute('width')).toBe('32');
    expect(tip.querySelector('.tier-badge')?.textContent).toMatch(new RegExp(TIER_NAMES[3], 'i'));
  });

  test('Empty slot placeholder: empty equipment slots show their dashed placeholder', () => {
    const equipped = Object.fromEntries(ITEM_SLOTS.map((s) => [s, null])) as Record<ItemSlot, Item | null>;
    equipped.head = makeItem(5, {
      kind: 'head',
      base: 'safety_goggles',
      name: 'Safety Goggles',
      weaponClass: null,
    });
    store.setState({ flow: 'playing', items: [], equipped });
    hud.toggleInventory(true);
    expect(q('[data-slot="head"] svg.item-icon').getAttribute('data-icon')).toBe('safety_goggles');
    for (const slot of ITEM_SLOTS.filter((s) => s !== 'head')) {
      expect(q(`[data-slot="${slot}"] svg.item-icon`).getAttribute('data-icon')).toBe(`slot:${slot}`);
    }
  });

  test('Vendor entries show the icon of the stocked item', () => {
    const stock = [
      {
        item: makeItem(50, {
          kind: 'lanyard',
          base: 'visitor_pass',
          name: 'Visitor Pass',
          weaponClass: null,
        }),
        price: 30,
        currency: 'scrip' as const,
      },
    ];
    store.setState({
      flow: 'playing',
      openStation: 'merchant',
      stock: { merchant: stock, gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
      currencies: { scrip: 100, tape: 0, redactions: 0 },
    });
    expect(q('[data-testid=station-panel] [data-item-id="50"] svg.item-icon').getAttribute('data-icon')).toBe(
      'visitor_pass',
    );
  });

  test('Icons are decorative: hidden from assistive technology and not focusable', () => {
    store.setState({ flow: 'playing', items: [makeItem(1), makeItem(2, { base: 'unknown_base' })] });
    hud.toggleInventory(true);
    q('[data-item-id="1"]').focus();
    const icons = host.querySelectorAll('svg.item-icon');
    expect(icons.length).toBeGreaterThan(2);
    for (const svg of icons) {
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('focusable')).toBe('false');
      expect(svg.querySelector('linearGradient, radialGradient, filter, image')).toBeNull();
      expect(svg.querySelectorAll('.item-icon-accent').length).toBeLessThanOrEqual(1);
    }
    // Unknown base falls back to its weapon class.
    expect(q('[data-item-id="2"] svg.item-icon').getAttribute('data-icon')).toBe('rebar_halberd');
  });

  test('No per-frame work: 300 state updates without a bag change keep the element count', () => {
    store.setState({
      flow: 'playing',
      items: [makeItem(1), makeItem(2, { base: 'kevlar_rig', kind: 'chest' })],
    });
    hud.toggleInventory(true);
    const panel = q('[data-testid=inventory-panel]');
    const before = panel.querySelectorAll('*').length;
    const icon = panel.querySelector('[data-item-id="1"] svg.item-icon');
    for (let i = 0; i < 300; i++) store.setState({ hp: 50 + (i % 10) });
    expect(panel.querySelectorAll('*').length).toBe(before);
    expect(panel.querySelector('[data-item-id="1"] svg.item-icon')).toBe(icon);
  });
});

test('the debug item sheet lists every named drawing once at three sizes', async () => {
  q<HTMLButtonElement>('[data-testid=debug-trigger]').click();
  // the first opening loads the view
  await vi.waitFor(() => q<HTMLButtonElement>('[data-tab=item_icons]').click(), { timeout: 5000 });
  const sheet = await vi.waitFor(() => q('[data-testid=icon-sheet]'), { timeout: 5000 });
  const rows = sheet.querySelectorAll<HTMLElement>('[data-icon-row]');
  expect(rows.length).toBe(ICON_SET.length);
  expect(new Set(Array.from(rows, (r) => r.dataset.iconRow)).size).toBe(ICON_SET.length);
  for (const { data, name } of ICON_SET) {
    const row = sheet.querySelector(`[data-icon-row="${data.key}"]`);
    expect(row?.querySelector('.icon-sheet-name')?.textContent).toContain(name);
    const icons = Array.from(row?.querySelectorAll('svg') ?? []);
    expect(icons.map((svg) => svg.getAttribute('width'))).toEqual(['24', '48', '96']);
    for (const svg of icons) {
      expect(svg.getAttribute('height')).toBe(svg.getAttribute('width'));
      expect(svg.getAttribute('data-icon')).toBe(data.key);
    }
  }
});

const captures: string | undefined = import.meta.env.VITE_GLYPH_SHOTS;
async function capture(name: string, el: HTMLElement) {
  if (!captures) return;
  await document.fonts.ready;
  await page.screenshot({ path: `${captures}/${name}.png`, element: el });
}

test('title symbol keeps the COLLEX heading and the merchant keeps its title', async () => {
  if (captures) await page.viewport(1360, 960);
  store.setState((s) => ({ flow: 'title', settings: { ...s.settings, reducedMotion: true } }));
  await vi.waitFor(() => expect(q('.dlg-title-screen .logo').textContent).toBe('COLLEX'));
  expect(host.querySelector('.wave-glyph')).toBeNull();
  expect(q('.title-meta-row [data-icon=collex]').getAttribute('aria-hidden')).toBe('true');
  await capture('title', q('.dlg-title-screen'));
  store.setState({ flow: 'playing', openStation: 'merchant', depth: 0 });
  const header = q('[data-testid=station-panel] .dlg-header');
  expect(header.querySelector('.dlg-title')?.textContent).toBe('QUARTERMASTER-09 // SUPPLY');
  const icon = q('[data-testid=station-panel] [data-icon="station:merchant"]');
  expect(icon.getBoundingClientRect().width).toBe(24);
  store.setState({ hp: 92 });
  expect(header.contains(icon)).toBe(true);
  await capture('merchant', q('[data-testid=station-panel]'));
  store.setState({ openStation: null });
  await capture('hotbar', q('[data-testid=action-dock]'));
});

test('the GLYPHS tab renders 30 named drawings at three sizes without fetching assets', async () => {
  if (captures) await page.viewport(1360, 1400);
  q<HTMLButtonElement>('[data-testid=debug-trigger]').click();
  const button = await vi.waitFor(() => q<HTMLButtonElement>('[data-tab=glyphs]'));
  await document.fonts.ready;
  const start = performance.now();
  button.click();
  const sheet = await vi.waitFor(() => q('[data-testid=glyph-sheet]'));
  const rows = sheet.querySelectorAll('[data-glyph-row]');
  expect(rows).toHaveLength(30);
  expect(new Set([...rows].map((r) => r.getAttribute('data-glyph-row'))).size).toBe(30);
  for (const row of rows) {
    expect(row.textContent?.trim()).toBeTruthy();
    expect([...row.querySelectorAll('svg')].map((el) => el.getAttribute('height'))).toEqual([
      '24',
      '48',
      '96',
    ]);
    for (const el of row.querySelectorAll('svg')) {
      expect(el.getAttribute('stroke-width')).toBe('1.25');
      expect(el.getAttribute('stroke')).toBe('currentColor');
      expect(el.getAttribute('aria-hidden')).toBe('true');
      expect(el.getAttribute('focusable')).toBe('false');
      expect(el.querySelector('linearGradient,radialGradient,filter,image')).toBeNull();
      expect(el.querySelectorAll('[fill="currentColor"]').length).toBeLessThanOrEqual(1);
    }
  }
  expect(q('[data-icon=wordmark]').querySelectorAll('g')).toHaveLength(6);
  expect(q('[data-icon="map:unexplored"] path').hasAttribute('stroke-dasharray')).toBe(true);
  expect(
    performance
      .getEntriesByType('resource')
      .filter((e) => e.startTime >= start)
      .map((e) => e.name),
  ).toEqual([]);
  const logo = q<SVGSVGElement>('[data-icon=wordmark]');
  expect(logo.getAttribute('viewBox')).toBe('0 0 144 24');
  const [upper, lower] = logo.querySelectorAll('path');
  if (!upper || !lower) throw Error('Missing wordmark halves');
  expect(upper.getBBox().x).toBe(6);
  expect(lower.getBBox().x).toBe(4);
  expect(upper.getBBox().y + upper.getBBox().height + 0.625).toBe(13.5);
  expect(lower.getBBox().y - 0.625).toBe(14.5);
  if (captures) {
    // Isolate the entire review grid from the scrolling debug console for the capture.
    const copy = sheet.cloneNode(true) as HTMLElement;
    copy.style.cssText = 'position:relative;z-index:2147483647';
    document.body.append(copy);
    try {
      await capture('sheet', copy);
    } finally {
      copy.remove();
    }
  }
});
