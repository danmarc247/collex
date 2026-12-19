import { linear } from '../curves';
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
import type { EffectId, InventoryState, Item, StatKey, Stats } from './types';
import { ITEM_SLOTS, STAT_KEYS } from './types';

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

/** Total stats of everything equipped: calibrated base stats, affixes and socketed gems. */
export function sheet(equipped: InventoryState['equipped']): Stats {
  const out: Stats = {};
  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    for (const [k, v] of Object.entries(calibratedStats(item)) as [StatKey, number][]) add(out, k, v);
    for (const af of item.affixes) add(out, af.stat, af.value);
    if (item.sockets) {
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
    if (item.sockets) {
      if (item.sockets.lens) push(item.sockets.lens.effects);
      if (item.sockets.cue) push(item.sockets.cue.effects);
    }
  }
  return out;
}

/** Scrip value of an item from its tier, level, affix count and calibration. The prop brick is worth 0. */
export function computeValue(item: Item): number {
  if (item.kind === 'prop') return 0;
  const base = TIER_VALUE[item.tier] * levelScale(item.level, VALUE_GROWTH);
  if (item.kind === 'lens' || item.kind === 'cue') return Math.max(1, Math.round(base * GEM_VALUE_FACTOR));
  const mult =
    linear(1, VALUE_PER_AFFIX, item.affixes.length) * linear(1, VALUE_PER_CALIBRATION, item.calibration);
  return Math.max(1, Math.round(base * mult));
}

export function recomputeValue(item: Item): void {
  item.value = computeValue(item);
}
