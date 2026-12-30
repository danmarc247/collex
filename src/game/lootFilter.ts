/**
 * Loot filter: ordered player rules that decide how a drop is announced (label, beam, sound).
 * View-only. It never changes a drop, so `src/sim` must not import it.
 */
import { z } from 'zod';
import { AFFIX_BY_ID, type Item } from '../sim/items';
import { ITEM_SLOTS, WEAPON_CLASSES } from '../sim/items/types';
import {
  DEFAULT_LOOT_FILTER,
  type LootAction,
  type LootConditions,
  type LootFilter,
  type LootPreset,
  type LootRule,
} from './contracts/lootFilter';

export {
  DEFAULT_LOOT_FILTER,
  type LootAction,
  type LootConditions,
  type LootFilter,
  type LootPreset,
  type LootRule,
};

export const MAX_RULES = 32;
export const MAX_RULE_NAME = 24;
export const COMPACT_LABEL_LENGTH = 16;

/** Safety rules no filter can override. The owner may switch them off here. */
export const NEVER_HIDE = { artifacts: true, paradox: true, firstOfBase: true } as const;

const LABELS = ['full', 'compact', 'hidden'] as const;
const SOUNDS = ['default', 'none', 'alert'] as const;
const TierSchema = z.literal([1, 2, 3, 4, 5, 6]);

const ConditionsSchema = z.object({
  tierMin: TierSchema.optional(),
  tierMax: TierSchema.optional(),
  kinds: z.array(z.enum([...ITEM_SLOTS, 'lens', 'cue', 'prop'])).optional(),
  weaponClasses: z.array(z.enum(WEAPON_CLASSES)).optional(),
  bases: z.array(z.string()).optional(),
  affixGroups: z.array(z.enum(['flat', 'plain', 'conditional', 'refund', 'paradox'])).optional(),
  affixIds: z.array(z.string()).optional(),
});
const ActionSchema = z.object({ label: z.enum(LABELS), beam: z.boolean(), sound: z.enum(SOUNDS) });
const RuleSchema = z.object({
  name: z.string().max(MAX_RULE_NAME),
  enabled: z.boolean(),
  conditions: ConditionsSchema,
  action: ActionSchema,
});

export const LootFilterSchema = z.object({
  v: z.literal(1),
  preset: z.enum(['all', 'tier2', 'tier3', 'strict', 'custom']),
  rules: z.array(RuleSchema).max(MAX_RULES),
});

/** A missing or malformed filter becomes the default; the caller's other settings are untouched. */
export function parseLootFilter(raw: unknown): LootFilter {
  const r = LootFilterSchema.safeParse(raw);
  return r.success ? r.data : { ...DEFAULT_LOOT_FILTER, rules: [] };
}

const HIDE: LootAction = { label: 'hidden', beam: false, sound: 'none' };
const hideUpTo = (tierMax: 1 | 2 | 3): LootRule => ({
  name: tierMax === 1 ? 'Hide tier 1' : `Hide tiers 1 to ${tierMax}`,
  enabled: true,
  conditions: { tierMax },
  action: HIDE,
});
const PRESETS: Record<LootPreset, readonly LootRule[]> = {
  all: [],
  tier2: [hideUpTo(1)],
  tier3: [hideUpTo(2)],
  strict: [
    hideUpTo(3),
    {
      name: 'Compact tier 4',
      enabled: true,
      conditions: { tierMin: 4, tierMax: 4 },
      action: { label: 'compact', beam: true, sound: 'none' },
    },
    {
      name: 'Alert on tier 5',
      enabled: true,
      conditions: { tierMin: 5, tierMax: 5 },
      action: { label: 'full', beam: true, sound: 'alert' },
    },
  ],
};
export const LOOT_PRESETS = Object.keys(PRESETS) as LootPreset[];

/** The preset as an editable copy. */
export function presetFilter(preset: LootPreset): LootFilter {
  return { v: 1, preset, rules: structuredClone(PRESETS[preset]) as LootRule[] };
}

/** Which preset the rules still equal; 'custom' after any edit. */
export function matchesPreset(rules: readonly LootRule[]): LootPreset | 'custom' {
  const canonical = (r: readonly LootRule[]) => JSON.stringify(z.array(RuleSchema).parse(r));
  const own = canonical(rules);
  return LOOT_PRESETS.find((p) => canonical(PRESETS[p]) === own) ?? 'custom';
}

