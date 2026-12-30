/** The workshop in the real panel, fed by a real simulation: mouse, keyboard and pad. */
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { createRng } from '../../src/sim/core';
import { applyEconomyCommand, type EconomyCtx } from '../../src/sim/economy';
import {
  AFFIX_BY_ID,
  generateItem,
  type InventoryState,
  type Item,
  type ItemSlot,
  makeAffix,
  starterInventory,
  type Tier,
} from '../../src/sim/items';

let host: HTMLElement;
let hud: Hud;
let store: StoreApi<HudState>;
let bag: InventoryState;

/** Every order goes through the simulation's own command, as in the game. */
function play(): void {
  const ctx: EconomyCtx = {
    inv: bag,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
    rng: createRng(1),
    near: 'dubbing',
    events: [],
    level: 12,
    characterLevel: 20,
    friction: 0,
  };
  const intents = new Proxy({} as HudIntents, {
    get: (_, name) =>
      name === 'command'
        ? (cmd: Parameters<HudIntents['command']>[0]) => {
            applyEconomyCommand(cmd, ctx);
            feed();
          }
        : name === 'openStation'
          ? (openStation: HudState['openStation']) => store.setState({ openStation })
          : () => undefined,
  });
  store = createHudStore();
  hud = createHud(host, store, intents);
}

const feed = () => {
  const { items, equipped, currencies, workshop } = structuredClone(bag);
  store.setState({ items, equipped, currencies, workshop });
};

function gear(kind: ItemSlot, tier: Tier, ids: readonly string[], seed = 1): Item {
  const item = generateItem(createRng(seed), bag, { level: 12, tier, kind });
  item.affixes = ids.map((id, i) => {
    const def = AFFIX_BY_ID.get(id);
    if (!def) throw new Error(id);
    return makeAffix(createRng(i + 1), def, 12);
  });
  bag.items.push(item);
  return item;
}

const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const must = (id: string): HTMLElement => {
  const el = find(id);
  if (!el) throw new Error(`no ${id}`);
  return el;
};
const byKey = (key: string): HTMLElement => {
  const el = host.querySelector<HTMLElement>(`[data-testid=station-panel] [data-key="${key}"]`);
  if (!el) throw new Error(`no control ${key}`);
  return el;
};
const text = (id: string) => must(id).textContent ?? '';
const wallet = () => ({ ...bag.currencies });

let donor: Item;
let boots: Item;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  bag = starterInventory(createRng(1));
  Object.assign(bag.currencies, { scrip: 9000, tape: 900, redactions: 3 });
  donor = gear('boots', 2, ['flat_move_speed']);
  boots = gear('boots', 3, ['flat_armor', 'retention', 'dodge_distance'], 2);
  play();
  feed();
  store.setState({ flow: 'playing', openStation: 'dubbing' });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

