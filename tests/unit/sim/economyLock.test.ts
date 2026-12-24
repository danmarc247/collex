import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { applyEconomyCommand, type EconomyCtx, type StockShape, scrapValue } from '../../../src/sim/economy';
import { generateItem, makePropBrick } from '../../../src/sim/items';
import { type InventoryState, ITEM_SLOTS, type Item } from '../../../src/sim/items/types';
import type { StationKind } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import type { SimEvent } from '../../../src/sim/world/events';
import { actions, inv, makeSim, must, placePlayer } from './helpers';

function emptyStock(): StockShape {
  return {
    merchant: [],
    gaffer: [],
    supervisor: [],
    gamblePrice: 60,
    stimPrice: 30,
  };
}

function makeInventory(seed = 11): { inv: InventoryState; rng: ReturnType<typeof createRng> } {
  const rng = createRng(seed);
  const state: InventoryState = {
    items: [],
    equipped: Object.fromEntries(ITEM_SLOTS.map((slot) => [slot, null])) as InventoryState['equipped'],
    stims: 2,
    currencies: { scrip: 250, tape: 40, redactions: 3 },
    nextId: 1,
  };
  return { inv: state, rng };
}

function makeCtx(
  invState: InventoryState,
  rng: ReturnType<typeof createRng>,
  near: StationKind | '' = '',
): EconomyCtx {
  return {
    inv: invState,
    stock: emptyStock(),
    rng,
    near,
    events: [] as SimEvent[],
    level: 3,
    characterLevel: 3,
    friction: 0,
  };
}

function standAt(sim: ReturnType<typeof makeSim>, kind: StationKind): void {
  const st = sim.level.stations.find((s) => s.kind === kind);
  if (!st) throw new Error(`missing station ${kind}`);
  for (const [dx, dz] of [
    [0, 1.1],
    [0, -1.1],
    [1.1, 0],
    [-1.1, 0],
  ] as const) {
    const x = st.x + dx;
    const z = st.z + dz;
    const cell = Math.floor(z) * sim.nav.w + Math.floor(x);
    if (sim.nav.walk[cell] === 1) {
      placePlayer(sim, x, z);
      return;
    }
  }
  placePlayer(sim, st.x, st.z);
}

