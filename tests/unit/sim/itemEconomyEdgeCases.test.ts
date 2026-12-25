/** Regression tests for Collex-c0zf.5c: locked socketed gems, full-bag loadout presets, and Foundry reforge no-op. */

import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import {
  applyEconomyCommand,
  applyLoadoutPreset,
  awardOutpostStanding,
  CALIBRATION_TIER_SPECS,
  createEmptyStash,
  createOutpostServicesState,
  depositToStash,
  type EconomyCtx,
  executeOutpostRecipe,
  type LoadoutPreset,
  STANDING_THRESHOLDS,
  type StockShape,
} from '../../../src/sim/economy';
import {
  affixPool,
  generateItem,
  INVENTORY_CAPACITY,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  isItemOrSocketLocked,
  makeGem,
  starterInventory,
} from '../../../src/sim/items';
import { step } from '../../../src/sim/step';
import { actions, inv, makeSim } from './helpers';

function makeStock(): StockShape {
  return {
    merchant: [],
    gaffer: [],
    supervisor: [],
    gamblePrice: 50,
    stimPrice: 20,
    buyback: [],
  };
}

function makeFrameWithLockedGem(
  rng: ReturnType<typeof createRng>,
  inventory: InventoryState,
  slotKind: 'lens' | 'cue',
  locked = true,
): { frame: Item; gem: Item } {
  const frame = generateItem(rng, inventory, { tier: 5, level: 5, kind: 'chest' });
  frame.locked = false;
  const gem = makeGem(rng, inventory, slotKind, 5, 3);
  gem.locked = locked;
  frame.sockets = {
    lens: slotKind === 'lens' ? gem : null,
    cue: slotKind === 'cue' ? gem : null,
  };
  return { frame, gem };
}

function makeEconomyCtx(
  inventory: InventoryState,
  rng: ReturnType<typeof createRng>,
  near: EconomyCtx['near'],
): EconomyCtx {
  return {
    inv: inventory,
    stock: makeStock(),
    rng,
    near,
    events: [],
    level: 5,
    characterLevel: 10,
    friction: 0,
  };
}

