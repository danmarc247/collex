import { linear } from '../core';
import { RIFLE_STILL } from '../tuning';
import { AFFIX_BY_ID, isConditional } from './affixes';
import type { AffixCondition } from './affixTypes';
import { overclockOf } from './overclocks.data';
import { itemSheetDownside, overclockSheetDownside, sheetDownside } from './paradoxDownsides';
import {
  CALIBRATED_STATS,
  CALIBRATION_BONUS,
  GEM_VALUE_FACTOR,
  levelScale,
  TIER_VALUE,
  VALUE_GROWTH,
  VALUE_PER_AFFIX,
  VALUE_PER_CALIBRATION,
} from './tuning';
import type { EffectId, InventoryState, Item, StatKey, Stats, WeaponClass } from './types';
import { ITEM_SLOTS, STAT_KEYS } from './types';

/** Number of steps after a dodge starts during which post-dodge conditional affixes stay active (2 s at 60 Hz). */
export const DODGE_BUFF_STEPS = 120;

/** Metres of pickup reach per point of `detection` (UI Clarity). */
export const DETECTION_METRES = 0.1;

/** Runtime state used to evaluate conditional affixes on equipped items. */
export interface StatConditions {
  /** True when the target of the current hit is in the staggered state. */
  targetStaggered?: boolean;
  /** True when the target of the current hit is an elite. */
  targetElite?: boolean;
  /** Equipped weapon class; defaults to `equipped.weapon?.weaponClass ?? null` in `sheet` / `conditionalStats`. */
  weaponClass?: WeaponClass | null;
  /** Steps the player has stood completely still. */
  stillSteps?: number;
  /** True when the player is standing on a painted floor cell. */
  inPaint?: boolean;
  /** Steps elapsed since the last dodge started (active for `0..DODGE_BUFF_STEPS`). */
  stepsSinceDodge?: number;
}

function isConditionMet(condition: AffixCondition, conditions?: StatConditions): boolean {
  if (!conditions) return false;
  switch (condition) {
    case 'targetStaggered':
      return conditions.targetStaggered === true;
    case 'targetElite':
      return conditions.targetElite === true;
    case 'rifleStill':
      return conditions.weaponClass === 'rifle' && (conditions.stillSteps ?? 0) >= RIFLE_STILL.fullSteps;
    case 'inPaint':
      return conditions.inPaint === true;
    case 'afterDodge':
      return (
        conditions.stepsSinceDodge !== undefined &&
        conditions.stepsSinceDodge >= 0 &&
        conditions.stepsSinceDodge <= DODGE_BUFF_STEPS
      );
  }
}

/** Whether an affix contributes under the given runtime conditions. Unconditional affixes are always active. */
export function isAffixActive(affixId: string, conditions?: StatConditions): boolean {
  const def = AFFIX_BY_ID.get(affixId);
  if (def?.group !== 'conditional') return true;
  if (!def.condition) return false;
  return isConditionMet(def.condition, conditions);
}

function resolveConditions(
  equipped: InventoryState['equipped'],
  conditions?: StatConditions,
): StatConditions | undefined {
  if (!conditions) return undefined;
  return conditions.weaponClass !== undefined
    ? conditions
    : { ...conditions, weaponClass: equipped.weapon?.weaponClass ?? null };
}

function add(out: Stats, key: StatKey, v: number): void {
  out[key] = (out[key] ?? 0) + v;
}

/** Base stats of one item with calibration applied. */
export function calibratedStats(item: Item): Stats {
  const out: Stats = {};
  const m = linear(1, CALIBRATION_BONUS, item.calibration);
  for (const k of STAT_KEYS) {
    const v = item.stats[k];
    if (v !== undefined) add(out, k, CALIBRATED_STATS.includes(k) ? v * m : v);
  }
  return out;
}

/**
 * Total stats of everything equipped: calibrated base stats, active affixes with their price, and gems.
 * Conditional affixes are excluded unless `conditions` is provided and their condition holds.
 */
export function sheet(equipped: InventoryState['equipped'], conditions?: StatConditions): Stats {
  const out: Stats = {};
  const resolved = resolveConditions(equipped, conditions);
  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    for (const [k, v] of Object.entries(calibratedStats(item)) as [StatKey, number][]) add(out, k, v);
    for (const af of item.affixes) {
      if (isAffixActive(af.id, resolved)) add(out, af.stat, af.value);
      const down = sheetDownside(af.id);
      if (down) add(out, down.stat, down.value);
    }
    const own = itemSheetDownside(item);
    if (own) add(out, own.stat, own.value);
    const forced = overclockOf(item);
    if (forced) add(out, forced.stat, forced.value);
    const price = overclockSheetDownside(item);
    if (price) add(out, price.stat, price.value);
    if (item.tier !== 6 && item.sockets) {
      for (const gem of [item.sockets.lens, item.sockets.cue]) {
        if (!gem) continue;
        for (const k of STAT_KEYS) {
          const v = gem.stats[k];
          if (v !== undefined) add(out, k, v);
        }
      }
    }
  }
  return out;
}

/** Stats contributed solely by conditional affixes whose conditions hold. */
export function conditionalStats(equipped: InventoryState['equipped'], conditions: StatConditions): Stats {
  const out: Stats = {};
  const resolved = resolveConditions(equipped, conditions);
  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    for (const af of item.affixes) {
      if (isConditional(af.id) && isAffixActive(af.id, resolved)) add(out, af.stat, af.value);
    }
  }
  return out;
}

/** Effects of equipped items and their socketed gems, without duplicates, in slot order. */
export function itemEffects(equipped: InventoryState['equipped']): EffectId[] {
  const out: EffectId[] = [];
  const push = (list: readonly EffectId[]) => {
    for (const e of list) if (!out.includes(e)) out.push(e);
  };
  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    push(item.effects);
    if (item.tier !== 6 && item.sockets) {
      if (item.sockets.lens) push(item.sockets.lens.effects);
      if (item.sockets.cue) push(item.sockets.cue.effects);
    }
  }
  return out;
}

/** Scrip value of an item from its tier, level, affix count and calibration. The prop brick is worth 0. */
export function computeValue(item: Item): number {
  return Math.min(item.resale?.scrip ?? Infinity, marketValue(item));
}
function marketValue(item: Item) {
  if (item.kind === 'prop') return 0;
  const base = TIER_VALUE[item.tier] * levelScale(item.level, VALUE_GROWTH);
  if (item.kind === 'lens' || item.kind === 'cue') return Math.max(1, Math.round(base * GEM_VALUE_FACTOR));
  const mult =
    linear(1, VALUE_PER_AFFIX, item.affixes.length + Number(!!item.overclock)) *
    linear(1, VALUE_PER_CALIBRATION, item.calibration);
  return Math.max(1, Math.round(base * mult));
}

export function recomputeValue(item: Item): void {
  item.value = computeValue(item);
}
