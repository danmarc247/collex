/**
 * View model of the character screen, derived from the HUD state and an optional previewed bag item.
 * Pure: the same state and item always give the same model.
 */

import type { Item, Stats } from '../../../sim/items';
import { DEFAULT_CHASSIS_PROFILE_ID } from '../../../sim/systems/chassisProfiles';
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
}

export function projectEquipment(eq: Equipped, info: CharacterInfo = DEFAULT_CHARACTER): LoadoutPreview {
  return previewLoadout(
    eq,
    info.level,
    info.chassisProfileId ?? DEFAULT_CHASSIS_PROFILE_ID,
    info.sovereignCatalysts,
  );
}

function build(
  eq: Equipped,
  info: CharacterInfo,
): { numbers: LoadoutPreview; stats: Stats; wf: Waterfall; radar: RadarValues } {
  const numbers = projectEquipment(eq, info);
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
  };
}

export function deriveModel(
  s: Pick<HudState, 'equipped' | 'character'>,
  previewItem: Item | null,
): CharacterModel {
  const info = s.character ?? DEFAULT_CHARACTER;
  const cur = build(s.equipped, info);
  const base = radarValues({}, 0, info.level, info.weaponClass, false);
  const wc = s.equipped.weapon?.weaponClass ?? info.weaponClass;
  const combo = WEAPONS[wc].mult.map((m) => cur.wf.expected * m);
  const baseModel: CharacterModel = {
    info,
    equipped: s.equipped,
    stats: cur.stats,
    numbers: cur.numbers,
    current: cur.wf,
    radar: { base, build: cur.radar, preview: null },
    preview: null,
    combo,
  };
  return previewItem ? withPreview(baseModel, previewItem) : baseModel;
}

/** Reuse the equipped build when the pointer moves between bag cells. */
export function withPreview(base: CharacterModel, item: Item): CharacterModel {
  const replacement = swapped(base.equipped, item);
  if (!replacement) return base;
  const p = build(replacement, base.info);
  return {
    ...base,
    radar: { ...base.radar, preview: p.radar },
    preview: {
      item,
      stats: p.stats,
      numbers: p.numbers,
      waterfall: p.wf,
      deltas: sheetDeltas(base.stats, p.stats),
    },
  };
}