describe('Bug 1: locked socketed gems protect their host Rig Frame from destructive actions', () => {
  test('isItemOrSocketLocked detects locked items, locked lens gems, and locked cue gems', () => {
    const rng = createRng(101);
    const inventory = starterInventory(rng);

    expect(isItemOrSocketLocked(null)).toBe(false);
    expect(isItemOrSocketLocked(undefined)).toBe(false);

    const unlocked = makeFrameWithLockedGem(rng, inventory, 'lens', false).frame;
    expect(isItemOrSocketLocked(unlocked)).toBe(false);

    const lockedHost = makeFrameWithLockedGem(rng, inventory, 'lens', false).frame;
    lockedHost.locked = true;
    expect(isItemOrSocketLocked(lockedHost)).toBe(true);

    const lockedLens = makeFrameWithLockedGem(rng, inventory, 'lens', true).frame;
    expect(isItemOrSocketLocked(lockedLens)).toBe(true);

    const lockedCue = makeFrameWithLockedGem(rng, inventory, 'cue', true).frame;
    expect(isItemOrSocketLocked(lockedCue)).toBe(true);
  });

  test('toggle_junk and salvage_junk refuse unlocked frames containing locked lens or cue gems', () => {
    for (const slotKind of ['lens', 'cue'] as const) {
      const sim = makeSim({ seed: 17, scene: 'hub' });
      const inventory = inv(sim);
      const { frame } = makeFrameWithLockedGem(sim.rng.loot, inventory, slotKind, true);
      inventory.items.push(frame);
      const tapeBefore = inventory.currencies.tape;

      step(sim, actions({ commands: [{ type: 'toggle_junk', itemId: frame.id }] }), 1 / 60);
      expect(frame.junk).toBe(false);
      expect(sim.events.some((ev) => ev.type === 'bark' && ev.line.includes('unlock before marking'))).toBe(
        true,
      );

      // Even if junk was somehow already flagged, salvage_junk must skip it.
      frame.junk = true;
      step(sim, actions({ commands: [{ type: 'salvage_junk' }] }), 1 / 60);
      expect(inventory.items.some((it) => it.id === frame.id)).toBe(true);
      expect(inventory.currencies.tape).toBe(tapeBefore);
    }
  });

  test('sell, scrap, mark_junk, and drop refuse unlocked frames containing locked socketed gems', () => {
    for (const slotKind of ['lens', 'cue'] as const) {
      const rng = createRng(23);
      const inventory = starterInventory(rng);
      const { frame } = makeFrameWithLockedGem(rng, inventory, slotKind, true);
      inventory.items.push(frame);
      const scripBefore = inventory.currencies.scrip;
      const tapeBefore = inventory.currencies.tape;

      const sellCtx = makeEconomyCtx(inventory, rng, 'merchant');
      expect(applyEconomyCommand({ type: 'sell', itemId: frame.id }, sellCtx)).toBe(false);
      expect(inventory.items.some((it) => it.id === frame.id)).toBe(true);
      expect(inventory.currencies.scrip).toBe(scripBefore);
      expect(sellCtx.events.some((ev) => ev.type === 'vendor' && ev.action === 'denied')).toBe(true);

      const scrapCtx = makeEconomyCtx(inventory, rng, 'proptable');
      expect(applyEconomyCommand({ type: 'scrap', itemId: frame.id }, scrapCtx)).toBe(false);
      expect(inventory.items.some((it) => it.id === frame.id)).toBe(true);
      expect(inventory.currencies.tape).toBe(tapeBefore);
      expect(scrapCtx.events.some((ev) => ev.type === 'vendor' && ev.action === 'denied')).toBe(true);

      const markCtx = makeEconomyCtx(inventory, rng, 'proptable');
      expect(applyEconomyCommand({ type: 'mark_junk', through: 6 }, markCtx)).toBe(false);
      expect(frame.junk).not.toBe(true);

      const dropCtx = makeEconomyCtx(inventory, rng, '');
      expect(applyEconomyCommand({ type: 'drop', itemId: frame.id }, dropCtx)).toBe(false);
      expect(
        dropCtx.events.some((ev) => ev.type === 'bark' && ev.line.includes('unlock before dropping')),
      ).toBe(true);
    }

    // Flow simCommand drop path must also block dropping unlocked frames with locked socketed gems.
    for (const slotKind of ['lens', 'cue'] as const) {
      const sim = makeSim({ seed: 31, scene: 'hub' });
      const inventory = inv(sim);
      const { frame } = makeFrameWithLockedGem(sim.rng.loot, inventory, slotKind, true);
      inventory.items.push(frame);

      step(sim, actions({ commands: [{ type: 'drop', itemId: frame.id }] }), 1 / 60);
      expect(inventory.items.some((it) => it.id === frame.id)).toBe(true);
      expect(sim.events.some((ev) => ev.type === 'bark' && ev.line.includes('unlock before dropping'))).toBe(
        true,
      );
    }
  });

  test('depositToStash and foundry_smelt_gear block unlocked frames with locked socketed gems', () => {
    for (const slotKind of ['lens', 'cue'] as const) {
      const rng = createRng(41);
      const inventory = starterInventory(rng);
      const stash = createEmptyStash();
      const { frame } = makeFrameWithLockedGem(rng, inventory, slotKind, true);
      inventory.items.push(frame);

      const depositRes = depositToStash(inventory, stash, frame.id, { tab: 0 });
      expect(depositRes).toEqual({ ok: false, reason: 'locked' });
      expect(inventory.items.some((it) => it.id === frame.id)).toBe(true);
      expect(stash.tabs[0]?.every((slot) => slot === null)).toBe(true);

      const outpostState = createOutpostServicesState(41, 2);
      const tapeBefore = inventory.currencies.tape;
      const scripBefore = inventory.currencies.scrip;
      const smeltRes = executeOutpostRecipe(outpostState, inventory, 'hub_foundry', {
        recipeId: 'foundry_smelt_gear',
        itemId: frame.id,
      });
      expect(smeltRes.ok).toBe(false);
      expect(smeltRes.reason).toBe('item_locked');
      expect(inventory.items.some((it) => it.id === frame.id)).toBe(true);
      expect(inventory.currencies.tape).toBe(tapeBefore);
      expect(inventory.currencies.scrip).toBe(scripBefore);
    }
  });
});