describe('workshop panel', () => {
  // Scenario: Cost, gain and loss first
  test('mouse: extract, then imprint; cost, gain and loss stand there before the click', async () => {
    await userEvent.click(byKey(`ws:item:${donor.id}`));
    await userEvent.click(must('workshop-affix-0'));
    const card = text('workshop-preview');
    expect(card).toMatch(/COST.*Alloy & Bolts/);
    expect(card).toContain('goes into store');
    expect(card).toContain(`Destroys ${donor.name}`);
    const before = wallet();
    await userEvent.click(must('workshop-confirm'));
    expect(bag.items.map((i) => i.id)).toEqual([boots.id]);
    expect(bag.currencies.tape).toBeLessThan(before.tape);
    expect(text('workshop-store')).toContain('Move Speed');
    expect(text('workshop-done')).toContain('in store');

    await userEvent.click(must('workshop-imprint'));
    await userEvent.click(byKey(`ws:item:${boots.id}`));
    await userEvent.click(must('workshop-affix-0'));
    expect(text('workshop-preview')).toContain('Replaces ');
    expect(text('workshop-preview')).toMatch(/WHEN WORN/);
    await userEvent.click(must('workshop-confirm'));
    expect(boots.affixes[0]?.id).toBe('flat_move_speed');
    expect(text('workshop-store')).toContain('nothing');
  });

  test('cancel leads back and changes nothing', async () => {
    const before = structuredClone(bag);
    for (const op of ['extract', 'protect', 'overclock', 'reroll']) {
      await userEvent.click(must(`workshop-${op}`));
      const item = op === 'extract' ? donor : boots;
      await userEvent.click(byKey(`ws:item:${item.id}`));
      if (op !== 'overclock') await userEvent.click(must('workshop-affix-0'));
      await userEvent.click(must('workshop-cancel'));
      expect(find('workshop-preview')).toBeNull();
    }
    expect(bag).toEqual(before);
  });

  test('keyboard alone: overclock shows benefit, price and what else the key buys', async () => {
    byKey('ws:op:overclock').focus();
    await userEvent.keyboard('{Enter}');
    expect(document.activeElement).toBe(byKey('ws:op:overclock'));
    const goal = `ws:item:${boots.id}`;
    for (let i = 0; i < 30 && (document.activeElement as HTMLElement).dataset.key !== goal; i++)
      await userEvent.keyboard('{Tab}');
    await userEvent.keyboard('{Enter}');
    expect(text('workshop-preview')).toMatch(/COST.*1.*Cipher Key/);
    expect(text('workshop-preview')).toContain('Outpost IV');
    expect(must('workshop-preview').querySelectorAll('.is-loss')).toHaveLength(2);
    for (let i = 0; i < 30 && (document.activeElement as HTMLElement).dataset.key !== 'ws:confirm'; i++)
      await userEvent.keyboard('{Tab}');
    await userEvent.keyboard('{Enter}');
    expect(boots.overclock).toBeDefined();
    expect(bag.currencies.redactions).toBe(2);
  });

  test('pad alone: five refusals lead to three choices, and one is taken for free', () => {
    const move = (key: string) => {
      for (let i = 0; i < 60 && (document.activeElement as HTMLElement)?.dataset.key !== key; i++)
        hud.menuAction('next');
      expect((document.activeElement as HTMLElement).dataset.key).toBe(key);
      hud.menuAction('activate');
    };
    move('ws:op:reroll');
    move(`ws:item:${boots.id}`);
    move('ws:affix:1');
    for (let i = 0; i < 5; i++) {
      expect(text('workshop-rejected')).toContain(`${i} of 5`);
      move('ws:confirm');
      expect(text('workshop-preview')).toContain('ROLLED');
      expect(boots.affixes[1]?.id).toBe('retention');
      move('ws:keep');
    }
    expect(text('workshop-preview')).toContain('CHOOSE ONE OF 3');
    const paid = wallet();
    move('ws:choice:2');
    const wanted = byKey('ws:choice:2').textContent?.replace('✓ ', '');
    expect(text('workshop-preview')).toContain(`GAIN${wanted}`);
    move('ws:confirm');
    expect(boots.affixes[1]?.id).not.toBe('retention');
    expect(wallet()).toEqual(paid);
  });

  test('a second extraction asks before it throws the stored module away', async () => {
    bag.workshop = { orders: 1, stored: { id: 'retention', value: 9, kind: 'boots', level: 12 } };
    feed();
    await userEvent.click(byKey(`ws:item:${donor.id}`));
    await userEvent.click(must('workshop-affix-0'));
    expect(find('workshop-confirm')).toBeNull();
    expect(text('workshop-preview')).toContain('room for one');
    await userEvent.click(must('workshop-replace'));
    expect(text('workshop-preview')).toContain('Throws away');
    expect(bag.workshop.stored?.id).toBe('retention');
    await userEvent.click(must('workshop-confirm'));
    expect(bag.workshop.stored?.id).toBe('flat_move_speed');
  });

  // Scenario: Refused order
  test('locked, fixed and unaffordable say why, and refuse the click', async () => {
    boots.locked = true;
    bag.currencies.tape = 0;
    feed();
    await userEvent.click(must('workshop-protect'));
    expect(byKey(`ws:item:${boots.id}`).getAttribute('aria-disabled')).toBe('true');
    expect(text('workshop-items')).toContain('Unlock it in the bag');
    await userEvent.click(byKey(`ws:item:${donor.id}`));
    await userEvent.click(must('workshop-affix-0'));
    expect(must('workshop-confirm').getAttribute('aria-disabled')).toBe('true');
    expect(text('workshop-preview')).toMatch(/\d+ Alloy & Bolts missing/);
    must('workshop-confirm').click();
    expect(donor.workshop).toBeUndefined();
  });

  test('the panel fits a small window', async () => {
    await page.viewport(800, 600);
    await userEvent.click(must('workshop-overclock'));
    await userEvent.click(byKey(`ws:item:${boots.id}`));
    const panel = must('station-panel');
    expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
    const box = must('workshop-preview').getBoundingClientRect();
    const outer = panel.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(outer.left);
    expect(box.right).toBeLessThanOrEqual(outer.right);
  });
});
