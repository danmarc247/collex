/** Where an affix roll sits between its lowest and highest value. */

import { AFFIXES, type Affix, affixCap, levelScale, PARADOX_FACTOR } from '../../../../sim/items';

export interface AffixRange {
  min: number;
  max: number;
  /** Where the roll sits, 0..1 (clamped). */
  t: number;
  paradox: boolean;
  /** False for affix ids missing from the table (old saves): no bar is drawn. */
  known: boolean;
}

/** Lowest and highest roll of an affix at an item level, from the affix table and the sim's scaling. */
export function affixRange(affix: Affix, level: number): AffixRange {
  const def = AFFIXES.find((d) => d.id === affix.id);
  if (!def) return { min: affix.value, max: affix.value, t: 1, paradox: affix.paradox, known: false };
  const scale = levelScale(level, def.perLevel);
  let min: number;
  let max: number;
  if (affix.paradox) {
    min = Math.max(1, Math.round(def.max * scale * PARADOX_FACTOR[0]));
    max = Math.max(1, Math.round(def.max * scale * PARADOX_FACTOR[1]));
  } else {
    min = Math.max(1, Math.round(def.min * scale));
    max = Math.max(min, affixCap(def, level));
  }
  const t = max > min ? Math.max(0, Math.min(1, (affix.value - min) / (max - min))) : 1;
  return { min, max, t, paradox: affix.paradox, known: true };
}
