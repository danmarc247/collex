import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { stimPrice } from '../../../src/sim/economy';
import {
  applyLoadoutPreset,
  createEmptyLoadouts,
  LOADOUT_PRESET_COUNT,
  type LoadoutPreset,
  LoadoutPresetSchema,
  LoadoutPresetsSchema,
  saveLoadoutPreset,
} from '../../../src/sim/economy/loadouts';
import {
  AILMENT_CLEANSE_COST_BASE,
  bulkScrapUnlockedTier1,
  createEmptyStash,
  depositToStash,
  executeQuickPrep,
  quickPrepSummary,
  STASH_SLOTS_PER_TAB,
  STASH_TABS,
  StashDataSchema,
  type StashItem,
  selectStashTab,
  withdrawFromStash,
} from '../../../src/sim/economy/stash';
import { generateItem, starterInventory } from '../../../src/sim/items';
import { INVENTORY_CAPACITY, type InventoryState, MAX_STIMS } from '../../../src/sim/items/types';

function makeTestInventory(seed = 7): { inv: InventoryState; rng: ReturnType<typeof createRng> } {
  const rng = createRng(seed);
  const inv = starterInventory(rng);
  inv.currencies.scrip = 500;
  return { inv, rng };
}

describe('Hub Sector 1 Multi-Tab Stash Locker', () => {
  test('initializes 3 tabs with 40 empty slots each and navigates tabs', () => {
    const stash = createEmptyStash();
    expect(STASH_TABS).toBe(3);
    expect(STASH_SLOTS_PER_TAB).toBe(40);
    expect(stash.activeTab).toBe(0);
    expect(stash.tabs).toHaveLength(3);
    for (const tab of stash.tabs) {
      expect(tab).toHaveLength(40);
      expect(tab.every((s) => s === null)).toBe(true);
    }

    expect(selectStashTab(stash, 1)).toBe(true);
    expect(stash.activeTab).toBe(1);

    expect(selectStashTab(stash, 2)).toBe(true);
    expect(stash.activeTab).toBe(2);

    expect(selectStashTab(stash, -1)).toBe(false);
    expect(selectStashTab(stash, 3)).toBe(false);
    expect(selectStashTab(stash, 1.5)).toBe(false);
    expect(stash.activeTab).toBe(2);
  });

  test('deposits and withdraws items deterministically while respecting locked items', () => {
    const { inv, rng } = makeTestInventory(11);
    const stash = createEmptyStash();

    const itemA = generateItem(rng, inv, { tier: 2, level: 1, kind: 'chest' });
    const itemB = generateItem(rng, inv, { tier: 3, level: 2, kind: 'weapon' });
    const lockedItem = Object.assign(generateItem(rng, inv, { tier: 1, level: 1, kind: 'boots' }), {
      locked: true,
    });
    inv.items.push(itemA, itemB, lockedItem);

    // Locked item deposit is blocked and preserves inventory and stash
    const blocked = depositToStash(inv, stash, lockedItem.id, { tab: 0 });
    expect(blocked).toEqual({ ok: false, reason: 'locked' });
    expect(inv.items.some((it) => it.id === lockedItem.id)).toBe(true);
    expect(stash.tabs[0]?.every((s) => s === null)).toBe(true);

    // Deterministic auto-slot deposit into active tab
    const depA = depositToStash(inv, stash, itemA.id);
    expect(depA.ok).toBe(true);
    if (depA.ok) {
      expect(depA.tab).toBe(0);
      expect(depA.slot).toBe(0);
    }

    // Explicit tab & slot deposit
    const depB = depositToStash(inv, stash, itemB.id, { tab: 2, slot: 15 });
    expect(depB.ok).toBe(true);
    if (depB.ok) {
      expect(depB.tab).toBe(2);
      expect(depB.slot).toBe(15);
    }
    expect(stash.tabs[2]?.[15]?.id).toBe(itemB.id);

    // Reject occupied slot & invalid coordinates
    expect(depositToStash(inv, stash, lockedItem.id, { tab: 0, slot: 0 })).toEqual({
      ok: false,
      reason: 'locked',
    });
    const unlockedC = generateItem(rng, inv, { tier: 2, level: 1, kind: 'head' });
    inv.items.push(unlockedC);
    expect(depositToStash(inv, stash, unlockedC.id, { tab: 2, slot: 15 })).toEqual({
      ok: false,
      reason: 'slot_occupied',
    });
    expect(depositToStash(inv, stash, unlockedC.id, { tab: 5 })).toEqual({
      ok: false,
      reason: 'invalid_tab',
    });
    expect(depositToStash(inv, stash, unlockedC.id, { tab: 0, slot: 40 })).toEqual({
      ok: false,
      reason: 'invalid_slot',
    });

    // Withdraw by itemId and by coordinates
    const wA = withdrawFromStash(inv, stash, itemA.id);
    expect(wA.ok).toBe(true);
    expect(stash.tabs[0]?.[0]).toBeNull();
    expect(inv.items.some((it) => it.id === itemA.id)).toBe(true);

    const wB = withdrawFromStash(inv, stash, { tab: 2, slot: 15 });
    expect(wB.ok).toBe(true);
    expect(stash.tabs[2]?.[15]).toBeNull();
    expect(inv.items.some((it) => it.id === itemB.id)).toBe(true);

    // Empty withdraw returns not_found
    expect(withdrawFromStash(inv, stash, { tab: 2, slot: 15 })).toEqual({
      ok: false,
      reason: 'not_found',
    });
  });

  test('blocks deposit when tab is full and blocks withdraw when inventory is full', () => {
    const { inv, rng } = makeTestInventory(23);
    const stash = createEmptyStash();

    // Fill tab 1 completely (40 slots)
    for (let i = 0; i < STASH_SLOTS_PER_TAB; i++) {
      const it = generateItem(rng, inv, { tier: 2, level: 1, kind: 'gloves' });
      inv.items.push(it);
      const res = depositToStash(inv, stash, it.id, { tab: 1 });
      expect(res.ok).toBe(true);
    }

    const overflow = generateItem(rng, inv, { tier: 2, level: 1, kind: 'gloves' });
    inv.items.push(overflow);
    expect(depositToStash(inv, stash, overflow.id, { tab: 1 })).toEqual({
      ok: false,
      reason: 'stash_full',
    });
    // Still in inventory
    expect(inv.items.some((it) => it.id === overflow.id)).toBe(true);

    // Fill inventory to INVENTORY_CAPACITY
    while (inv.items.length < INVENTORY_CAPACITY) {
      inv.items.push(generateItem(rng, inv, { tier: 2, level: 1, kind: 'boots' }));
    }
    const withdrawBlocked = withdrawFromStash(inv, stash, { tab: 1, slot: 0 });
    expect(withdrawBlocked).toEqual({ ok: false, reason: 'inventory_full' });
    expect(stash.tabs[1]?.[0]).not.toBeNull();
  });

  test('persists stash via StashDataSchema including locked flag and handles legacy saves', () => {
    const { inv, rng } = makeTestInventory(31);
    const stash = createEmptyStash();
    selectStashTab(stash, 2);

    const lockedForStash: StashItem = generateItem(rng, inv, { tier: 3, level: 3, kind: 'lanyard' });
    lockedForStash.locked = true;
    // Simulate an item stored with locked flag after deposit
    const unlockedForDeposit = generateItem(rng, inv, { tier: 2, level: 2, kind: 'head' });
    inv.items.push(unlockedForDeposit);
    depositToStash(inv, stash, unlockedForDeposit.id, { tab: 2, slot: 4 });
    if (stash.tabs[0]) stash.tabs[0][7] = lockedForStash;

    const roundTripped = StashDataSchema.parse(JSON.parse(JSON.stringify(stash)));
    expect(roundTripped.activeTab).toBe(2);
    expect(roundTripped.tabs[2]?.[4]?.id).toBe(unlockedForDeposit.id);
    expect(roundTripped.tabs[0]?.[7]?.id).toBe(lockedForStash.id);
    expect(roundTripped.tabs[0]?.[7]?.locked).toBe(true);

    // Legacy save compatibility: undefined, empty object, or save missing `stash` key
    const fromUndefined = StashDataSchema.parse(undefined);
    expect(fromUndefined.activeTab).toBe(0);
    expect(fromUndefined.tabs).toHaveLength(3);
    expect(fromUndefined.tabs[0]).toHaveLength(40);

    const fromEmptyObj = StashDataSchema.parse({});
    expect(fromEmptyObj.tabs[1]?.every((s) => s === null)).toBe(true);

    // Reject duplicate item ids across tabs
    const dupStash = createEmptyStash();
    if (dupStash.tabs[0]) dupStash.tabs[0][0] = unlockedForDeposit;
    if (dupStash.tabs[1]) dupStash.tabs[1][0] = unlockedForDeposit;
    expect(StashDataSchema.safeParse(dupStash).success).toBe(false);
  });

  test('StashDataSchema rejects duplicate socketed gem IDs across stash slots and tabs', () => {
    const { inv, rng } = makeTestInventory(37);
    const frameA = generateItem(rng, inv, { tier: 5, level: 4, kind: 'chest' });
    const frameB = generateItem(rng, inv, { tier: 5, level: 4, kind: 'weapon' });
    const lensA = generateItem(rng, inv, { tier: 3, level: 4, kind: 'lens' });
    const cueA = generateItem(rng, inv, { tier: 3, level: 4, kind: 'cue' });
    const lensB = generateItem(rng, inv, { tier: 3, level: 4, kind: 'lens' });
    const cueB = generateItem(rng, inv, { tier: 3, level: 4, kind: 'cue' });
    frameA.sockets = { lens: lensA, cue: cueA };
    frameB.sockets = { lens: lensB, cue: cueB };

    // Distinct socketed gems across tabs are accepted
    const validStash = createEmptyStash();
    if (validStash.tabs[0]) validStash.tabs[0][0] = structuredClone(frameA);
    if (validStash.tabs[2]) validStash.tabs[2][5] = structuredClone(frameB);
    expect(StashDataSchema.safeParse(validStash).success).toBe(true);

    // Duplicate socketed gem ID across two stashed frames in different tabs is rejected
    const dupGemAcrossTabs = structuredClone(validStash);
    if (dupGemAcrossTabs.tabs[2]?.[5]?.sockets?.lens) {
      dupGemAcrossTabs.tabs[2][5].sockets.lens.id = lensA.id;
    }
    expect(StashDataSchema.safeParse(dupGemAcrossTabs).success).toBe(false);

    // Socketed gem ID colliding with another stashed top-level item ID is rejected
    const gemMatchesTopLevel = createEmptyStash();
    if (gemMatchesTopLevel.tabs[0]) gemMatchesTopLevel.tabs[0][0] = structuredClone(frameA);
    const standaloneGem = structuredClone(lensA);
    if (gemMatchesTopLevel.tabs[1]) gemMatchesTopLevel.tabs[1][0] = standaloneGem;
    expect(StashDataSchema.safeParse(gemMatchesTopLevel).success).toBe(false);

    // Duplicate gem IDs inside the same stashed item's lens and cue sockets is rejected
    const dupInsideSameFrame = createEmptyStash();
    const badFrame = structuredClone(frameA);
    if (badFrame.sockets?.cue) badFrame.sockets.cue.id = lensA.id;
    if (dupInsideSameFrame.tabs[0]) dupInsideSameFrame.tabs[0][0] = badFrame;
    expect(StashDataSchema.safeParse(dupInsideSameFrame).success).toBe(false);
  });
});

