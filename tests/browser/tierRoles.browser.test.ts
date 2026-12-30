import { afterEach, beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore } from '../../src/game/hud';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { createRng } from '../../src/sim/core';
import {
  affixPair,
  drawbacksOf,
  generateItem,
  type Item,
  starterInventory,
  type Tier,
} from '../../src/sim/items';

const noop = () => {};
let host: HTMLElement;
let hud: ReturnType<typeof createHud>;
let store: ReturnType<typeof createHudStore>;

beforeEach(async () => {
  await page.viewport(1280, 720);
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, {
    command: noop,
    flow: noop,
    openStation: noop,
    toggleInventory: noop,
    settings: noop,
    uiSound: noop,
  });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

const rng = createRng(11);
const bag = starterInventory(createRng(1));
const chest = (tier: Tier): Item => generateItem(rng, bag, { kind: 'chest', tier, level: 30 });

function open(items: Item[], worn: Item | null = null): void {
  store.setState({
    flow: 'playing',
    settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
    items: worn ? [worn, ...items] : items,
    equipped: { ...store.getState().equipped, chest: worn },
  });
  hud.toggleInventory(true);
}
function pane(item: Item): HTMLElement {
  host.querySelector<HTMLElement>(`.bag [data-item-id="${item.id}"]`)?.click();
  const found = host.querySelector<HTMLElement>(`.ucs-compare-pane[data-item-id="${item.id}"]`);
  if (!found) throw new Error(`no pane for ${item.id}`);
  return found;
}
const prices = (of: HTMLElement, tag: 'drawback' | 'lost') => [
  ...of.querySelectorAll<HTMLElement>(`[data-cmp-price="${tag}"]`),
];

test('the card of each rarity says first what it is good for', () => {
  const items = ([1, 2, 3, 4, 5, 6] as const).map(chest);
  open(items);
  const roles = items.map((item) => {
    const first = pane(item).querySelector<HTMLElement>('.tt-lines > li');
    expect(first?.dataset.tierRole).toBe(String(item.tier));
    expect(first?.scrollWidth).toBeLessThanOrEqual((first?.clientWidth ?? 0) + 1);
    return first?.textContent?.split(' · ')[0];
  });
  expect(roles[0]).toBe('COMMON');
  expect(['PEAK ROLL', 'DONOR']).toContain(roles[1]);
  expect(roles.slice(2)).toEqual(['FLEXIBLE', 'PAIR', 'UNIQUE SKILL CHANGE', 'FIXED AFFIXES']);
});

// Scenario: Drawback and loss on the card
test('an Artifact beside a worn Epic shows its drawback and the lost pair without a click', () => {
  const worn = { ...chest(4), calibration: 15 };
  const artifact = chest(6);
  open([artifact], worn);
  pane(artifact);
  const shown = host.querySelector<HTMLElement>('.inspector') as HTMLElement;
  const drawbacks = prices(shown, 'drawback');
  expect(drawbacks.map((row) => row.lastElementChild?.textContent)).toEqual(drawbacksOf(artifact));
  expect(drawbacks.length).toBeGreaterThan(0);
  const lost = prices(shown, 'lost');
  expect(lost.map((row) => row.textContent).join('|')).toContain(affixPair(worn)?.name);
  for (const row of [...drawbacks, ...lost]) {
    expect(row.checkVisibility()).toBe(true);
    expect(row.closest('details:not([open])')).toBeNull();
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth + 1);
  }
});
