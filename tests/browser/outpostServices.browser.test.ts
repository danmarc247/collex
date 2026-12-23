/** Every service an outpost offers has a button that sends it, and at Outpost IV the button works. */
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createOutpost4Feed } from '../../src/game/contracts/outpost4';
import { buildOutpost2ServiceSnapshot } from '../../src/game/contracts/outpostSnapshots';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { type Command, noActions } from '../../src/sim/actions';
import { createSim, destroySim } from '../../src/sim/create';
import { generateItem } from '../../src/sim/items';
import type { StationKind } from '../../src/sim/level';
import type { Sim } from '../../src/sim/sim';
import { step } from '../../src/sim/step';
import type { SimInternal } from '../../src/sim/systems/internal';
import { Inventory, Position, Run } from '../../src/sim/traits';

/** Outpost II sells no consumables over the counter; only its command is left. */
type ServiceCommand = Exclude<
  Extract<Command, { type: `outpost${string}` }>['type'],
  'outpost2_buy_consumable'
>;

/** Hub depth and station of every service command. A new command does not compile until it has a place. */
const PLACES: Record<ServiceCommand, readonly [depth: number, station: StationKind]> = {
  outpost2_upgrade_restock: [1, 'merchant'],
  outpost2_repair: [1, 'merchant'],
  outpost2_calibrate_shield: [1, 'gaffer'],
  outpost_craft: [1, 'proptable'],
  outpost_restock: [1, 'proptable'],
  outpost4_buy: [3, 'merchant'],
  outpost4_restock: [3, 'merchant'],
  outpost4_craft: [3, 'proptable'],
};

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
let sim: SimInternal;
let sent: Command[];

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  sent = [];
  const intents: HudIntents = {
    command: (c) => sent.push(c),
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
  destroySim(sim);
});

const bag = () => {
  const inv = sim.world.get(Inventory);
  if (!inv) throw new Error('no inventory');
  return inv;
};

/** A rich character of the given level in an outpost, with one Tier 3 item. */
function arrive(depth: number, level = 50): void {
  sim = createSim({ seed: 7, scene: 'hub', depth }) as SimInternal;
  const run = sim.world.get(Run);
  if (!run) throw new Error('no run');
  sim.world.set(Run, { ...run, level });
  Object.assign(bag().currencies, { scrip: 90_000, tape: 900, redactions: 90 });
  bag().items.push(generateItem(sim.rng.loot, bag(), { kind: 'chest', level: 20, tier: 3 }));
}

const feed = createOutpost4Feed();
function show(depth: number, openStation: StationKind): void {
  const station = sim.level.stations.find((s) => s.kind === openStation);
  if (station) sim.player?.set(Position, { x: station.x, z: station.z });
  const outpost2 = buildOutpost2ServiceSnapshot(sim as Sim);
  store.setState({
    flow: 'playing',
    scene: 'hub',
    depth,
    items: [...bag().items],
    equipped: { ...bag().equipped },
    currencies: { ...bag().currencies },
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25, restockPrice: 120 },
    // Something to repair, so that the service has a price.
    outpost2: outpost2 && { ...outpost2, repairCostScrip: 18 },
    outpost4: feed(sim),
    openStation,
  });
}

const buttons = () => [
  ...host.querySelectorAll<HTMLButtonElement>('[data-testid=station-panel] .st-section button'),
];
const byId = (id: string) => host.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);

test.each(Object.entries(PLACES))('%s has a button in its outpost', (type, [depth, station]) => {
  arrive(depth);
  show(depth, station);
  for (const b of buttons()) b.click();
  expect(sent.map((c) => c.type)).toContain(type);
});

