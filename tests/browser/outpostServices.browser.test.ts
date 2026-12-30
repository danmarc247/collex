/** Every service of Outposts II to V has a button that sends the right command, and the command works. */
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createOutpostServicesFeed } from '../../src/game/contracts/outpostServices';
import { buildOutpost2ServiceSnapshot } from '../../src/game/contracts/outpostSnapshots';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { createSim, destroySim } from '../../src/sim/create';
import { awardOutpostStanding, STANDING_THRESHOLDS } from '../../src/sim/economy';
import { generateItem, makeGem } from '../../src/sim/items';
import type { StationKind } from '../../src/sim/level';
import { step } from '../../src/sim/step';
import type { SimInternal } from '../../src/sim/systems/internal';
import { type Command, noActions } from '../../src/sim/world/actions';
import type { Sim } from '../../src/sim/world/sim';
import { Inventory, Position, Run } from '../../src/sim/world/traits';

type ServiceCommand = Extract<Command, { type: `outpost${string}` }>['type'];

/** Hub depths and station of every service command. A new command does not compile until it has a place. */
const PLACES: Record<ServiceCommand, readonly [depths: readonly number[], station: StationKind]> = {
  outpost2_upgrade_restock: [[1], 'merchant'],
  outpost2_repair: [[1], 'merchant'],
  outpost2_buy_consumable: [[1], 'merchant'],
  outpost2_calibrate_shield: [[1], 'gaffer'],
  outpost_craft: [[1, 2, 3, 4], 'proptable'],
  outpost_restock: [[2, 3, 4], 'merchant'],
  outpost_buy: [[2, 3, 4], 'merchant'],
};
const HUB_AT = [null, 'hub_foundry', 'hub_gallery', 'hub_bleach', 'hub_collapse'] as const;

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
function arrive(depth: number, level = 30): void {
  sim = createSim({ seed: 7, scene: 'hub', depth }) as SimInternal;
  setRun({ level });
  Object.assign(bag().currencies, { scrip: 90_000, tape: 900, redactions: 90 });
  bag().items.push(generateItem(sim.rng.loot, bag(), { kind: 'chest', level: 20, tier: 3 }));
}

const feed = createOutpostServicesFeed();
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
    outpostServices: feed(sim),
    friction: sim.world.get(Run)?.friction ?? 0,
    character: {
      level: sim.world.get(Run)?.level ?? 1,
      xp: 0,
      xpNext: 1,
      weaponClass: 'baton',
      hasWeapon: true,
    },
    openStation,
  });
}

const buttons = () => [
  ...host.querySelectorAll<HTMLButtonElement>('[data-testid=station-panel] .st-section button'),
];
const byId = (id: string) => host.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);

const everyPlace = Object.entries(PLACES).flatMap(([type, [depths, station]]) =>
  depths.map((depth) => [type, depth, station] as const),
);

test.each(everyPlace)('%s has a button at hub depth %i', (type, depth, station) => {
  arrive(depth);
  // Outpost V only works for someone who has earned ENTROPY.
  setRun({ friction: 1 });
  bag().items.unshift(generateItem(sim.rng.loot, bag(), { kind: 'chest', level: 20, tier: 5 }));
  show(depth, station);
  for (const b of buttons()) b.click();
  const mine = sent.filter((c) => c.type === type);
  expect(mine.length).toBeGreaterThan(0);
  for (const c of mine) if ('hubId' in c) expect(c.hubId).toBe(HUB_AT[depth]);
});

const run = () => {
  const r = sim.world.get(Run);
  if (!r) throw new Error('no run');
  return r;
};
const setRun = (more: Partial<ReturnType<typeof run>>) => sim.world.set(Run, { ...run(), ...more });
const standing = (depth: 2 | 3 | 4, tier: 1 | 2 | 3 | 4) => {
  if (sim.outpostServices)
    awardOutpostStanding(sim.outpostServices, HUB_AT[depth], STANDING_THRESHOLDS[tier]);
};
const newest = () => {
  const item = bag().items.at(-1);
  if (!item) throw new Error('no item');
  return item;
};
const refusal = (testid: string) =>
  byId(testid)?.closest('.row')?.querySelector('[data-refusal]')?.textContent ?? '';

