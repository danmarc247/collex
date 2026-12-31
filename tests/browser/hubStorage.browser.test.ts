import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createHubInteractionRouter } from '../../src/game/game/hubInteractionRouter';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { createRng } from '../../src/sim/core';
import { createSim, destroySim } from '../../src/sim/create';
import { addItem, generateItem, INVENTORY_CAPACITY, type Item } from '../../src/sim/items';
import { parseSave, toSave } from '../../src/sim/save';
import { step } from '../../src/sim/step';
import { deploySector1Zone, travel } from '../../src/sim/systems/flow';
import type { SimInternal } from '../../src/sim/systems/internal';
import { noActions } from '../../src/sim/world/actions';
import type { Sim } from '../../src/sim/world/sim';
import { Enemy, Health, Inventory, Position } from '../../src/sim/world/traits';

/* Collex-xkx1: every button of the stash locker and the bounty board, pressed in the real HUD with the
   real router and simulation behind it. The "disk" is what the game would have saved last. */

let host: HTMLElement;
let sim: Sim;
let hud: Hud;
let disk: string;
let sounds: string[];

function boot(save?: string): void {
  const parsed = save ? parseSave(JSON.parse(save)) : null;
  if (save) expect(parsed).not.toBeNull();
  sim = createSim({ seed: 7, scene: 'hub', ...(parsed ? { save: parsed } : {}) });
  host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  hud = createHud(host, store, {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  });
  store.setState({ flow: 'playing', scene: 'hub' });
  router = createHubInteractionRouter({
    sim,
    hud,
    openStationPanel: () => {},
    onPersist: () => {
      disk = JSON.stringify(toSave(sim));
    },
    onPlayAudio: (s) => void sounds.push(s),
  });
}
let router: ReturnType<typeof createHubInteractionRouter>;

function shutDown(): void {
  hud.dispose();
  host.remove();
  destroySim(sim);
}

/** Loads what the last press saved, like pressing F5. */
function reload(): void {
  shutDown();
  boot(disk);
}

const el = (id: string) => {
  const found = host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`no ${id}`);
  return found;
};
const inv = () => {
  const value = sim.world.get(Inventory);
  if (!value) throw new Error('no inventory');
  return value;
};
function give(kind: 'head' | 'chest' = 'head'): Item {
  const item = generateItem(createRng(inv().nextId), inv(), { tier: 1, level: 1, kind });
  expect(addItem(inv(), item)).toBe(true);
  return item;
}

beforeEach(() => {
  sounds = [];
  disk = '';
  boot();
});
afterEach(shutDown);

describe('stash locker', () => {
  test('an item goes into the stash and back by click, and survives a reload each time', () => {
    const item = give();
    router.openStash();
    expect(el('bag-slot-0').offsetHeight).toBeGreaterThan(0);
    expect(el('bag-slot-name-0').textContent).toBe(item.name);
    el('bag-slot-0').click();
    expect(el('stash-slot-name-0').textContent).toBe(item.name);
    expect(el('stash-bag-empty').offsetHeight).toBeGreaterThan(0);
    expect(el('stash-status-line').textContent).toMatch(/STORED IN TAB 1/);
    expect(sounds).toEqual(['equip']);

    reload();
    router.openStash();
    expect(el('stash-slot-name-0').textContent).toBe(item.name);
    el('stash-slot-0').click();
    expect(inv().items.map((it) => it.id)).toEqual([item.id]);

    reload();
    expect(inv().items.map((it) => it.id)).toEqual([item.id]);
    expect(sim.stash?.tabs.flat().filter(Boolean)).toEqual([]);
  });

  test('the open tab is the one that receives the item', () => {
    give();
    router.openStash();
    el('stash-tab-2').click();
    el('bag-slot-0').click();
    expect(sim.stash?.tabs[2]?.[0]).toBeTruthy();
    expect(el('stash-tab-2').getAttribute('aria-selected')).toBe('true');
  });

  test('with the keyboard the focus moves on to the next item', () => {
    give();
    give();
    router.openStash();
    el('bag-slot-1').focus();
    el('bag-slot-1').click();
    expect(document.activeElement).toBe(el('bag-slot-0'));
  });

  test('a full bag keeps the item in the stash and says so', () => {
    give();
    router.openStash();
    el('bag-slot-0').click();
    while (inv().items.length < INVENTORY_CAPACITY) give();
    el('stash-slot-0').click();
    expect(sim.stash?.tabs[0]?.[0]).toBeTruthy();
    expect(el('stash-status-line').textContent).toMatch(/BAG FULL/);
    expect(sounds.at(-1)).toBe('deny');
  });

  test('a preset is saved and put back on', () => {
    const worn = give('head');
    const other = give('head');
    step(sim, { ...noActions(), commands: [{ type: 'equip', itemId: worn.id }] });
    router.openStash();
    el('loadout-save-0').click();
    step(sim, { ...noActions(), commands: [{ type: 'equip', itemId: other.id }] });
    reload();
    router.openStash();
    el('loadout-apply-0').click();
    expect(inv().equipped.head?.id).toBe(worn.id);
  });

  test('prep skips reusable stims and scrap recovers materials', () => {
    give().junk = true;
    inv().currencies.scrip = 9000;
    inv().stims = 0;
    router.openStash();
    el('quick-prep-btn').click();
    expect(inv().stims).toBe(0);
    expect(inv().currencies.scrip).toBe(9000);
    const scrip = inv().currencies.scrip;
    el('bulk-scrap-btn').click();
    expect(inv().items).toHaveLength(1);
    el('bulk-scrap-btn').click();
    expect(inv().items).toHaveLength(0);
    expect(inv().currencies.scrip).toBeGreaterThan(scrip);
  });
});

