/** The numbers of a skill with the Tier 5 gear worn now (`item.skillChange`). */
import type { SkillId } from '../../core';
import { ITEM_SLOTS, type Item, type ItemSlot, SKILL_CHANGES } from '../../items';
import type { SkillChangeId } from '../../items/types';
import { inventory, type SimInternal } from '../internal';
import { SKILL_DEFS } from './definitions.data';
import type { SkillDef } from './types';

type Worn = Partial<Record<ItemSlot, Pick<Item, 'skillChange'> | null>>;

const changed = new Map<string, SkillDef>();

/** The change on this skill. Two items that change the same skill do not add up: the first slot counts. */
export function skillChangeOf(worn: Worn, id: SkillId): SkillChangeId | null {
  for (const slot of ITEM_SLOTS) {
    const own = worn[slot]?.skillChange;
    if (own?.skill === id) return own.change;
  }
  return null;
}

/** The definition of a skill with what the worn gear changes about it. */
export function skillWith(worn: Worn, id: SkillId): SkillDef {
  const def = SKILL_DEFS[id];
  const change = skillChangeOf(worn, id);
  if (!change) return def;
  const key = `${id}:${change}`;
  let out = changed.get(key);
  if (!out) {
    const by = SKILL_CHANGES[change];
    out = {
      ...def,
      cooldownSteps: Math.round(def.cooldownSteps * by.cooldown),
      energyCost: Math.round(def.energyCost * by.energy),
      damageMult: def.damageMult * by.damage,
    };
    changed.set(key, out);
  }
  return out;
}

export const skillNow = (sim: SimInternal, id: SkillId): SkillDef =>
  skillWith(inventory(sim.world).equipped, id);