/** Clicks a button that must be open, runs exactly the one command it sends, and returns the answer. */
function press(testid: string) {
  const b = byId(testid);
  expect(b, testid).not.toBeNull();
  expect(b?.getAttribute('aria-disabled'), `${testid}: ${refusal(testid)}`).toBeNull();
  sent = [];
  b?.click();
  expect(sent).toHaveLength(1);
  const a = noActions();
  a.commands.push(...sent);
  step(sim, a);
  return sim.events.find((e) => e.type === 'outpost_service' || e.type === 'vendor');
}

/** Opens the bench again with full pockets and picks the item. */
function bench(depth: number, itemId?: number): void {
  Object.assign(bag().currencies, { scrip: 90_000, tape: 900, redactions: 90 });
  show(depth, 'proptable');
  if (itemId !== undefined) byId(`outpost-pick-${itemId}`)?.click();
}

describe.each([2, 3, 4] as const)('shop and calibration at hub depth %i', (depth) => {
  test('buying and restocking work from the panel', () => {
    arrive(depth);
    show(depth, 'merchant');
    expect(press('outpost-buy-0')).toMatchObject({ action: 'buy', hubId: HUB_AT[depth] });
    show(depth, 'merchant');
    expect(byId('outpost-buy-0')?.textContent).toContain('SOLD');
    expect(byId('outpost-buy-0')?.getAttribute('aria-disabled')).toBe('true');
    expect(press('outpost-restock')).toMatchObject({ action: 'restock', hubId: HUB_AT[depth] });
    show(depth, 'merchant');
    expect(byId('outpost-buy-0')?.getAttribute('aria-disabled')).toBeNull();
  });

  test('a refused service shows its price, is disabled and says why', () => {
    arrive(depth, 5);
    const item = newest();
    item.calibration = 15;
    Object.assign(bag().currencies, { scrip: 0, tape: 0, redactions: 0 });
    for (const station of ['merchant', 'proptable'] as const) {
      show(depth, station);
      byId(`outpost-pick-${item.id}`)?.click();
      const services = buttons().filter((b) => /^outpost-(?!pick)/.test(b.dataset.testid ?? ''));
      expect(services.length).toBeGreaterThan(1);
      for (const b of services) {
        const id = b.dataset.testid ?? '';
        expect(b.getAttribute('aria-disabled'), id).toBe('true');
        expect(refusal(id), id).not.toBe('');
        if (id !== 'outpost-calibrate') expect(b.closest('.row')?.querySelector('.price'), id).not.toBeNull();
      }
    }
    expect(byId('outpost-calibrate')?.textContent).toContain('MAX +15');
  });

  test.each(['bag', 'worn'])('one calibration at a time, from +0 to +15 (%s)', (place) => {
    arrive(depth);
    const item = place === 'worn' ? bag().equipped.weapon : bag().items.at(-1);
    if (!item) throw new Error('no item');
    for (let pips = 0; pips < 15; pips++) {
      bench(depth, item.id);
      const all = [...host.querySelectorAll('button')].filter((b) => b.textContent?.includes('CALIBRATE'));
      expect(all, `buttons at +${pips}`).toHaveLength(1);
      press('outpost-calibrate');
      expect(sent[0]?.type).toBe('calibrate');
      expect(item.calibration).toBe(pips + 1);
    }
  });

  test('no button covers the name of its row, in any window', async () => {
    arrive(depth);
    bag().items.push(generateItem(sim.rng.loot, bag(), { kind: 'chest', level: 20, tier: 5 }));
    bag().items.push(makeGem(sim.rng.loot, bag(), 'lens', 20, 3));
    const frame = bag().items.at(-2);
    for (const station of ['merchant', 'proptable'] as const) {
      show(depth, station);
      byId(`outpost-pick-${frame?.id}`)?.click();
      for (const width of [1280, 1024, 800]) {
        await page.viewport(width, 720);
        const rows = [...host.querySelectorAll('[data-testid=station-panel] .st-section .row')];
        expect(rows.length).toBeGreaterThan(5);
        for (const r of rows) {
          const name = r.querySelector('.row-name')?.getBoundingClientRect();
          const actions = r.querySelector('.row-actions')?.getBoundingClientRect();
          if (name && actions?.width)
            expect(name.right, r.textContent ?? '').toBeLessThanOrEqual(actions.left);
        }
      }
    }
  });
});

