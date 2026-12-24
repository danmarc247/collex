/** Edits of the loot filter's rule list and its match counts. Pure: each edit returns a new list. */

import { createRng } from '../sim/core';
import { generateItem, type Item, type Tier } from '../sim/items';
import {
  type LootConditions,
  type LootFilter,
  type LootRule,
  matchesPreset,
  ruleMatches,
} from './lootFilter';

export const SAMPLE_COUNT = 100;
const SAMPLE_SEED = 7;

/** The drops the editor counts with: the same hundred for the same character level. */
export function sampleDrops(level: number): readonly Item[] {
  const rng = createRng(SAMPLE_SEED);
  const ids = { nextId: 1 };
  return Array.from({ length: SAMPLE_COUNT }, () => generateItem(rng, ids, { level }));
}

export function countMatches(rule: LootRule, items: readonly Item[]): number {
  let count = 0;
  for (const item of items) if (ruleMatches(rule.conditions, item)) count++;
  return count;
}

/** The rules as a saveable filter, named after the preset they equal. */
export function filterOf(rules: readonly LootRule[]): LootFilter {
  return { v: 1, preset: matchesPreset(rules), rules: [...rules] };
}

export function newRule(): LootRule {
  return {
    name: 'Own rule',
    enabled: true,
    conditions: { tierMax: 1 },
    action: { label: 'hidden', beam: false, sound: 'none' },
  };
}

export function moveRule(rules: readonly LootRule[], from: number, to: number): readonly LootRule[] {
  const rule = rules[from];
  if (!rule || to < 0 || to >= rules.length || to === from) return rules;
  const next = rules.filter((_, i) => i !== from);
  next.splice(to, 0, rule);
  return next;
}

/** Sets one end of the tier range; the other end follows when the range would be empty. */
export function withTier(
  conditions: LootConditions,
  end: 'tierMin' | 'tierMax',
  tier: Tier | undefined,
): LootConditions {
  const next = { ...conditions, [end]: tier };
  if (next.tierMin !== undefined && next.tierMax !== undefined && next.tierMin > next.tierMax)
    next[end === 'tierMin' ? 'tierMax' : 'tierMin'] = tier;
  if (next.tierMin === undefined) delete next.tierMin;
  if (next.tierMax === undefined) delete next.tierMax;
  return next;
}

export type ListCondition = 'kinds' | 'weaponClasses' | 'bases' | 'affixGroups' | 'affixIds';

/** Adds or removes one value; an empty list is dropped, because it asks for nothing. */
export function withValue(conditions: LootConditions, field: ListCondition, value: string): LootConditions {
  const chosen: readonly string[] = conditions[field] ?? [];
  const list = chosen.includes(value) ? chosen.filter((v) => v !== value) : [...chosen, value];
  const { [field]: _, ...rest } = conditions;
  return (list.length ? { ...rest, [field]: list } : rest) as LootConditions;
}

/** The value after `current` in a fixed list, back to the start at the end. */
export function following<T>(values: readonly T[], current: T): T {
  return values[(values.indexOf(current) + 1) % values.length] as T;
}
