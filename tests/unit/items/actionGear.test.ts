import { expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { rebuildGearStatsForTier } from '../../../src/sim/economy/outpostServices/crafting/kit';
import { BASE_BY_ID, generateItem, ITEM_SLOTS, itemEffects } from '../../../src/sim/items';
import { ACTION_GEAR } from '../../../src/sim/items/actionGear';
import { ItemSchema } from '../../../src/sim/items/itemSchema';
import {
  assignSkill,
  createSkillLoadout,
  findGrantedSkillSource,
  SKILL_DEFS,
  syncGrantedSkills,
} from '../../../src/sim/systems/skills';

test('every equipment slot grants a playable action from Rare up', () => {
  const rng = createRng(87),
    inv = { nextId: 1 };
  for (const tier of [3, 4, 5, 6] as const)
    for (const kind of ITEM_SLOTS)
      for (let i = 0; i < 60; i++) {
        const item = generateItem(rng, inv, { tier, kind, level: 25 });
        expect(item.grantedSkills?.length).toBeGreaterThan(0);
        for (const id of item.grantedSkills ?? []) expect(Object.hasOwn(SKILL_DEFS, id)).toBe(true);
      }
});
test('fifteen distinct gear designs survive saves, bind on equip and release on unequip', () => {
  expect(new Set(ACTION_GEAR.map((d) => d.name)).size).toBe(15);
  for (const d of ACTION_GEAR) {
    const kind = BASE_BY_ID.get(d.base)?.kind;
    if (!kind) throw Error(d.base);
    const rng = createRng(88);
    const generated = Array.from({ length: 32 }, () =>
      generateItem(rng, { nextId: 1 }, { tier: d.tier, kind, base: d.base, level: 25 }),
    ).find((it) => it.name === d.name);
    const item = ItemSchema.parse(generated);
    const loadout = createSkillLoadout();
    const equipped = {
      weapon: null,
      head: null,
      chest: null,
      gloves: null,
      boots: null,
      lanyard: null,
      [kind]: item,
    };
    syncGrantedSkills(loadout, equipped);
    if (item.reserveAction) {
      expect(loadout.slots[0].skillId).toBeNull();
      const source = findGrantedSkillSource(equipped, d.action);
      if (!source) throw Error(d.name);
      expect(assignSkill(loadout, 0, d.action, source)).toBe(true);
      syncGrantedSkills(loadout, equipped);
    }
    expect(loadout.slots[0]).toMatchObject({ skillId: d.action, sourceItemId: item.id });
    if (d.effect) expect(itemEffects(equipped)).toContain(d.effect);
    syncGrantedSkills(loadout, {});
    expect(loadout.slots[0].skillId).toBeNull();
  }
});

test('reforging into Rare adds a missing action and later upgrades keep it', () => {
  const item = generateItem(createRng(7), { nextId: 1 }, { tier: 2, kind: 'boots', level: 7 });
  item.tier = 3;
  rebuildGearStatsForTier(item, 3);
  expect(item.grantedSkills).toEqual(['hydraulic_surge']);
  item.grantedSkills = ['void_shutter'];
  item.tier = 5;
  rebuildGearStatsForTier(item, 5);
  expect(item.grantedSkills).toEqual(['void_shutter']);
});