describe('Outpost IV', () => {
  const press = (testid: string) => {
    const b = byId(testid);
    expect(b?.getAttribute('aria-disabled'), testid).toBeNull();
    sent = [];
    b?.click();
    expect(sent).toHaveLength(1);
    const a = noActions();
    a.commands.push(...sent);
    step(sim, a);
    return sim.events.find((e) => e.type === 'outpost_service' || e.type === 'vendor');
  };

  test('buying, restocking, crafting and calibrating work from the panels', () => {
    arrive(3);
    const [item] = bag().items.slice(-1);
    if (!item) throw new Error('no item');
    show(3, 'merchant');
    expect(press('outpost4-buy-0')).toMatchObject({ action: 'buy' });
    show(3, 'merchant');
    expect(byId('outpost4-buy-0')?.textContent).toContain('SOLD');
    expect(byId('outpost4-buy-0')?.getAttribute('aria-disabled')).toBe('true');
    expect(press('outpost4-restock')).toMatchObject({ action: 'restock' });

    show(3, 'proptable');
    byId(`outpost4-pick-${item.id}`)?.click();
    expect(byId(`outpost4-pick-${item.id}`)?.getAttribute('aria-pressed')).toBe('true');
    expect(byId('outpost4-ascend')?.textContent).toContain('STANDING 2');
    for (let i = 0; i < 4; i++) {
      expect(press('outpost4-craft-bleach_mint_redaction')).toMatchObject({ action: 'craft' });
      show(3, 'proptable');
    }
    expect(press('outpost4-craft-bleach_declassify_redaction')).toMatchObject({ action: 'craft' });
    expect(press('outpost4-scrub-0')).toMatchObject({ recipeId: 'bleach_affix_scrub' });
    const returns = () => host.querySelector('[data-testid="returns-note"]')?.textContent ?? '';
    const limits = returns();
    expect(limits).toContain(`${item.value} Scrip`);
    expect(press('outpost4-calibrate')).toMatchObject({ action: 'calibrate' });
    expect(item.calibration).toBe(1);
    show(3, 'proptable');
    expect(press('outpost4-ascend')).toMatchObject({ recipeId: 'bleach_frame_ascend' });
    expect(item.tier).toBe(5);
    show(3, 'proptable');
    expect(returns(), 'the first improvement fixes the returns').toBe(limits);
  });

  test('a refused service is disabled and says why', () => {
    arrive(3, 5);
    const [item] = bag().items.slice(-1);
    if (!item) throw new Error('no item');
    item.calibration = 15;
    Object.assign(bag().currencies, { scrip: 0, tape: 0, redactions: 0 });
    show(3, 'merchant');
    const offers = buttons().filter((b) => b.dataset.testid?.startsWith('outpost4-'));
    expect(offers.length).toBeGreaterThan(3);
    for (const b of offers) expect(b.getAttribute('aria-disabled')).toBe('true');
    expect(offers.some((b) => b.textContent?.includes('LEVEL TOO LOW'))).toBe(true);
    show(3, 'proptable');
    byId(`outpost4-pick-${item.id}`)?.click();
    expect(byId('outpost4-calibrate')?.textContent).toContain('MAX +15');
    const services = buttons().filter((b) => /^outpost4-(?!pick)/.test(b.dataset.testid ?? ''));
    expect(services.length).toBeGreaterThan(3);
    for (const b of services) expect(b.getAttribute('aria-disabled'), b.dataset.testid).toBe('true');
  });

  test.each(['bag', 'worn'])('one calibration at a time, from +0 to +15 (%s)', (place) => {
    arrive(3);
    const item = place === 'worn' ? bag().equipped.weapon : bag().items.at(-1);
    if (!item) throw new Error('no item');
    const types: string[] = [];
    for (let pips = 0; pips < 15; pips++) {
      Object.assign(bag().currencies, { scrip: 90_000, tape: 900, redactions: 90 });
      show(3, 'proptable');
      byId(`outpost4-pick-${item.id}`)?.click();
      const all = [...host.querySelectorAll('button')].filter((b) => b.textContent?.includes('CALIBRATE'));
      expect(all, `buttons at +${pips}`).toHaveLength(1);
      press('outpost4-calibrate');
      types.push(sent[0]?.type ?? '');
      expect(item.calibration).toBe(pips + 1);
    }
    expect(types).toEqual(Array(15).fill('calibrate'));
  });

  test('at the bench no button covers the name of its row, in any window', async () => {
    arrive(3);
    show(3, 'proptable');
    byId(`outpost4-pick-${bag().items.at(-1)?.id}`)?.click();
    for (const width of [1280, 1024, 800]) {
      await page.viewport(width, 720);
      const rows = [...host.querySelectorAll('[data-testid=station-panel] .st-section .row')];
      expect(rows.length).toBeGreaterThan(5);
      for (const r of rows) {
        const name = r.querySelector('.row-name')?.getBoundingClientRect();
        const actions = r.querySelector('.row-actions')?.getBoundingClientRect();
        if (name && actions?.width) expect(name.right, r.textContent ?? '').toBeLessThanOrEqual(actions.left);
      }
    }
  });

  test('the panels of the other outposts do not show it', () => {
    arrive(2);
    for (const station of ['merchant', 'proptable'] as const) {
      show(2, station);
      expect(host.querySelector('[data-testid^="outpost4-"]')).toBeNull();
    }
  });
});

test('Outpost II merchant offers repair and restock without phantom consumables', async () => {
  arrive(1, 8);
  show(1, 'merchant');
  expect(document.querySelector('[data-testid=stock-empty-merchant]')?.textContent).toBe('No gear in stock.');
  expect(document.querySelector<HTMLButtonElement>('[data-testid=buy-stim]')?.disabled).toBe(false);
  for (const button of buttons()) button.click();
  const commands = sent.map((c) => c.type);
  expect(commands).toContain('outpost2_upgrade_restock');
  expect(commands).toContain('outpost2_repair');
  expect(commands).not.toContain('outpost2_buy_consumable');
  const shots = import.meta.env.VITE_REVIEW_SHOTS;
  if (shots) {
    await import('../../src/game/base.css');
    await page.viewport(1280, 720);
    await page.screenshot({ path: `${shots}/merchant-ii.png` });
  }
});