test('Outpost III: make, tune, insert and take out, and the lens is there exactly once', () => {
  arrive(2);
  standing(2, 3);
  bag().items.push(generateItem(sim.rng.loot, bag(), { kind: 'chest', level: 20, tier: 5 }));
  const frame = newest();
  bench(2);
  expect(press('outpost-gallery_synthesize_lens')).toMatchObject({ action: 'craft', hubId: 'hub_gallery' });
  const lens = newest();
  const { tier } = lens;
  bench(2);
  expect(press('outpost-gallery_synthesize_cue')).toMatchObject({ action: 'craft' });
  const pickBoth = () => {
    bench(2, lens.id);
    byId(`outpost-pick-${frame.id}`)?.click();
  };
  const copies = () => [...bag().items, frame.sockets?.lens].filter((i) => i?.id === lens.id).length;
  pickBoth();
  expect(press('outpost-gallery_optics_tune')).toMatchObject({ action: 'craft' });
  expect(lens.tier).toBe(tier + 1);
  pickBoth();
  const shown = Number(
    byId('outpost-insert')?.closest('.row')?.querySelector('.cur-scrip')?.textContent?.match(/\d+/)?.[0],
  );
  const { scrip } = bag().currencies;
  expect(press('outpost-insert')).toMatchObject({ recipeId: 'gallery_socket_assemble', action: 'craft' });
  expect(scrip - bag().currencies.scrip, 'the price on the button').toBe(shown);
  expect(copies()).toBe(1);
  bench(2, frame.id);
  expect(press('outpost-extract-lens')).toMatchObject({
    recipeId: 'gallery_socket_extract',
    action: 'craft',
  });
  expect(frame.sockets?.lens).toBeNull();
  expect(copies()).toBe(1);
  bench(2, frame.id);
  expect(byId('outpost-extract-lens')).toBeNull();
  expect(byId('socket-go'), 'the free socket list of the other benches').toBeNull();
});

test('Outpost IV: keys, a module and the step to Tier 5, opened by the second standing', () => {
  arrive(3);
  const item = newest();
  bench(3, item.id);
  expect(refusal('outpost-bleach_frame_ascend')).toContain('Standing Tier 2');
  for (let i = 0; i < 4; i++) {
    expect(press('outpost-bleach_mint_redaction')).toMatchObject({ action: 'craft' });
    bench(3, item.id);
  }
  expect(press('outpost-bleach_declassify_redaction')).toMatchObject({ action: 'craft' });
  expect(press('outpost-scrub-0')).toMatchObject({ recipeId: 'bleach_affix_scrub' });
  const returns = () => host.querySelector('[data-testid="returns-note"]')?.textContent ?? '';
  const limits = returns();
  expect(limits).toContain(`${item.value} Scrip`);
  bench(3, item.id);
  expect(press('outpost-bleach_frame_ascend')).toMatchObject({ action: 'craft' });
  expect(item.tier).toBe(5);
  bench(3, item.id);
  expect(returns(), 'the first improvement fixes the returns').toBe(limits);
});