describe('Bug 2: applyLoadoutPreset processes equips before unequips at INVENTORY_CAPACITY', () => {
  test('succeeds at full inventory when net bag delta is 0 (equip empty slot frees room for unequip)', () => {
    const rng = createRng(53);
    const inventory = starterInventory(rng);

    // Equip weapon; leave head empty.
    const equippedWeapon = generateItem(rng, inventory, { tier: 2, level: 2, kind: 'weapon' });
    inventory.equipped.weapon = equippedWeapon;
    inventory.equipped.head = null;

    // Place a head item in the bag and fill the bag to exact INVENTORY_CAPACITY.
    const bagHead = generateItem(rng, inventory, { tier: 2, level: 2, kind: 'head' });
    inventory.items = [bagHead];
    while (inventory.items.length < INVENTORY_CAPACITY) {
      inventory.items.push(generateItem(rng, inventory, { tier: 1, level: 1, kind: 'boots' }));
    }
    expect(inventory.items).toHaveLength(INVENTORY_CAPACITY);

    // Preset unequips weapon (earlier in ITEM_SLOTS) and equips bagHead (later in ITEM_SLOTS).
    const preset: LoadoutPreset = {
      slot: 0,
      name: 'Swap Full Bag',
      equipped: {
        weapon: null,
        head: bagHead.id,
        chest: null,
        gloves: null,
        boots: null,
        lanyard: null,
      },
      skills: [null, null, null, null],
    };

    const result = applyLoadoutPreset(preset, inventory);
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
    expect(result.equippedSlots).toEqual(['head']);
    expect(result.unequippedSlots).toEqual(['weapon']);
    expect((inventory.equipped.head as { id: number } | null)?.id).toBe(bagHead.id);
    expect(inventory.equipped.weapon).toBeNull();
    expect(inventory.items).toHaveLength(INVENTORY_CAPACITY);
    expect(inventory.items.some((it) => it.id === equippedWeapon.id)).toBe(true);
  });

  test('warns cleanly without exceeding INVENTORY_CAPACITY when net bag delta is positive', () => {
    const rng = createRng(59);
    const inventory = starterInventory(rng);
    const equippedWeapon = generateItem(rng, inventory, { tier: 2, level: 2, kind: 'weapon' });
    inventory.equipped.weapon = equippedWeapon;
    inventory.items = [];
    while (inventory.items.length < INVENTORY_CAPACITY) {
      inventory.items.push(generateItem(rng, inventory, { tier: 1, level: 1, kind: 'boots' }));
    }

    const preset: LoadoutPreset = {
      slot: 1,
      name: 'Unequip Only',
      equipped: Object.fromEntries(ITEM_SLOTS.map((s) => [s, null])) as LoadoutPreset['equipped'],
      skills: [null, null, null, null],
    };

    const result = applyLoadoutPreset(preset, inventory);
    expect(result.ok).toBe(true);
    expect(result.unequippedSlots).toEqual([]);
    expect(result.warnings).toHaveLength(1);
    expect(inventory.equipped.weapon?.id).toBe(equippedWeapon.id);
    expect(inventory.items).toHaveLength(INVENTORY_CAPACITY);
  });
});

