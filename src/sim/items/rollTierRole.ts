/** Gives a new drop what its tier is for. Runs last and draws from the item's own stream (see resistRoll.ts). */
import { createRng, deriveSeed, type Rng } from '../core';
import { AFFIX_BY_ID, affixCap } from './affixes';
import type { AffixDef } from './affixTypes';
import { affixPair, drawbacksOf, isLegalAffix } from './rarityRoles';
import { AFFIX_PAIRS, DRAWBACKS, SKILL_CHANGES, UTILITY_SKILLS } from './tierRoles.data';
import type { Affix, DrawbackId, Item, SkillChangeId } from './types';

/** Share of Tier 2 drops with a peak roll. */
export const PEAK_CHANCE = 0.3;
/** A peak roll is at most this much above the best ordinary value. */
const PEAK_FACTOR = 1.25;

/** The best value a peak roll of this affix can have at this level. */
export function peakCap(def: AffixDef, level: number): number {
  const cap = affixCap(def, level);
  return Math.max(cap + 1, Math.round(cap * PEAK_FACTOR));
}

type MakeAffix = (rng: Rng, def: AffixDef, level: number) => Affix;

function rollPeak(rng: Rng, item: Item): void {
  if (item.affixes.length === 0 || !rng.chance(PEAK_CHANCE)) return;
  const affix = rng.pick(item.affixes);
  const def = AFFIX_BY_ID.get(affix.id);
  if (def) affix.value = rng.int(affixCap(def, item.level) + 1, peakCap(def, item.level));
}

/** Completes a pair in place of affixes that belong to none. Affixes it already has are kept. */
function rollPair(rng: Rng, item: Item, makeAffix: MakeAffix): void {
  if (affixPair(item)) return;
  const has = (id: string) => item.affixes.some((a) => a.id === id);
  const legal = AFFIX_PAIRS.filter(({ affixes }) => affixes.every((id) => isLegalAffix(item, id)));
  const begun = legal.filter(({ affixes }) => affixes.some(has));
  if (legal.length === 0) return;
  const { affixes: pair } = rng.pick(begun.length > 0 ? begun : legal);
  for (const id of pair) {
    const def = AFFIX_BY_ID.get(id);
    const at = item.affixes.findIndex((a) => !pair.includes(a.id));
    if (!has(id) && def && at >= 0) item.affixes[at] = makeAffix(rng, def, item.level);
  }
}

function rollSkillChange(rng: Rng, item: Item): void {
  if (!item.grantedSkills?.length) return;
  const skill = rng.pick(item.grantedSkills);
  const quiet = UTILITY_SKILLS.has(skill);
  const fitting = (Object.keys(SKILL_CHANGES) as SkillChangeId[]).filter(
    (id) => quiet === (SKILL_CHANGES[id].damage === 1),
  );
  item.skillChange = { skill, change: rng.pick(fitting) };
}

/** Changes `item` in place. The loot stream is not touched, so no other drop moves. */
export function rollTierRole(item: Item, makeAffix: MakeAffix): void {
  const facts = item.affixes.map((a) => `${a.id}=${a.value}`).join(',');
  const rng = createRng(deriveSeed(item.id, `tier_role:${item.base}:${item.tier}:${item.level}:${facts}`));
  if (item.tier === 2) rollPeak(rng, item);
  else if (item.tier === 4) rollPair(rng, item, makeAffix);
  else if (item.tier === 5) rollSkillChange(rng, item);
  else if (item.tier === 6 && drawbacksOf(item).length === 0)
    item.drawback = rng.pick(Object.keys(DRAWBACKS) as DrawbackId[]);
}