/** Appends a rule, or returns the same list when it is full. */
export function addRule(rules: readonly LootRule[], rule: LootRule): readonly LootRule[] {
  return rules.length >= MAX_RULES ? rules : [...rules, rule];
}

/** The end of a name says what the thing is, so words go from the front until it fits. */
export function compactLabel(name: string): string {
  const words = name.split(' ');
  while (words.length > 1 && words.join(' ').length > COMPACT_LABEL_LENGTH) words.shift();
  return words.join(' ');
}

const anyOf = <T>(list: readonly T[] | undefined, value: T | null): boolean =>
  !list?.length || (value !== null && list.includes(value));

export function ruleMatches(c: LootConditions, item: Item): boolean {
  if (c.tierMin !== undefined && item.tier < c.tierMin) return false;
  if (c.tierMax !== undefined && item.tier > c.tierMax) return false;
  if (!anyOf(c.kinds, item.kind) || !anyOf(c.weaponClasses, item.weaponClass)) return false;
  if (!anyOf(c.bases, item.base)) return false;
  if (c.affixIds?.length) {
    let hit = false;
    for (const a of item.affixes) if (c.affixIds.includes(a.id)) hit = true;
    if (!hit) return false;
  }
  if (c.affixGroups?.length) {
    let hit = false;
    for (const a of item.affixes) {
      const group = a.paradox ? 'paradox' : AFFIX_BY_ID.get(a.id)?.group;
      if (group && c.affixGroups.includes(group)) hit = true;
    }
    if (!hit) return false;
  }
  return true;
}

const SHOW: Readonly<LootAction> = Object.freeze({ label: 'full', beam: true, sound: 'default' });
/** Shared results for protected items, one per sound, so evaluation allocates nothing. */
const PROTECTED: Record<LootAction['sound'], Readonly<LootAction>> = {
  default: SHOW,
  none: Object.freeze({ label: 'full', beam: true, sound: 'none' }),
  alert: Object.freeze({ label: 'full', beam: true, sound: 'alert' }),
};

function isProtected(item: Item, firstOfBase: boolean): boolean {
  if (NEVER_HIDE.artifacts && item.tier === 6) return true;
  if (NEVER_HIDE.firstOfBase && firstOfBase) return true;
  if (NEVER_HIDE.paradox) for (const a of item.affixes) if (a.paradox) return true;
  return false;
}

function decide(item: Item, rules: readonly LootRule[], firstOfBase: boolean): Readonly<LootAction> {
  let action = SHOW;
  for (const r of rules) {
    if (r.enabled && ruleMatches(r.conditions, item)) {
      action = r.action;
      break;
    }
  }
  return isProtected(item, firstOfBase) ? PROTECTED[action.sound] : action;
}

/** The first enabled matching rule's action, after the safety rules. Do not mutate the result. */
export function evaluate(
  item: Item,
  rules: readonly LootRule[],
  seenBases: ReadonlySet<string>,
): Readonly<LootAction> {
  return decide(item, rules, !seenBases.has(item.base));
}

export interface LootFilterCache {
  readonly evaluations: number;
  get(dropId: number, item: Item): Readonly<LootAction>;
  setRules(rules: readonly LootRule[]): void;
  /** Forget a drop that left the world. */
  release(dropId: number): void;
}

/**
 * Evaluates each drop once, and again only after `setRules`. The first drop of a base marks the base
 * as seen but stays protected itself, also when the rules change while it lies there.
 */
export function createLootFilterCache(
  initial: readonly LootRule[],
  owned: ReadonlySet<string>,
): LootFilterCache {
  const seen = new Set(owned);
  const entries = new Map<number, { version: number; first: boolean; action: Readonly<LootAction> }>();
  let rules = initial;
  let version = 0;
  let evaluations = 0;
  return {
    get evaluations() {
      return evaluations;
    },
    get(dropId, item) {
      const known = entries.get(dropId);
      if (known?.version === version) return known.action;
      const first = known?.first ?? !seen.has(item.base);
      seen.add(item.base);
      evaluations++;
      const action = decide(item, rules, first);
      entries.set(dropId, { version, first, action });
      return action;
    },
    setRules(next) {
      rules = next;
      version++;
    },
    release(dropId) {
      entries.delete(dropId);
    },
  };
}
