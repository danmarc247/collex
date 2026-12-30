/**
 * Pure maths of the character screen: damage waterfall, radar axes, swap deltas, affix ranges and XP
 * progress. Every game number comes from the simulation's own exported functions and constants; this
 * file only arranges them for drawing. No DOM, no D3, no state.
 */

import {
  AFFIXES,
  type Affix,
  affixCap,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  levelScale,
  MAX_LEVEL,
  PARADOX_FACTOR,
  paradoxSpec,
  peakCap,
  STAT_KEYS,
  type StatKey,
  type Stats,
  sheet,
  type WeaponClass,
} from '../../../sim/items';
import {
  maxHpFor,
  sheetCritChance,
  sheetCritMult,
  sheetWeaponDamage,
  xpForLevel,
} from '../../../sim/systems';
import { PLAYER } from '../../../sim/tuning';
import type { CharacterInfo, ChassisProfileId } from '../../contracts/hudState';

export type { CharacterInfo, ChassisProfileId };

// --- Number formatting ---

/** One decimal, always shown, e.g. 43.2 or 20.0. */
export function fmt1(v: number): string {
  return (Math.round(v * 10) / 10).toFixed(1);
}

/** Signed one-decimal segment label, e.g. "+19.2". */
export function fmtSigned1(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r < 0 ? '-' : '+'}${Math.abs(r).toFixed(1)}`;
}

// --- Chassis profile ---

export const CHASSIS_PROFILE_LABELS: Record<ChassisProfileId, string> = {
  vanguard_breacher: 'VANGUARD BREACHER',
  arc_technician: 'ARC TECHNICIAN',
  optic_marksman: 'OPTIC MARKSMAN',
};

export function formatChassisProfileLabel(profileId?: ChassisProfileId | string | null): string {
  if (profileId && Object.hasOwn(CHASSIS_PROFILE_LABELS, profileId)) {
    return CHASSIS_PROFILE_LABELS[profileId as ChassisProfileId];
  }
  return CHASSIS_PROFILE_LABELS.vanguard_breacher;
}

export const DEFAULT_CHARACTER: CharacterInfo = {
  level: 1,
  xp: 0,
  xpNext: xpForLevel(1),
  weaponClass: 'baton',
  hasWeapon: false,
  chassisProfileId: 'vanguard_breacher',
};

// --- Affix roll range ---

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
  if (affix.paradox && paradoxSpec(affix.id))
    return { min: affix.value, max: affix.value, t: 1, paradox: true, known: true };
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
    // A peak roll of an Uncommon lies above the ordinary range.
    const cap = affixCap(def, level);
    max = Math.max(min, affix.value > cap ? peakCap(def, level) : cap);
  }
  const t = max > min ? Math.max(0, Math.min(1, (affix.value - min) / (max - min))) : 1;
  return { min, max, t, paradox: affix.paradox, known: true };
}

// --- Equipping & sheet deltas ---

export type Equipped = InventoryState['equipped'];

/** Which slot an item would go to, or null for gems and the prop brick. */
export function slotOf(item: Item): ItemSlot | null {
  return (ITEM_SLOTS as readonly string[]).includes(item.kind) ? (item.kind as ItemSlot) : null;
}

/** Equipment with `item` swapped into its slot (the sim's equip rule), or null when it cannot go in a slot. */
export function swapped(equipped: Equipped, item: Item): Equipped | null {
  const slot = slotOf(item);
  if (!slot) return null;
  return { ...equipped, [slot]: item };
}

export interface StatDelta {
  stat: StatKey;
  delta: number;
}

/** Per-stat `after - before` of two sheets, non-zero only, in STAT_KEYS order. */
export function sheetDeltas(before: Stats, after: Stats): StatDelta[] {
  const out: StatDelta[] = [];
  for (const k of STAT_KEYS) {
    const d = (after[k] ?? 0) - (before[k] ?? 0);
    if (Math.abs(d) > 1e-9) out.push({ stat: k, delta: d });
  }
  return out;
}

// --- XP progress ---

export interface XpProgress {
  /** 0..1 fill of the ring. */
  frac: number;
  /** Whole percent, rounded down. */
  pct: number;
  atCap: boolean;
}

export function xpProgress(level: number, xp: number, xpNext: number): XpProgress {
  if (level >= MAX_LEVEL) return { frac: 1, pct: 100, atCap: true };
  const frac = xpNext > 0 ? Math.max(0, Math.min(1, xp / xpNext)) : 0;
  return { frac, pct: Math.floor(frac * 100), atCap: false };
}

// --- Damage waterfall ---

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

// --- Radar chart values & domain ---

export const RADAR_AXES = ['HIT', 'CRIT', 'ATK SPD', 'MITIG.', 'HEALTH', 'MOVE'] as const;

/** One radar shape: raw values per axis, in RADAR_AXES order. */
export type RadarValues = [number, number, number, number, number, number];

export function radarValues(
  stats: Stats,
  weaponBase: number,
  level: number,
  weaponClass: WeaponClass,
  hasWeapon: boolean,
): RadarValues {
  const wf = waterfall(stats, weaponBase, level, weaponClass, hasWeapon);
  const armor = Math.max(0, stats.armor ?? 0);
  return [
    wf.expected,
    wf.critChance * 100,
    100 + (stats.attackSpeedPct ?? 0),
    (1 - PLAYER.armorScale / (PLAYER.armorScale + armor)) * 100,
    maxHpFor(level, stats.retention ?? 0),
    100 + (stats.moveSpeedPct ?? 0),
  ];
}

/** Lower bound of each axis' outer ring, so a fresh character does not fill the chart. */
const AXIS_FLOOR: RadarValues = [40, 40, 160, 50, 250, 160];

/** Shared per-axis maximum over several shapes, at least the floor, with 10 % headroom. */
export function radarDomain(shapes: readonly RadarValues[]): RadarValues {
  return AXIS_FLOOR.map((floor, i) =>
    Math.max(floor, ...shapes.map((s) => (s[i] ?? 0) * 1.1)),
  ) as RadarValues;
}
