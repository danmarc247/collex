/** The bag and the slots say what a thing is: whole names, no letter codes, nothing cut. Spec: item-flavor. */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import '../../src/game/hud/hud.css';
import { createRng } from '../../src/sim/core';
import { generateItem } from '../../src/sim/items';
import { ACTION_GEAR } from '../../src/sim/items/actionGear';
import { BASE_BY_ID } from '../../src/sim/items/bases';
import { ITEM_SLOTS, type Item, type Tier } from '../../src/sim/items/types';

let host: HTMLElement;
let hud: Hud;
afterEach(async () => {
  hud.dispose();
  host.remove();
  await page.viewport(1280, 720);
});

const ids = { nextId: 1 };
const roll = (tier: Tier, i: number) =>
  generateItem(createRng(100 + i), ids, { tier, level: 28, kind: ITEM_SLOTS[i % ITEM_SLOTS.length] });

// Scenario: Whole name in the bag
test.each([
  [1280, 720],
  [1920, 1080],
  [390, 844],
])('every name is whole at %dx%d', async (w, h) => {
  await page.viewport(w, h);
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
  const bag = Array.from({ length: 24 }, (_, i) => roll((6 - (i % 6)) as Tier, i));
  // The longest name of all sits on its own item.
  const longest = [...ACTION_GEAR].sort((a, b) => b.name.length - a.name.length)[0];
  if (!longest) throw Error('no named gear');
  const { base, tier, name } = longest;
  bag[0] = {
    ...generateItem(createRng(5), ids, { tier, level: 28, kind: BASE_BY_ID.get(base)?.kind }),
    base,
    name,
  };
  const equipped = Object.fromEntries(ITEM_SLOTS.map((slot, i) => [slot, roll(6, i)]));
  store.setState({
    flow: 'playing',
    settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
    items: bag,
    equipped: equipped as never,
  });
  hud.toggleInventory(true);
  await document.fonts.ready;
  const names = [...host.querySelectorAll<HTMLElement>('.cell-name')];
  expect(names.length).toBeGreaterThanOrEqual(30);
  // Without a chosen frame the socket drawer is no empty box.
  expect(host.querySelector('.ucs-socket-drawer')?.getClientRects().length).toBe(0);
  const texts = names.map((n) => n.textContent);
  for (const it of [...bag, ...(Object.values(equipped) as Item[])]) expect(texts).toContain(it.name);
  for (const n of names) {
    const cell = (n.closest('.cell') as HTMLElement).getBoundingClientRect();
    const box = n.getBoundingClientRect();
    expect(n.scrollWidth, `${n.textContent} is cut`).toBeLessThanOrEqual(n.clientWidth + 1);
    expect(box.bottom, `${n.textContent} leaves its cell`).toBeLessThanOrEqual(cell.bottom + 0.5);
    expect(box.top).toBeGreaterThanOrEqual(cell.top - 0.5);
  }
  const shots: string | undefined = import.meta.env.VITE_REVIEW_SHOTS;
  if (shots) await page.screenshot({ path: `${shots}/names-${w}.png` });
});
