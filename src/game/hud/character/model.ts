/**
 * View model of the character screen, derived from the HUD state and an optional previewed bag item.
 * Pure: the same state and item always give the same model.
 */

import type { Item, Stats } from '../../../sim/items';
import { buildSheet } from '../../../sim/systems/buildSheet';
import { maxHpFor } from '../../../sim/systems/rating';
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
  current: Waterfall;
  radar: { base: RadarValues; build: RadarValues; preview: RadarValues | null };
  preview: { item: Item; stats: Stats; waterfall: Waterfall; deltas: StatDelta[] } | null;
  /** Expected hit per step of the weapon's combo (WEAPONS mult). */
  combo: number[];
  /** What the next level adds (integrity, expected hit), or null at the cap. */
  next: { hp: number; hit: number } | null;
}

/** The profile a new unit starts with. */
const DEFAULT_CHASSIS = 'vanguard_breacher';

function build(
  eq: Equipped,
  info: CharacterInfo,
): { stats: Stats; wf: Waterfall; radar: RadarValues; next: number } {
  const profile = info.chassisProfileId ?? DEFAULT_CHASSIS;
  const stats = buildSheet(eq, info.level, profile, info.sovereignCatalysts);
  const wc = eq.weapon?.weaponClass ?? info.weaponClass;
  const armed = !!eq.weapon;
  const wb = weaponBaseDamage(eq.weapon);
  return {
    stats,
    wf: waterfall(stats, wb, info.level, wc, armed),
    radar: radarValues(stats, wb, info.level, wc, armed),
    next: waterfall(
      buildSheet(eq, info.level + 1, profile, info.sovereignCatalysts),
      wb,
      info.level + 1,
      wc,
      armed,
    ).expected,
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
  const r = cur.stats.retention ?? 0;
  const next =
    info.level >= 99
      ? null
      : { hp: maxHpFor(info.level + 1, r) - maxHpFor(info.level, r), hit: cur.next - cur.wf.expected };
  const swappedEq = previewItem ? swapped(s.equipped, previewItem) : null;
  if (previewItem && swappedEq) {
    const p = build(swappedEq, info);
    preview = { item: previewItem, stats: p.stats, waterfall: p.wf, deltas: sheetDeltas(cur.stats, p.stats) };
    return {
      info,
      equipped: s.equipped,
      stats: cur.stats,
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
    current: cur.wf,
    radar: { base, build: cur.radar, preview: null },
    preview,
    combo,
    next,
  };
}