describe('Outpost-04 Quick-Prep & Bulk-Scrap Services', () => {
  test('bulkScrapUnlockedTier1 scraps only unlocked Tier 1 items with dry-run confirmation guard', () => {
    const { inv, rng } = makeTestInventory(41);
    inv.items = [];

    const t1Weapon = generateItem(rng, inv, { tier: 1, level: 1, kind: 'weapon' });
    const t1Armor = generateItem(rng, inv, { tier: 1, level: 2, kind: 'chest' });
    const t1Prop = generateItem(rng, inv, { tier: 1, level: 1, kind: 'prop' });
    const t1Locked = Object.assign(generateItem(rng, inv, { tier: 1, level: 1, kind: 'gloves' }), {
      locked: true,
    });
    const t2Armor = generateItem(rng, inv, { tier: 2, level: 1, kind: 'boots' });
    for (const item of [t1Weapon, t1Armor, t1Prop]) item.junk = true;
    inv.items.push(t1Weapon, t1Armor, t1Prop, t1Locked, t2Armor);

    const startScrip = inv.currencies.scrip;
    const expectedTally = t1Weapon.value + t1Armor.value + t1Prop.value;

    // Preview / confirmation guard does not mutate inventory
    const preview = bulkScrapUnlockedTier1(inv, { confirm: false });
    expect(preview.confirmed).toBe(false);
    expect(preview.scripTally).toBe(expectedTally);
    expect(preview.scrappedIds).toEqual([t1Weapon.id, t1Armor.id, t1Prop.id]);
    expect(preview.skippedLockedIds).toEqual([t1Locked.id]);
    expect(inv.currencies.scrip).toBe(startScrip);
    expect(inv.items).toHaveLength(5);

    // Execute confirmed bulk-scrap
    const exec = bulkScrapUnlockedTier1(inv, { confirm: true });
    expect(exec.confirmed).toBe(true);
    expect(exec.scripTally).toBe(expectedTally);
    expect(exec.scrappedIds).toEqual([t1Weapon.id, t1Armor.id, t1Prop.id]);
    expect(exec.skippedLockedIds).toEqual([t1Locked.id]);
    expect(inv.currencies.scrip).toBe(startScrip + expectedTally);
    expect(inv.items.map((it) => it.id)).toEqual([t1Locked.id, t2Armor.id]);
    // Equipped Tier 1 weapon stays untouched
    expect(inv.equipped.weapon).not.toBeNull();
  });

  test('quickPrepSummary and executeQuickPrep refill stims and cleanse ailments deterministically', () => {
    const { inv } = makeTestInventory(53);
    inv.stims = 2; // Needs 3 stims to reach MAX_STIMS (5)
    inv.currencies.scrip = 200;

    const unitStim = stimPrice(1); // 25
    const expectedStimCost = (MAX_STIMS - 2) * unitStim; // 75
    const expectedCleanseCost = 2 * AILMENT_CLEANSE_COST_BASE; // 30
    const expectedTotal = expectedStimCost + expectedCleanseCost;

    const summary = quickPrepSummary(inv, {
      level: 1,
      activeAilments: { burn: { active: true }, poison: { active: false }, shock: true },
    });
    expect(summary.stimsNeeded).toBe(3);
    expect(summary.stimRefillCost).toBe(expectedStimCost);
    expect(summary.activeAilments).toEqual(['burn', 'shock']);
    expect(summary.ailmentCleanseCost).toBe(expectedCleanseCost);
    expect(summary.totalCost).toBe(expectedTotal);
    expect(summary.canAfford).toBe(true);
    expect(summary.nothingToPrep).toBe(false);

    // Insufficient scrip does not mutate
    inv.currencies.scrip = expectedTotal - 1;
    const denied = executeQuickPrep(inv, {
      level: 1,
      activeAilments: ['burn', 'shock'],
    });
    expect(denied.ok).toBe(false);
    expect(inv.stims).toBe(2);
    expect(inv.currencies.scrip).toBe(expectedTotal - 1);

    // Sufficient scrip refills stims, reports cleansed ailments, deducts scrip
    inv.currencies.scrip = expectedTotal + 50;
    const applied = executeQuickPrep(inv, {
      level: 1,
      activeAilments: ['burn', 'shock'],
    });
    expect(applied.ok).toBe(true);
    if (applied.ok) {
      expect(applied.applied).toBe(true);
      expect(applied.stimsAdded).toBe(3);
      expect(applied.cleansedAilments).toEqual(['burn', 'shock']);
      expect(applied.scripSpent).toBe(expectedTotal);
    }
    expect(inv.stims).toBe(MAX_STIMS);
    expect(inv.currencies.scrip).toBe(50);

    // Nothing left to prep
    const idle = executeQuickPrep(inv, { level: 1, activeAilments: [] });
    expect(idle).toMatchObject({ ok: true, applied: false, stimsAdded: 0, scripSpent: 0 });
  });
});