describe('Bug 3: foundry_smelt_reforge refuses no-op reforges without deducting currencies', () => {
  test('returns no_alternative and spends zero currency when tier >= 3, at foundry cap, and affixes is empty', () => {
    const rng = createRng(71);
    const inventory = starterInventory(rng);
    inventory.currencies.scrip = 500;
    inventory.currencies.tape = 100;
    const item = generateItem(rng, inventory, { tier: 3, level: 5, kind: 'weapon' });
    item.calibration = CALIBRATION_TIER_SPECS[1].maxPip;
    item.affixes = [];
    inventory.items.push(item);

    const state = createOutpostServicesState(71, 2);
    awardOutpostStanding(state, 'hub_foundry', STANDING_THRESHOLDS[2], 'supply');
    const beforeCurrencies = { ...inventory.currencies };
    const beforeStanding = state.hubs.hub_foundry.standingPoints;
    const beforeResale = item.resale;

    const res = executeOutpostRecipe(state, inventory, 'hub_foundry', {
      recipeId: 'foundry_smelt_reforge',
      itemId: item.id,
    });

    expect(res.ok).toBe(false);
    expect(res.reason).toBe('no_alternative');
    expect(res.costSpent).toEqual({ scrip: 0, tape: 0, redactions: 0 });
    expect(inventory.currencies).toEqual(beforeCurrencies);
    expect(state.hubs.hub_foundry.standingPoints).toBe(beforeStanding);
    expect(item.resale).toEqual(beforeResale);
  });

  test('returns no_alternative and spends zero currency when tier >= 3, at foundry cap, and affix pool is exhausted', () => {
    const rng = createRng(73);
    const inventory = starterInventory(rng);
    inventory.currencies.scrip = 500;
    inventory.currencies.tape = 100;
    const item = generateItem(rng, inventory, { tier: 3, level: 5, kind: 'lanyard' });
    item.calibration = CALIBRATION_TIER_SPECS[1].maxPip;
    // Fill item.affixes with every valid affix in the pool so rerollAffix returns false.
    const fullPool = affixPool('lanyard', item.weaponClass, item.tier);
    item.affixes = fullPool.map((def) => ({
      id: def.id,
      stat: def.stat,
      value: def.min,
      paradox: def.group === 'paradox',
    }));
    inventory.items.push(item);

    const state = createOutpostServicesState(73, 2);
    awardOutpostStanding(state, 'hub_foundry', STANDING_THRESHOLDS[2], 'supply');
    const beforeCurrencies = { ...inventory.currencies };
    const beforeAffixes = item.affixes.map((a) => ({ ...a }));
    const beforeStanding = state.hubs.hub_foundry.standingPoints;

    const res = executeOutpostRecipe(state, inventory, 'hub_foundry', {
      recipeId: 'foundry_smelt_reforge',
      itemId: item.id,
    });

    expect(res.ok).toBe(false);
    expect(res.reason).toBe('no_alternative');
    expect(res.costSpent).toEqual({ scrip: 0, tape: 0, redactions: 0 });
    expect(inventory.currencies).toEqual(beforeCurrencies);
    expect(item.affixes).toEqual(beforeAffixes);
    expect(state.hubs.hub_foundry.standingPoints).toBe(beforeStanding);
  });

  test('still succeeds when tier >= 3, at foundry cap, and a valid affix alternative exists', () => {
    const rng = createRng(79);
    const inventory = starterInventory(rng);
    inventory.currencies.scrip = 500;
    inventory.currencies.tape = 100;
    const item = generateItem(rng, inventory, { tier: 3, level: 5, kind: 'weapon' });
    item.calibration = CALIBRATION_TIER_SPECS[1].maxPip;
    const prevFirstAffixId = item.affixes[0]?.id;
    inventory.items.push(item);

    const state = createOutpostServicesState(79, 2);
    awardOutpostStanding(state, 'hub_foundry', STANDING_THRESHOLDS[2], 'supply');
    const res = executeOutpostRecipe(state, inventory, 'hub_foundry', {
      recipeId: 'foundry_smelt_reforge',
      itemId: item.id,
    });

    expect(res.ok).toBe(true);
    expect(item.affixes[0]?.id).not.toBe(prevFirstAffixId);
    expect(item.calibration).toBe(CALIBRATION_TIER_SPECS[1].maxPip);
    expect(inventory.currencies.scrip).toBeLessThan(500);
  });
});