describe('toggle_lock and locked item economy guards', () => {
  test('toggle_lock flips locked flag on bag and equipped items regardless of station proximity', () => {
    const { inv: state, rng } = makeInventory();
    const bagItem = generateItem(rng, state, { kind: 'boots', level: 2, tier: 2 });
    const equippedWeapon = generateItem(rng, state, { kind: 'weapon', level: 2, tier: 3 });
    state.items.push(bagItem);
    state.equipped.weapon = equippedWeapon;

    const ctx = makeCtx(state, rng, '');
    expect(bagItem.locked).toBeUndefined();
    bagItem.junk = true;
    expect(applyEconomyCommand({ type: 'toggle_lock', itemId: bagItem.id }, ctx)).toBe(true);
    expect(bagItem.locked).toBe(true);
    expect(bagItem.junk).toBe(false);
    expect(applyEconomyCommand({ type: 'toggle_lock', itemId: bagItem.id }, ctx)).toBe(true);
    expect(bagItem.locked).toBe(false);
    expect(bagItem.junk).toBe(false);

    expect(applyEconomyCommand({ type: 'toggle_lock', itemId: equippedWeapon.id }, ctx)).toBe(true);
    expect(equippedWeapon.locked).toBe(true);
    expect(applyEconomyCommand({ type: 'toggle_lock', itemId: equippedWeapon.id }, ctx)).toBe(true);
    expect(equippedWeapon.locked).toBe(false);

    expect(applyEconomyCommand({ type: 'toggle_lock', itemId: 999_999 }, ctx)).toBe(false);
    expect(ctx.events).toHaveLength(0);
  });

  test('sell refuses locked bag items without mutating inventory or scrip, then succeeds after unlock', () => {
    const { inv: state, rng } = makeInventory(17);
    const item = generateItem(rng, state, { kind: 'gloves', level: 4, tier: 3 });
    state.items.push(item);
    const ctx = makeCtx(state, rng, 'merchant');

    expect(applyEconomyCommand({ type: 'toggle_lock', itemId: item.id }, ctx)).toBe(true);
    const scripBefore = state.currencies.scrip;

    expect(applyEconomyCommand({ type: 'sell', itemId: item.id }, ctx)).toBe(false);
    expect(state.items.map((x) => x.id)).toEqual([item.id]);
    expect(state.currencies.scrip).toBe(scripBefore);
    expect(
      ctx.events.some(
        (ev) =>
          ev.type === 'vendor' &&
          ev.station === 'merchant' &&
          ev.action === 'denied' &&
          ev.item?.id === item.id,
      ),
    ).toBe(true);
    expect(ctx.events.some((ev) => ev.type === 'bark')).toBe(true);

    ctx.events.length = 0;
    expect(applyEconomyCommand({ type: 'toggle_lock', itemId: item.id }, ctx)).toBe(true);
    expect(applyEconomyCommand({ type: 'sell', itemId: item.id }, ctx)).toBe(true);
    expect(state.items).toHaveLength(0);
    expect(state.currencies.scrip).toBe(scripBefore + item.value);
    expect(
      ctx.events.some((ev) => ev.type === 'vendor' && ev.station === 'merchant' && ev.action === 'sell'),
    ).toBe(true);
  });

  test('Salvage obsolete fixed-level item', () => {
    const { inv: state, rng } = makeInventory();
    const item = generateItem(rng, state, { kind: 'chest', level: 10, tier: 1 });
    state.items.push(item);
    const ctx = { ...makeCtx(state, rng, 'proptable'), characterLevel: 30 };
    const before = { ...state.currencies };
    const payout = scrapValue(item);
    expect(payout).toBeGreaterThan(0);
    expect(applyEconomyCommand({ type: 'scrap', itemId: item.id }, ctx)).toBe(true);
    expect(item.level).toBe(10);
    expect(state.items).toHaveLength(0);
    expect(state.currencies).toEqual({ ...before, tape: before.tape + payout });
  });

  test('scrap refuses locked bag gear and prop bricks, then succeeds after unlock', () => {
    const { inv: state, rng } = makeInventory(23);
    const armor = generateItem(rng, state, { kind: 'chest', level: 5, tier: 4 });
    const brick: Item = makePropBrick(rng, state, 2);
    state.items.push(armor, brick);
    const ctx = makeCtx(state, rng, 'proptable');

    applyEconomyCommand({ type: 'toggle_lock', itemId: armor.id }, ctx);
    applyEconomyCommand({ type: 'toggle_lock', itemId: brick.id }, ctx);
    const tapeBefore = state.currencies.tape;

    expect(applyEconomyCommand({ type: 'scrap', itemId: armor.id }, ctx)).toBe(false);
    expect(applyEconomyCommand({ type: 'scrap', itemId: brick.id }, ctx)).toBe(false);
    expect(state.items.map((x) => x.id)).toEqual([armor.id, brick.id]);
    expect(state.currencies.tape).toBe(tapeBefore);
    expect(
      ctx.events.filter((ev) => ev.type === 'vendor' && ev.station === 'proptable' && ev.action === 'denied'),
    ).toHaveLength(2);
    expect(ctx.events.filter((ev) => ev.type === 'bark')).toHaveLength(2);

    ctx.events.length = 0;
    applyEconomyCommand({ type: 'toggle_lock', itemId: armor.id }, ctx);
    expect(applyEconomyCommand({ type: 'scrap', itemId: armor.id }, ctx)).toBe(true);
    expect(state.currencies.tape).toBe(tapeBefore + scrapValue(armor));
    expect(state.items.map((x) => x.id)).toEqual([brick.id]);
  });

  test('scrap and sell preserve station proximity denial when away from station', () => {
    const { inv: state, rng } = makeInventory(29);
    const item = generateItem(rng, state, { kind: 'head', level: 3, tier: 2 });
    item.locked = true;
    state.items.push(item);
    const ctx = makeCtx(state, rng, '');

    expect(applyEconomyCommand({ type: 'sell', itemId: item.id }, ctx)).toBe(false);
    expect(applyEconomyCommand({ type: 'scrap', itemId: item.id }, ctx)).toBe(false);
    expect(state.items).toHaveLength(1);
    expect(ctx.events).toEqual([
      { type: 'vendor', station: 'merchant', action: 'denied', item: null },
      { type: 'vendor', station: 'proptable', action: 'denied', item: null },
    ]);
  });

  test('drop guard in applyEconomyCommand refuses locked items and emits a bark', () => {
    const { inv: state, rng } = makeInventory(31);
    const lockedBag = generateItem(rng, state, { kind: 'lanyard', level: 2, tier: 3 });
    lockedBag.locked = true;
    const lockedEquipped = generateItem(rng, state, { kind: 'weapon', level: 2, tier: 3 });
    lockedEquipped.locked = true;
    state.items.push(lockedBag);
    state.equipped.weapon = lockedEquipped;

    const ctx = makeCtx(state, rng, '');
    expect(applyEconomyCommand({ type: 'drop', itemId: lockedBag.id }, ctx)).toBe(false);
    expect(applyEconomyCommand({ type: 'drop', itemId: lockedEquipped.id }, ctx)).toBe(false);
    expect(state.items.map((x) => x.id)).toEqual([lockedBag.id]);
    expect(state.equipped.weapon?.id).toBe(lockedEquipped.id);
    expect(ctx.events.filter((ev) => ev.type === 'bark')).toHaveLength(2);
  });

  test('locked items can still be equipped, unequipped, and calibrated', () => {
    const { inv: state, rng } = makeInventory(37);
    const lockedBoots = generateItem(rng, state, { kind: 'boots', level: 3, tier: 2 });
    lockedBoots.locked = true;
    state.items.push(lockedBoots);

    const ctx = makeCtx(state, rng, 'proptable');
    expect(applyEconomyCommand({ type: 'equip', itemId: lockedBoots.id }, ctx)).toBe(true);
    expect(state.equipped.boots?.id).toBe(lockedBoots.id);
    expect(applyEconomyCommand({ type: 'calibrate', itemId: lockedBoots.id }, ctx)).toBe(true);
    expect(lockedBoots.calibration).toBe(1);
    expect(applyEconomyCommand({ type: 'unequip', slot: 'boots' }, ctx)).toBe(true);
    expect(state.items.some((x) => x.id === lockedBoots.id)).toBe(true);
  });

  test('step() integration: toggle_lock protects bag items from drop, sell and scrap', () => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    const item = generateItem(sim.rng.loot, inv(sim), { kind: 'boots', level: 3, tier: 3 });
    inv(sim).items.push(item);

    step(sim, actions({ commands: [{ type: 'toggle_lock', itemId: item.id }] }));
    expect(must(inv(sim).items.find((x) => x.id === item.id)).locked).toBe(true);
    step(sim, actions({ commands: [{ type: 'drop', itemId: item.id }] }));
    expect(inv(sim).items).toContainEqual(expect.objectContaining({ id: item.id, locked: true }));
    expect(sim.events.some((event) => event.type === 'bark')).toBe(true);

    standAt(sim, 'merchant');
    const scripBefore = inv(sim).currencies.scrip;
    step(sim, actions({ commands: [{ type: 'sell', itemId: item.id }] }));
    expect(inv(sim).items.some((x) => x.id === item.id)).toBe(true);
    expect(inv(sim).currencies.scrip).toBe(scripBefore);
    expect(
      sim.events.some((ev) => ev.type === 'vendor' && ev.station === 'merchant' && ev.action === 'denied'),
    ).toBe(true);

    standAt(sim, 'proptable');
    const tapeBefore = inv(sim).currencies.tape;
    step(sim, actions({ commands: [{ type: 'scrap', itemId: item.id }] }));
    expect(inv(sim).items.some((x) => x.id === item.id)).toBe(true);
    expect(inv(sim).currencies.tape).toBe(tapeBefore);
    expect(
      sim.events.some((ev) => ev.type === 'vendor' && ev.station === 'proptable' && ev.action === 'denied'),
    ).toBe(true);
  });
});
