/** Damage per hit, split into the segments of the waterfall chart. */

import { type Item, type Stats, sheet, type WeaponClass } from '../../../../sim/items';
import { sheetCritChance, sheetCritMult, sheetWeaponDamage } from '../../../../sim/sheetNumbers';

/** Damage per hit of a sheet: the simulation's own `sheetWeaponDamage`, nothing repeated here. */
export const simWeaponDamage = sheetWeaponDamage;

/** Crit chance (0..1, capped) and multiplier of a sheet, from the simulation's `sheetNumbers`. */
export function critOf(stats: Stats): { chance: number; mult: number } {
  return { chance: sheetCritChance(stats), mult: sheetCritMult(stats) };
}

export type SegmentKey = 'base' | 'flat' | 'level' | 'pct' | 'crit';

export interface Segment {
  key: SegmentKey;
  label: string;
  /** Start and end of the segment on the running total. */
  from: number;
  to: number;
  value: number;
}

export interface Waterfall {
  segments: Segment[];
  /** Hit before crits (base, flat, level, percentage). */
  hit: number;
  /** Expected hit including crits. */
  expected: number;
  critChance: number;
  critMult: number;
}

const SEGMENT_LABELS: Record<SegmentKey, string> = {
  base: 'WEAPON BASE',
  flat: 'FLAT AFFIXES',
  level: 'LEVEL SCALING',
  pct: 'DAMAGE %',
  crit: 'CRIT EXPECT.',
};

/**
 * Damage per hit before combo multipliers, split into consecutive segments. `weaponBase` is the
 * equipped weapon's own calibrated damage; the rest of the sheet's flat damage counts as affixes.
 */
export function waterfall(
  stats: Stats,
  weaponBase: number,
  level: number,
  weaponClass: WeaponClass,
  hasWeapon: boolean,
): Waterfall {
  const flatTotal = stats.damage ?? 0;
  const noPct: Stats = { ...stats, damagePct: 0 };
  const baseOnly: Stats = { ...noPct, damage: Math.min(weaponBase, flatTotal) };
  const d0 = simWeaponDamage(baseOnly, 1, weaponClass, hasWeapon);
  const d1 = simWeaponDamage(noPct, 1, weaponClass, hasWeapon);
  const d2 = simWeaponDamage(noPct, level, weaponClass, hasWeapon);
  const d3 = simWeaponDamage(stats, level, weaponClass, hasWeapon);
  const { chance, mult } = critOf(stats);
  const d4 = d3 * (1 + chance * (mult - 1));
  const steps: [SegmentKey, number, number][] = [
    ['base', 0, d0],
    ['flat', d0, d1],
    ['level', d1, d2],
    ['pct', d2, d3],
    ['crit', d3, d4],
  ];
  return {
    segments: steps.map(([key, from, to]) => ({
      key,
      label: SEGMENT_LABELS[key],
      from,
      to,
      value: to - from,
    })),
    hit: d3,
    expected: d4,
    critChance: chance,
    critMult: mult,
  };
}

/** Calibrated base damage of the equipped weapon (0 when none), from the sim's sheet of that one item. */
export function weaponBaseDamage(weapon: Item | null): number {
  if (!weapon) return 0;
  const only = { weapon, head: null, chest: null, gloves: null, boots: null, lanyard: null };
  const withAffixes = sheet(only).damage ?? 0;
  const affixFlat = weapon.affixes.filter((a) => a.stat === 'damage').reduce((s, a) => s + a.value, 0);
  return Math.max(0, withAffixes - affixFlat);
}
