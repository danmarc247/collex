/**
 * View model of the character screen, derived from the HUD state and an optional previewed bag item.
 * Pure: the same state and item always give the same model.
 */

import type { Item, Stats } from '../../../sim/items';
import { type LoadoutPreview, previewLoadout } from '../../../sim/systems/loadoutPreview';
import { WEAPONS } from '../../../sim/tuning';
import type { HudState } from '../state';
import {
  type CharacterInfo,
  DEFAULT_CHARACTER,
  type Equipped,
  type RadarValues,
  radarValues,
  type StatDelta,
  sheetDeltas,
  swapped,
  type Waterfall,
  waterfall,
  weaponBaseDamage,
} from './characterMath';

export interface CharacterModel {
  info: CharacterInfo;
  equipped: Equipped;
  stats: Stats;
  /** What this build does in combat, from the simulation's preview. */
  numbers: LoadoutPreview;
  current: Waterfall;
  radar: { base: RadarValues; build: RadarValues; preview: RadarValues | null };
  preview: {
    item: Item;
    stats: Stats;
    numbers: LoadoutPreview;
    waterfall: Waterfall;
    deltas: StatDelta[];
  } | null;
  /** Expected hit per step of the weapon's combo (WEAPONS mult). */
  combo: number[];
  /** What the next level adds (integrity, expected hit), or null at the cap. */
  next: { hp: number; hit: number } | null;
}

/** The profile a new unit starts with. */
export const DEFAULT_CHASSIS = 'vanguard_breacher';

function build(
  eq: Equipped,
  info: CharacterInfo,
): { numbers: LoadoutPreview; stats: Stats; wf: Waterfall; radar: RadarValues; next: LoadoutPreview } {
  const profile = info.chassisProfileId ?? DEFAULT_CHASSIS;
  const numbers = previewLoadout(eq, info.level, profile, info.sovereignCatalysts);
  const { stats } = numbers;
  const wc = eq.weapon?.weaponClass ?? info.weaponClass;
  const armed = !!eq.weapon;
  const wb = weaponBaseDamage(eq.weapon);
  const radar = radarValues(stats, wb, info.level, wc, armed);
  radar[0] = numbers.averageHit;
  return {
    numbers,
    stats,
    wf: waterfall(stats, wb, info.level, wc, armed),
    radar,
    next: previewLoadout(eq, info.level + 1, profile, info.sovereignCatalysts),
  };
}

export function deriveModel(
  s: Pick<HudState, 'equipped' | 'character'>,
  previewItem: Item | null,
): CharacterModel {
  const info = s.character ?? DEFAULT_CHARACTER;
  const cur = build(s.equipped, info);
  const base = radarValues({}, 0, info.level, info.weaponClass, false);
  let preview: CharacterModel['preview'] = null;
  const wc = s.equipped.weapon?.weaponClass ?? info.weaponClass;
  const combo = WEAPONS[wc].mult.map((m) => cur.wf.expected * m);
  const next =
    info.level >= 99
      ? null
      : { hp: cur.next.maxHp - cur.numbers.maxHp, hit: cur.next.averageHit - cur.numbers.averageHit };
  const swappedEq = previewItem ? swapped(s.equipped, previewItem) : null;
  if (previewItem && swappedEq) {
    const p = build(swappedEq, info);
    preview = {
      item: previewItem,
      stats: p.stats,
      numbers: p.numbers,
      waterfall: p.wf,
      deltas: sheetDeltas(cur.stats, p.stats),
    };
    return {
      info,
      equipped: s.equipped,
      stats: cur.stats,
      numbers: cur.numbers,
      current: cur.wf,
      radar: { base, build: cur.radar, preview: p.radar },
      preview,
      combo,
      next,
    };
  }
  return {
    info,
    equipped: s.equipped,
    stats: cur.stats,
    numbers: cur.numbers,
    current: cur.wf,
    radar: { base, build: cur.radar, preview: null },
    preview,
    combo,
    next,
  };
}
