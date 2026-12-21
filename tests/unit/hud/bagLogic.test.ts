import { describe, expect, test } from 'vitest';
import {
  BAG_FILTERS,
  BAG_SORTS,
  buildBagGridCells,
  cycleBagSort,
  filterBagItems,
  isSkillGrantingItem,
  sortBagItems,
} from '../../../src/game/hud/character/bagLogic';
import type { Item, Tier } from '../../../src/sim/items/types';

type SkillTestItem = Item & {
  locked?: boolean;
  grantedSkill?: { slot: 1 | 2 | 3 | 4; id: string; name: string; tag: string; summary: string } | null;
  grantedSkills?: string[];
};

function makeItem(id: number, over: Partial<SkillTestItem> = {}): SkillTestItem {
  return {
    id,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: `Item ${id}`,
    tier: 1 as Tier,
    level: 1,
    weaponClass: 'halberd',
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 10,
    ...over,
  };
}

describe('bagLogic constants and sort cycling', () => {
  test('exposes exact filter pills and sort modes in order', () => {
    expect(BAG_FILTERS).toEqual(['ALL', 'GEAR', 'AUGMENTATIONS', 'JUNK']);
    expect(BAG_SORTS).toEqual(['RARITY', 'POWER', 'SLOT']);
  });

  test('cycleBagSort cycles RARITY -> POWER -> SLOT -> RARITY and legacy TIER -> LEVEL -> VALUE -> TIER', () => {
    expect(cycleBagSort('RARITY')).toBe('POWER');
    expect(cycleBagSort('POWER')).toBe('SLOT');
    expect(cycleBagSort('SLOT')).toBe('RARITY');
    expect(cycleBagSort('TIER')).toBe('LEVEL');
    expect(cycleBagSort('LEVEL')).toBe('VALUE');
    expect(cycleBagSort('VALUE')).toBe('TIER');
  });
});

describe('filterBagItems', () => {
  const weapon = makeItem(1, { kind: 'weapon' });
  const head = makeItem(2, { kind: 'head', weaponClass: null });
  const chest = makeItem(3, { kind: 'chest', weaponClass: null });
  const gloves = makeItem(4, { kind: 'gloves', weaponClass: null });
  const boots = makeItem(5, { kind: 'boots', weaponClass: null });
  const lanyard = makeItem(6, { kind: 'lanyard', weaponClass: null });
  const lens = makeItem(7, {
    kind: 'lens',
    weaponClass: null,
    effects: ['sodium_overdrive'],
  });
  const cueWithSkill = makeItem(8, {
    kind: 'cue',
    weaponClass: null,
    effects: ['missed_mark'],
    grantedSkill: {
      slot: 2,
      id: 'phase_step',
      name: 'Phase Step',
      tag: 'MOBILITY',
      summary: 'Slip through enemy fire.',
    },
  });
  const brick = makeItem(9, { kind: 'prop', weaponClass: null, value: 0 });
  const relicPassiveOnly = makeItem(10, {
    kind: 'chest',
    weaponClass: null,
    tier: 4,
    effects: ['cardboard_decoy'],
    grantedSkill: null,
    grantedSkills: [],
  });
  const skillArrayWeapon = makeItem(11, {
    kind: 'weapon',
    grantedSkills: ['arc_discharge'],
  });
  const socketedSkillFrame = makeItem(12, {
    kind: 'chest',
    weaponClass: null,
    tier: 5,
    sockets: {
      lens: makeItem(90, {
        kind: 'lens',
        weaponClass: null,
        grantedSkill: {
          slot: 1,
          id: 'prism_flare',
          name: 'Prism Flare',
          tag: 'THERMAL',
          summary: 'Ignite nearby targets.',
        },
      }),
      cue: null,
    },
  });

  const bag = [
    weapon,
    head,
    chest,
    gloves,
    boots,
    lanyard,
    lens,
    cueWithSkill,
    brick,
    relicPassiveOnly,
    skillArrayWeapon,
    socketedSkillFrame,
  ];

  test('ALL returns shallow copy preserving original order', () => {
    const out = filterBagItems(bag, 'ALL');
    expect(out.map((i) => i.id)).toEqual(bag.map((i) => i.id));
    expect(out).not.toBe(bag);
  });

  test('GEAR matches weapon and all five armor slots, AUGMENTATIONS matches lens/cue, and JUNK matches unlocked junk only', () => {
    const unlockedJunk = makeItem(13, { kind: 'boots', weaponClass: null, junk: true });
    const lockedJunk = makeItem(14, { kind: 'gloves', weaponClass: null, junk: true, locked: true });
    const withJunk = [...bag, unlockedJunk, lockedJunk];
    expect(filterBagItems(withJunk, 'GEAR').map((i) => i.id)).toEqual([1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 14]);
    expect(filterBagItems(withJunk, 'AUGMENTATIONS').map((i) => i.id)).toEqual([7, 8]);
    expect(filterBagItems(withJunk, 'JUNK').map((i) => i.id)).toEqual([13]);
  });

  test('WEAPONS matches only weapon items', () => {
    expect(filterBagItems(bag, 'WEAPONS').map((i) => i.id)).toEqual([1, 11]);
  });

  test('ARMOR matches all five non-weapon equipment slots and excludes prop/modules/weapons', () => {
    expect(filterBagItems(bag, 'ARMOR').map((i) => i.id)).toEqual([2, 3, 4, 5, 6, 10, 12]);
  });

  test('MODULES matches lens and cue items only', () => {
    expect(filterBagItems(bag, 'MODULES').map((i) => i.id)).toEqual([7, 8]);
  });

  test('SKILL-GRANTING matches items with grantedSkill, grantedSkills, or skill-granting sockets only', () => {
    expect(filterBagItems(bag, 'SKILL-GRANTING').map((i) => i.id)).toEqual([8, 11, 12]);
    expect(isSkillGrantingItem(lens)).toBe(false);
    expect(isSkillGrantingItem(relicPassiveOnly)).toBe(false);
    expect(
      isSkillGrantingItem(
        makeItem(99, { grantedSkill: { slot: 1, id: '', name: '', tag: '', summary: '' } }),
      ),
    ).toBe(false);
  });

  test('never mutates input array across filter switches', () => {
    const snapshotIds = bag.map((i) => i.id);
    for (const f of BAG_FILTERS) {
      filterBagItems(bag, f);
    }
    expect(bag.map((i) => i.id)).toEqual(snapshotIds);
  });
});

