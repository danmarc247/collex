/**
 * Pure maths of the character screen: damage waterfall, radar axes, swap deltas, affix ranges and XP
 * progress. Every game number comes from the simulation's own exported functions and constants; this
 * file only arranges them for drawing. No DOM, no D3, no state.
 */
import { AFFIXES } from '../../../sim/items/affixes';
import { affixCap } from '../../../sim/items/generate';
import { sheet } from '../../../sim/items/stats';
import { levelScale, MAX_LEVEL, PARADOX_FACTOR } from '../../../sim/items/tuning';
import type {
  Affix,
  InventoryState,
  Item,
  ItemSlot,
  StatKey,
  Stats,
  WeaponClass,
} from '../../../sim/items/types';
import { ITEM_SLOTS, STAT_KEYS } from '../../../sim/items/types';
import { weaponDamage } from '../../../sim/systems/player';
import { maxHpFor, xpForLevel } from '../../../sim/systems/rating';
import { PLAYER } from '../../../sim/tuning';

/** What the character screen needs besides equipment: copied read-only from the Run and Player traits. */
export interface CharacterInfo {
  level: number;
  xp: number;
  xpNext: number;
  weaponClass: WeaponClass;
  hasWeapon: boolean;
}

export const DEFAULT_CHARACTER: CharacterInfo = {
  level: 1,
  xp: 0,
  xpNext: xpForLevel(1),
  weaponClass: 'baton',
  hasWeapon: false,
};

/**
 * Calls the simulation's `weaponDamage` with a read-only view holding only the fields it reads
 * (player weapon class, sheet stats, armed flag, run level). The sim function stays the single source of
 * the damage formula; nothing here repeats it.
 */
export function simWeaponDamage(
  stats: Stats,
  level: number,
  weaponClass: WeaponClass,
  hasWeapon: boolean,
): number {
  const view = {
    player: { get: () => ({ weaponClass }) },
    p: { stats, hasWeapon },
    world: { get: () => ({ level }) },
  };
  return weaponDamage(view as unknown as Parameters<typeof weaponDamage>[0]);
}

/** Crit chance (0..1, capped) and multiplier for a sheet, from the sim's PLAYER constants. */
export function critOf(stats: Stats): { chance: number; mult: number } {
  return {
    chance: Math.min(1, Math.max(0, (PLAYER.baseCritPct + (stats.critPct ?? 0)) / 100)),
    mult: PLAYER.critMult + (stats.critDamagePct ?? 0) / 100,
  };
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

export const RADAR_AXES = ['HIT', 'CRIT', 'ATK SPD', 'MITIG.', 'HEALTH', 'MOVE'] as const;
export type RadarAxis = (typeof RADAR_AXES)[number];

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

/** Deltas of the whole build when `item` is equipped, from the sim's `sheet`. Empty when it has no slot. */
export function swapDeltas(equipped: Equipped, item: Item): StatDelta[] {
  const next = swapped(equipped, item);
  if (!next) return [];
  return sheetDeltas(sheet(equipped), sheet(next));
}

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

/** Two-digit zero-padded level label, e.g. "LV 03". */
export function levelLabel(level: number): string {
  return `LV ${String(Math.max(1, Math.floor(level))).padStart(2, '0')}`;
}

/** One decimal, always shown, e.g. 43.2 or 20.0. */
export function fmt1(v: number): string {
  return (Math.round(v * 10) / 10).toFixed(1);
}

/** Signed one-decimal segment label, e.g. "+19.2". */
export function fmtSigned1(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r < 0 ? '-' : '+'}${Math.abs(r).toFixed(1)}`;
}