describe('bounty board', () => {
  test('a bounty counts real kills and pays once, also after a reload', () => {
    const board = sim.hubBounties;
    const first = board?.bounties[0];
    if (!board || !first) throw new Error('no board');
    const bounty = { ...first, id: 'sweep', kind: 'kill_enemies' as const, target: 2 };
    sim.hubBounties = { ...board, bounties: [bounty, ...board.bounties.slice(1)] };
    router.openBounties();
    expect(el('hub-bounty-progress-num-sweep').textContent).toBe('0 / 2');

    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    const inner = sim as SimInternal;
    for (const enemy of [...sim.world.query(Enemy, Position)].slice(0, 2)) {
      const pos = enemy.get(Position);
      enemy.set(Health, { hp: 1, max: 1 });
      if (pos) inner.pendingExplosions.push({ x: pos.x, z: pos.z });
      step(sim, noActions());
    }
    expect(sim.hubBounties.bounties[0]?.status).toBe('completed');
    expect(travel(inner, 'hub')).toBe(true);

    router.openBounties();
    const scrip = inv().currencies.scrip;
    const items = inv().items.length;
    el('hub-bounty-claim-sweep').click();
    expect(inv().currencies.scrip).toBe(scrip + bounty.rewardScrip);
    expect(inv().items).toHaveLength(items + 1);
    expect(el('hub-bounty-notice').textContent).toMatch(/PAID/);
    el('hub-bounty-claim-sweep').click();
    reload();
    router.openBounties();
    expect(el('hub-bounty-status-sweep').textContent).toBe('CLAIMED');
    el('hub-bounty-claim-sweep').click();
    expect(inv().currencies.scrip).toBe(scrip + bounty.rewardScrip);
  });

  test('with a full bag the claim waits and the board says why', () => {
    const board = sim.hubBounties;
    if (!board) throw new Error('no board');
    const bounties = board.bounties.map((b) => ({ ...b, progress: b.target, status: 'completed' as const }));
    sim.hubBounties = { ...board, bounties };
    while (inv().items.length < INVENTORY_CAPACITY) give();
    router.openBounties();
    const id = bounties[0]?.id;
    el(`hub-bounty-claim-${id}`).click();
    expect(el('hub-bounty-notice').offsetHeight).toBeGreaterThan(0);
    expect(el('hub-bounty-notice').textContent).toMatch(/BAG FULL/);
    expect(getComputedStyle(el('hub-bounty-notice')).paddingLeft).toBe('10px');
    expect(sim.hubBounties.bounties[0]?.status).toBe('completed');
  });

  test('the board has no wing buttons', () => {
    router.openBounties();
    expect(host.querySelector('[data-testid="hub-bounty-wings-section"]')).toBeNull();
  });
});

test('bulk scrap confirms only the displayed marked tier 1 gear and preserves unmarked items after reload', () => {
  const junk = give();
  junk.junk = true;
  const keep = give();
  const lock = give();
  lock.locked = true;
  const before = inv().currencies.scrip;
  router.openStash();
  expect(el('bulk-scrap-preview').textContent).toContain(`+${junk.value} SCRIP (1 ITEM)`);
  el('bulk-scrap-btn').click();
  expect(inv().items).toHaveLength(3);
  expect(inv().currencies.scrip).toBe(before);
  el('bulk-scrap-btn').click();
  reload();
  expect(inv().items.map((i) => i.id)).toEqual([keep.id, lock.id]);
  expect(inv().currencies.scrip).toBe(before + junk.value);
});
test('switching marked items after the first press cannot scrap unseen gear even for the same price', () => {
  const before = inv().currencies.scrip;
  const first = give(),
    second = give();
  first.junk = true;
  second.value = first.value;
  router.openStash();
  el('bulk-scrap-btn').click();
  first.junk = false;
  second.junk = true;
  el('bulk-scrap-btn').click();
  expect(inv().items).toHaveLength(2);
  expect(inv().currencies.scrip).toBe(before);
});

test.each(['stash', 'calibration', 'bounty'] as const)(
  '%s dismissal with Escape and outside click restores gameplay focus',
  (kind) => {
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    document.body.append(canvas);
    try {
      for (const method of ['escape', 'backdrop']) {
        canvas.focus();
        if (kind === 'stash') router.openStash();
        else if (kind === 'bounty') hud.toggleBounties(true);
        else hud.toggleCalibrationBench(true);
        expect(hud.getActiveOutpostPanel()).toBe(kind);
        expect(hud.capturesInput()).toBe(true);
        if (method === 'escape')
          document.activeElement?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }),
          );
        else canvas.click();
        expect(hud.getActiveOutpostPanel()).toBeNull();
        expect(hud.capturesInput()).toBe(false);
        expect(document.activeElement).toBe(canvas);
      }
    } finally {
      canvas.remove();
    }
  },
);

test('switching services keeps the original gameplay focus target', () => {
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  document.body.append(canvas);
  try {
    canvas.focus();
    router.openStash();
    el('bulk-scrap-btn').focus();
    hud.toggleCalibrationBench(true);
    expect(hud.getActiveOutpostPanel()).toBe('calibration');
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }),
    );
    expect(hud.capturesInput()).toBe(false);
    expect(document.activeElement).toBe(canvas);
  } finally {
    canvas.remove();
  }
});