test('Outpost V: at zero ENTROPY the bench explains how to earn it, then imbues and forges fixed Artifacts', () => {
  arrive(4);
  standing(4, 2);
  bag().items.push(generateItem(sim.rng.loot, bag(), { kind: 'chest', level: 20, tier: 5 }));
  const item = newest();
  bench(4, item.id);
  const hint = () => byId('outpost-friction-hint')?.textContent ?? '';
  expect(hint()).toContain('ENTROPY');
  expect(hint()).toContain('camera post (+8)');
  expect(hint()).toContain('8 seconds');
  expect(hint()).toContain('(+15)');
  expect(refusal('outpost-collapse_paradox_forge')).toBe('Needs 10 ENTROPY');
  expect(refusal('outpost-collapse_paradox_imbue')).toBe('Needs 1 ENTROPY');
  expect(byId('outpost-collapse_paradox_forge')?.getAttribute('aria-disabled')).toBe('true');

  setRun({ friction: 15 });
  bench(4, item.id);
  expect(byId('outpost-friction-hint')).toBeNull();
  expect(press('outpost-collapse_paradox_imbue')).toMatchObject({ action: 'craft', hubId: 'hub_collapse' });
  expect(item.tier).toBe(6);
  bench(4, item.id);
  expect(byId('outpost-collapse_paradox_reforge')).toBeNull();
  expect(item.affixes.every((a) => a.paradox)).toBe(true);
  bench(4, item.id);
  expect(press('outpost-collapse_paradox_forge')).toMatchObject({ action: 'craft' });
  expect(newest().tier).toBe(6);
});

test('Outpost II shows none of the catalogue panels', () => {
  arrive(1);
  for (const station of ['merchant', 'proptable'] as const) {
    show(1, station);
    expect(host.querySelector('[data-testid^="outpost-"]')).toBeNull();
  }
});

test('Outpost II merchant offers repair, restock and only the supplies that work', async () => {
  arrive(1, 8);
  show(1, 'merchant');
  expect(document.querySelector('[data-testid=stock-empty-merchant]')?.textContent).toBe('No gear in stock.');
  expect(document.querySelector<HTMLButtonElement>('[data-testid=buy-stim]')?.disabled).toBe(false);
  for (const button of buttons()) button.click();
  const commands = sent.map((c) => c.type);
  expect(commands).toContain('outpost2_upgrade_restock');
  expect(commands).toContain('outpost2_repair');
  expect(sent.flatMap((c) => (c.type === 'outpost2_buy_consumable' ? [c.itemId] : []))).toContain(
    'sodium_coolant_vial',
  );
  const shots = import.meta.env.VITE_REVIEW_SHOTS;
  if (shots) {
    await import('../../src/game/base.css');
    await page.viewport(1280, 720);
    await page.screenshot({ path: `${shots}/merchant-ii.png` });
  }
});

/** Pictures for the owner, taken only when a folder is given. */
test.skipIf(!import.meta.env.VITE_REVIEW_SHOTS)('review pictures of Outposts III and V', async () => {
  await import('../../src/game/base.css');
  await page.viewport(1280, 720);
  const shot = async (name: string, testid?: string) => {
    const at = byId(testid ?? 'station-greeting');
    for (const el of host.querySelectorAll('[data-testid=station-panel] *')) el.scrollTop = 0;
    at?.closest('.st-section')?.scrollIntoView({ block: 'start' });
    await page.screenshot({ path: `${import.meta.env.VITE_REVIEW_SHOTS}/${name}.png` });
  };
  for (const [depth, name] of [
    [2, 'outpost-iii'],
    [4, 'outpost-v'],
  ] as const) {
    arrive(depth);
    standing(depth, 3);
    const chest = generateItem(sim.rng.loot, bag(), { kind: 'chest', level: 20, tier: 5 });
    if (chest.sockets) chest.sockets.lens = makeGem(sim.rng.loot, bag(), 'lens', 20, 4);
    bag().items.push(chest, makeGem(sim.rng.loot, bag(), 'cue', 20, 3));
    show(depth, 'merchant');
    await shot(`${name}-shop`);
    bench(depth, chest.id);
    await shot(`${name}-bench`);
    await shot(`${name}-services`, 'outpost-calibrate');
    if (depth === 4) {
      setRun({ friction: 40 });
      bench(4, chest.id);
      await shot(`${name}-bench-open`);
    }
    if (depth === 2) destroySim(sim);
  }
});
