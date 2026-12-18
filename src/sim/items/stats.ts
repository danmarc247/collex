import { AFFIX_BY_ID } from './affixes';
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
  const m = 1 + CALIBRATION_BONUS * item.calibration;
  for (const k of STAT_KEYS) {
    const v = item.stats[k];
    if (v !== undefined) add(out, k, CALIBRATED_STATS.includes(k) ? v * m : v);
  }
  return out;
}

/** Conditional affixes the sim gates itself (the rifle stillness crit is gated in combat and stays in the sheet). */
export const GATED_AFFIX_IDS = [
  'crit_vs_staggered',
  'dmg_vs_elites',
  'armor_in_paint',
  'speed_after_dodge',
] as const;
export type GatedAffixId = (typeof GATED_AFFIX_IDS)[number];
export type ConditionalSheet = Record<GatedAffixId, number>;

const isGated = (id: string): boolean => (GATED_AFFIX_IDS as readonly string[]).includes(id);

export function emptyConditionalSheet(): ConditionalSheet {
  return { crit_vs_staggered: 0, dmg_vs_elites: 0, armor_in_paint: 0, speed_after_dodge: 0 };
}

/** Summed values of the gated conditional affixes of everything equipped. */
export function conditionalSheet(equipped: InventoryState['equipped']): ConditionalSheet {
  const out = emptyConditionalSheet();
  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    for (const af of item.affixes) if (isGated(af.id)) out[af.id as GatedAffixId] += af.value;
  }
  return out;
}

/**
 * Total stats of everything equipped: calibrated base stats, affixes and socketed gems.
 * With `{ conditional: false }` the gated conditional affixes are left out (the sim applies them per hit or per step).
 */
export function sheet(equipped: InventoryState['equipped'], opts?: { conditional?: boolean }): Stats {
  const withCond = opts?.conditional ?? true;
  const out: Stats = {};
  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    for (const [k, v] of Object.entries(calibratedStats(item)) as [StatKey, number][]) add(out, k, v);
    for (const af of item.affixes) {
      if (!withCond && AFFIX_BY_ID.get(af.id)?.group === 'conditional' && isGated(af.id)) continue;
      add(out, af.stat, af.value);
    }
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
  const mult = (1 + VALUE_PER_AFFIX * item.affixes.length) * (1 + VALUE_PER_CALIBRATION * item.calibration);
  return Math.max(1, Math.round(base * mult));
}

export function recomputeValue(item: Item): void {
  item.value = computeValue(item);
}
