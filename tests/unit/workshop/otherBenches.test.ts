/** The benches of Outposts II, IV and V keep to the same rules as the workshop. */
import { describe, expect, test } from 'vitest';
import {
  createOutpostServicesState,
  executeOutpostRecipe,
  OUTPOST_RECIPE_CATALOG,
  type OutpostCraftRequest,
} from '../../../src/sim/economy';
import {
  changeableAffixes,
  drawbacksOf,
  flexibleAffixes,
  type InventoryState,
  isPeakRoll,
  peakRollOf,
} from '../../../src/sim/items';
import { must } from '../sim/helpers';
import { confirm, gear, richBag } from './helpers';

function craft(bag: InventoryState, request: OutpostCraftRequest, seed = 1) {
  const state = createOutpostServicesState(seed, 5);
  for (const hub of Object.values(state.hubs)) hub.standingTier = 4;
  return executeOutpostRecipe(state, bag, OUTPOST_RECIPE_CATALOG[request.recipeId].hubId, request, 20);
}

describe('fixed and protected affixes', () => {
  // Scenario: Scrubbing a fixed affix
  test('the scrub refuses them and costs nothing', () => {
    const bag = richBag();
    const legendary = gear(bag, 'boots', 5);
    const fixed = legendary.affixes.findIndex((_, i) => !flexibleAffixes(legendary).includes(i));
    const free = must(flexibleAffixes(legendary)[0]);
    const scrub = (affixIndex: number) =>
      craft(bag, { recipeId: 'bleach_affix_scrub', itemId: legendary.id, affixIndex });
    const purse = { ...bag.currencies };
    expect(scrub(fixed).reason).toBe('affix_fixed');
    expect(bag.currencies).toEqual(purse);
    expect(scrub(free).ok).toBe(true);
    const rare = gear(bag, 'boots', 3, { seed: 2 });
    confirm(bag, { op: 'protect', itemId: rare.id, affix: 1 });
    expect(craft(bag, { recipeId: 'bleach_affix_scrub', itemId: rare.id, affixIndex: 1 }).reason).toBe(
      'affix_fixed',
    );
  });

  test('the furnace rolls the first affix that may change, and none when all are kept', () => {
    const bag = richBag();
    const rare = gear(bag, 'boots', 3);
    const ids = rare.affixes.map((a) => a.id);
    confirm(bag, { op: 'protect', itemId: rare.id, affix: 0 });
    expect(craft(bag, { recipeId: 'foundry_smelt_reforge', itemId: rare.id }).ok).toBe(true);
    expect(rare.affixes[0]?.id).toBe(ids[0]);
    expect(rare.affixes[1]?.id).not.toBe(ids[1]);
    rare.affixes = rare.affixes.slice(0, 1);
    rare.calibration = 20;
    expect(changeableAffixes(rare)).toEqual([]);
    const purse = { ...bag.currencies };
    expect(craft(bag, { recipeId: 'foundry_smelt_reforge', itemId: rare.id }).reason).toBe('no_alternative');
    expect(bag.currencies).toEqual(purse);
  });

  test('a scrubbed affix takes its reroll progress with it', () => {
    const bag = richBag();
    const rare = gear(bag, 'boots', 3);
    confirm(bag, { op: 'reroll', itemId: rare.id, affix: 0 });
    craft(bag, { recipeId: 'bleach_affix_scrub', itemId: rare.id, affixIndex: 0 });
    expect(rare.workshop).toEqual({ rolls: 1 });
  });
});

describe('a raised tier brings its role', () => {
  // Scenario: Raised to a higher tier
  test('some Commons raised to Uncommon get a peak roll, and an imprinted peak is kept', () => {
    let peaks = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const bag = richBag();
      bag.nextId = seed * 10;
      const item = gear(bag, 'boots', 1, { seed });
      craft(bag, { recipeId: 'foundry_smelt_reforge', itemId: item.id }, seed);
      expect(item.tier).toBe(2);
      if (peakRollOf(item)) peaks++;
    }
    expect(peaks).toBeGreaterThan(5);
    expect(peaks).toBeLessThan(40);
    const bag = richBag();
    const base = gear(bag, 'boots', 1);
    bag.workshop = { orders: 0, stored: { id: 'flat_armor', value: 9999, kind: 'boots', level: 12 } };
    confirm(bag, { op: 'imprint', itemId: base.id, affix: -1 });
    const peak = structuredClone(must(base.affixes[0]));
    craft(bag, { recipeId: 'foundry_smelt_reforge', itemId: base.id });
    expect(isPeakRoll(base, peak)).toBe(true);
    expect(base.affixes[0]).toEqual(peak);
  });

  test('a Rare raised to Legendary changes one of its skills, an Artifact has its drawback', () => {
    const bag = richBag();
    const item = gear(bag, 'weapon', 3);
    delete item.skillChange;
    craft(bag, { recipeId: 'bleach_frame_ascend', itemId: item.id });
    expect(item.tier).toBe(5);
    expect(item.grantedSkills).toContain(must(bag.items[0]?.skillChange).skill);
    craft(bag, { recipeId: 'collapse_paradox_imbue', itemId: item.id, friction: 90 });
    expect(item.tier).toBe(6);
    expect(drawbacksOf(item).length).toBeGreaterThan(0);
  });
});