describe('Calibration Bench 3-Slot Loadout Presets', () => {
  test('saves and applies 3 named loadout presets including gear and 1-2-3-4 skills', () => {
    const { inv, rng } = makeTestInventory(61);
    const presets = createEmptyLoadouts();
    expect(LOADOUT_PRESET_COUNT).toBe(3);
    expect(presets).toHaveLength(3);

    const rifle = generateItem(rng, inv, { tier: 2, level: 2, kind: 'weapon', weaponClass: 'rifle' });
    const chest = generateItem(rng, inv, { tier: 2, level: 2, kind: 'chest' });
    const helmet = generateItem(rng, inv, { tier: 3, level: 2, kind: 'head' });
    inv.equipped.weapon = rifle;
    inv.equipped.chest = chest;
    inv.equipped.head = helmet;

    const saveRes = saveLoadoutPreset(presets, 0, inv, {
      name: 'Arc Sniper',
      skills: ['rail_pierce', 'overcharge', null, 'emergency_vent'],
    });
    expect(saveRes.ok).toBe(true);
    if (saveRes.ok) {
      expect(saveRes.preset.slot).toBe(0);
      expect(saveRes.preset.name).toBe('Arc Sniper');
      expect(saveRes.preset.equipped.weapon).toBe(rifle.id);
      expect(saveRes.preset.equipped.chest).toBe(chest.id);
      expect(saveRes.preset.skills).toEqual(['rail_pierce', 'overcharge', null, 'emergency_vent']);
    }

    // Validate Zod persistence for presets
    const parsed = LoadoutPresetsSchema.parse(JSON.parse(JSON.stringify(presets)));
    expect(LoadoutPresetSchema.parse(parsed[0]).name).toBe('Arc Sniper');
    expect(LoadoutPresetsSchema.parse(undefined)).toEqual([null, null, null]);

    // Swap to different gear and save preset 2
    const baton = generateItem(rng, inv, { tier: 2, level: 2, kind: 'weapon', weaponClass: 'baton' });
    inv.items.push(rifle, chest, helmet);
    inv.equipped.weapon = baton;
    inv.equipped.chest = null;
    inv.equipped.head = null;

    const save2 = saveLoadoutPreset(presets, 1, inv, {
      name: 'Baton Bruiser',
      skills: ['arc_sweep', null, null, null],
    });
    expect(save2.ok).toBe(true);

    // Apply preset 0: equips rifle, chest, helmet from bag and puts baton in bag
    const apply0 = applyLoadoutPreset(presets, 0, inv);
    expect(apply0.ok).toBe(true);
    expect(apply0.missingItems).toEqual([]);
    expect(apply0.warnings).toEqual([]);
    expect(inv.equipped.weapon?.id).toBe(rifle.id);
    expect((inv.equipped.chest as { id: number } | null)?.id).toBe(chest.id);
    expect((inv.equipped.head as { id: number } | null)?.id).toBe(helmet.id);
    expect(inv.items.some((it) => it.id === baton.id)).toBe(true);
    expect(apply0.skills).toEqual(['rail_pierce', 'overcharge', null, 'emergency_vent']);

    // Apply preset 1: equips baton, unequips chest and head
    const apply1 = applyLoadoutPreset(presets, 1, inv);
    expect(apply1.ok).toBe(true);
    expect(inv.equipped.weapon?.id).toBe(baton.id);
    expect(inv.equipped.chest).toBeNull();
    expect(inv.equipped.head).toBeNull();
    expect(apply1.unequippedSlots).toEqual(['head', 'chest']);
    expect(apply1.skills).toEqual(['arc_sweep', null, null, null]);
  });

  test('gracefully handles missing, scrapped, and stashed items without throwing', () => {
    const { inv, rng } = makeTestInventory(73);
    const stash = createEmptyStash();
    const presets = createEmptyLoadouts();

    const weapon = generateItem(rng, inv, { tier: 2, level: 1, kind: 'weapon' });
    const chest = generateItem(rng, inv, { tier: 2, level: 1, kind: 'chest' });
    const boots = generateItem(rng, inv, { tier: 2, level: 1, kind: 'boots' });
    inv.equipped.weapon = weapon;
    inv.equipped.chest = chest;
    inv.equipped.boots = boots;

    saveLoadoutPreset(presets, 2, inv, {
      name: 'Field Kit',
      skills: ['dash_slam', 'flare', 'shield', null],
    });

    // Move everything to bag, then stash chest and scrap/remove boots
    inv.items.push(weapon, chest, boots);
    inv.equipped.weapon = null;
    inv.equipped.chest = null;
    inv.equipped.boots = null;

    const depChest = depositToStash(inv, stash, chest.id, { tab: 1, slot: 9 });
    expect(depChest.ok).toBe(true);
    // Simulate boots having been scrapped/sold
    inv.items = inv.items.filter((it) => it.id !== boots.id);

    const res = applyLoadoutPreset(presets, 2, inv, { stash });
    expect(res.ok).toBe(true);
    // Available weapon still gets equipped
    expect((inv.equipped.weapon as { id: number } | null)?.id).toBe(weapon.id);
    expect(res.equippedSlots).toContain('weapon');
    // Missing/stashed items are reported cleanly with warnings
    expect(res.missingItems).toEqual([
      { slot: 'chest', itemId: chest.id, status: 'stashed', stashLocation: { tab: 1, slot: 9 } },
      { slot: 'boots', itemId: boots.id, status: 'missing' },
    ]);
    expect(res.warnings).toHaveLength(2);
    expect(res.skills).toEqual(['dash_slam', 'flare', 'shield', null]);

    // Empty slot & invalid slot never throw
    expect(applyLoadoutPreset(presets, 0, inv)).toMatchObject({ ok: false, reason: 'empty_preset' });
    expect(applyLoadoutPreset(presets, 99, inv)).toMatchObject({ ok: false, reason: 'invalid_slot' });
    expect(saveLoadoutPreset(presets, -1, inv)).toEqual({ ok: false, reason: 'invalid_slot' });

    // Direct LoadoutPreset overload also works
    const directRes = applyLoadoutPreset(presets[2] as LoadoutPreset, inv, { stash });
    expect(directRes.ok).toBe(true);
    expect(directRes.missingItems).toHaveLength(2);
  });

  test('warns without losing item when preset unequips a slot while inventory is full', () => {
    const { inv, rng } = makeTestInventory(89);
    const presets = createEmptyLoadouts();
    inv.equipped.chest = null;
    saveLoadoutPreset(presets, 0, inv, { name: 'Light Kit', skills: [] });

    const chest = generateItem(rng, inv, { tier: 2, level: 1, kind: 'chest' });
    inv.equipped.chest = chest;
    while (inv.items.length < INVENTORY_CAPACITY) {
      inv.items.push(generateItem(rng, inv, { tier: 2, level: 1, kind: 'boots' }));
    }

    const res = applyLoadoutPreset(presets, 0, inv);
    expect(res.ok).toBe(true);
    expect(inv.equipped.chest?.id).toBe(chest.id);
    expect(res.unequippedSlots).toEqual([]);
    expect(res.warnings.some((w) => w.includes('inventory is full'))).toBe(true);
  });

  test('stash and loadout operations are deterministic across identical seeds and command sequences', () => {
    const runSequence = () => {
      const { inv, rng } = makeTestInventory(101);
      const stash = createEmptyStash();
      const presets = createEmptyLoadouts();

      const item1 = generateItem(rng, inv, { tier: 1, level: 1, kind: 'chest' });
      const item2 = generateItem(rng, inv, { tier: 2, level: 1, kind: 'boots' });
      inv.items.push(item1, item2);

      depositToStash(inv, stash, item2.id, { tab: 1, slot: 3 });
      saveLoadoutPreset(presets, 0, inv, { name: 'Run', skills: ['s1', null, 's3', null] });
      item1.junk = true;
      bulkScrapUnlockedTier1(inv, { confirm: true });
      withdrawFromStash(inv, stash, item2.id);
      const applied = applyLoadoutPreset(presets, 0, inv, { stash });
      const qp = executeQuickPrep(inv, { level: 2, activeAilments: ['burn', 'poison'] });
      return { inv, stash, presets, applied, qp };
    };

    expect(runSequence()).toEqual(runSequence());
  });
});