describe('sortBagItems', () => {
  const items = [
    makeItem(30, { tier: 2, level: 8, value: 120 }),
    makeItem(10, { tier: 5, level: 4, value: 300 }),
    makeItem(20, { tier: 5, level: 12, value: 300 }),
    makeItem(5, { tier: 3, level: 12, value: 90 }),
    makeItem(15, { tier: 2, level: 4, value: 450 }),
  ];

  test('TIER sorts descending by tier with ascending item.id tie-break', () => {
    expect(sortBagItems(items, 'TIER').map((i) => i.id)).toEqual([10, 20, 5, 15, 30]);
  });

  test('LEVEL sorts descending by level with ascending item.id tie-break', () => {
    expect(sortBagItems(items, 'LEVEL').map((i) => i.id)).toEqual([5, 20, 30, 10, 15]);
  });

  test('VALUE sorts descending by value with ascending item.id tie-break', () => {
    expect(sortBagItems(items, 'VALUE').map((i) => i.id)).toEqual([15, 10, 20, 30, 5]);
  });

  test('is permutation-invariant and does not mutate input array', () => {
    const originalOrder = items.map((i) => i.id);
    const reversed = [...items].reverse();
    for (const sort of BAG_SORTS) {
      expect(sortBagItems(items, sort).map((i) => i.id)).toEqual(
        sortBagItems(reversed, sort).map((i) => i.id),
      );
    }
    expect(items.map((i) => i.id)).toEqual(originalOrder);
  });
});

describe('buildBagGridCells', () => {
  const items = [
    makeItem(4, { kind: 'weapon', tier: 2, level: 3, value: 40 }),
    makeItem(2, { kind: 'lens', weaponClass: null, tier: 4, level: 7, value: 180 }),
    makeItem(1, { kind: 'weapon', tier: 4, level: 5, value: 220 }),
    makeItem(3, { kind: 'chest', weaponClass: null, tier: 1, level: 1, value: 15 }),
  ];

  test('defaults to 40 cells, filters, sorts, and pads trailing slots with null', () => {
    const cells = buildBagGridCells(items, 'WEAPONS', 'TIER');
    expect(cells).toHaveLength(40);
    expect(cells[0]).toEqual({ index: 0, item: items[2] });
    expect(cells[1]).toEqual({ index: 1, item: items[0] });
    expect(cells[2]).toEqual({ index: 2, item: null });
    expect(cells[39]).toEqual({ index: 39, item: null });
  });

  test('truncates cleanly when matching items exceed capacity and handles empty/zero capacity', () => {
    const capped = buildBagGridCells(items, 'ALL', 'VALUE', 2);
    expect(capped.map((c) => c.item?.id)).toEqual([1, 2]);
    expect(buildBagGridCells(items, 'ALL', 'TIER', 0)).toEqual([]);
    expect(buildBagGridCells(items, 'ALL', 'TIER', -5)).toEqual([]);
    const empty = buildBagGridCells([], 'ALL', 'TIER');
    expect(empty).toHaveLength(40);
    expect(empty.every((c, idx) => c.index === idx && c.item === null)).toBe(true);
  });
});
