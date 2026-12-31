/**
 * Pure filtering, deterministic power scoring, sorting, and 40-cell grid projection for the
 * unified character/inventory bag. Operates on read-only snapshots without mutating ECS inventory
 * order or touching the DOM.
 */
import type { Item, ItemKind, StatKey } from '../../../sim/items';
import { INVENTORY_CAPACITY, STAT_KEYS } from '../../../sim/items';

export const BAG_FILTERS = ['ALL', 'GEAR', 'AUGMENTATIONS', 'JUNK'] as const;
export type BagFilter = (typeof BAG_FILTERS)[number];

export type LegacyBagFilter = 'WEAPONS' | 'ARMOR' | 'MODULES' | 'SKILL-GRANTING';
export type AnyBagFilter = BagFilter | LegacyBagFilter;

export const BAG_SORTS = ['RARITY', 'POWER', 'SLOT'] as const;
export type BagSort = (typeof BAG_SORTS)[number];

export type LegacyBagSort = 'TIER' | 'LEVEL' | 'VALUE';
export type AnyBagSort = BagSort | LegacyBagSort;

export interface BagGridCell<T extends Item = Item> {
  /** Zero-based grid index (`0 .. capacity - 1`). */
  index: number;
  /** Item occupying this cell, or `null` when empty. */
  item: T | null;
}

const ARMOR_KINDS: ReadonlySet<ItemKind> = new Set(['head', 'chest', 'gloves', 'boots', 'lanyard']);
const GEAR_KINDS: ReadonlySet<ItemKind> = new Set(['weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard']);
const MODULE_KINDS: ReadonlySet<ItemKind> = new Set(['lens', 'cue']);

const SLOT_SORT_RANK: Record<ItemKind, number> = {
  weapon: 0,
  head: 1,
  chest: 2,
  gloves: 3,
  boots: 4,
  lanyard: 5,
  lens: 6,
  cue: 7,
  prop: 8,
};

const STAT_POWER_WEIGHTS: Record<StatKey, number> = {
  damage: 4,
  damagePct: 3,
  armor: 2.5,
  retention: 1.5,
  caffeine: 1.5,
  critPct: 4,
  critDamagePct: 2,
  attackSpeedPct: 3.5,
  moveSpeedPct: 2.5,
  dodgeDistancePct: 1.5,
  cooldownPct: 3,
  stimHealPct: 1,
  leechPct: 4,
  splatterPct: 1.5,
  scripPct: 1,
  detection: 2,
  stillCritPct: 2,
  staggerPct: 2.5,
  resistBurnPct: 1.5,
  resistPoisonPct: 1.5,
  resistShockPct: 1.5,
};

type SkillCarrier = {
  grantedSkill?: { id?: string } | null;
  grantedSkills?: readonly unknown[];
  sockets?: { lens: Item | null; cue: Item | null } | null;
};

function hasOwnSkill(carrier: SkillCarrier | null | undefined): boolean {
  if (!carrier) return false;
  if (carrier.grantedSkill != null) {
    return typeof carrier.grantedSkill.id !== 'string' || carrier.grantedSkill.id.length > 0;
  }
  return Array.isArray(carrier.grantedSkills) && carrier.grantedSkills.length > 0;
}

/** Whether an item (or a socketed Lens/Cue module inside it) grants an active skill. */
export function isSkillGrantingItem(item: Item): boolean {
  const carrier = item as Item & SkillCarrier;
  if (hasOwnSkill(carrier)) return true;
  if (!carrier.sockets) return false;
  return (
    hasOwnSkill(carrier.sockets.lens as (Item & SkillCarrier) | null) ||
    hasOwnSkill(carrier.sockets.cue as (Item & SkillCarrier) | null)
  );
}

/** Deterministic power score for bag sorting. Pure function of item tier, level, calibration, stats, and sockets. */
export function computeItemPower(item: Item): number {
  let score = item.tier * 100 + item.level * 12 + item.calibration * 15 + item.effects.length * 25;
  for (const k of STAT_KEYS) {
    const v = item.stats[k];
    if (v !== undefined) score += v * STAT_POWER_WEIGHTS[k];
  }
  for (const a of item.affixes) {
    score += a.value * STAT_POWER_WEIGHTS[a.stat] * (a.paradox ? 1.25 : 1);
  }
  if (item.sockets) {
    if (item.sockets.lens) score += Math.round(computeItemPower(item.sockets.lens) * 0.5);
    if (item.sockets.cue) score += Math.round(computeItemPower(item.sockets.cue) * 0.5);
  }
  return Math.round(score);
}

/** Whether a single bag item satisfies the active filter pill. */
export function matchesBagFilter(item: Item, filter: AnyBagFilter): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case 'GEAR':
      return GEAR_KINDS.has(item.kind);
    case 'AUGMENTATIONS':
      return MODULE_KINDS.has(item.kind);
    case 'JUNK':
      return item.junk === true && item.locked !== true;
    case 'WEAPONS':
      return item.kind === 'weapon';
    case 'ARMOR':
      return ARMOR_KINDS.has(item.kind);
    case 'MODULES':
      return MODULE_KINDS.has(item.kind);
    case 'SKILL-GRANTING':
      return isSkillGrantingItem(item);
  }
}

/** Returns a new array of items matching `filter` without mutating `items`. */
export function filterBagItems<T extends Item>(items: readonly T[], filter: AnyBagFilter): T[] {
  if (filter === 'ALL') return [...items];
  return items.filter((item) => matchesBagFilter(item, filter));
}

function compareBySort(a: Item, b: Item, sort: AnyBagSort): number {
  let primary = 0;
  switch (sort) {
    case 'RARITY':
      primary = b.tier - a.tier || b.level - a.level;
      break;
    case 'POWER':
      primary = computeItemPower(b) - computeItemPower(a);
      break;
    case 'SLOT':
      primary = (SLOT_SORT_RANK[a.kind] ?? 99) - (SLOT_SORT_RANK[b.kind] ?? 99) || b.tier - a.tier;
      break;
    case 'TIER':
      primary = b.tier - a.tier;
      break;
    case 'LEVEL':
      primary = b.level - a.level;
      break;
    case 'VALUE':
      primary = b.value - a.value;
      break;
  }
  if (primary !== 0) return primary;
  return a.id - b.id;
}

/** Returns a new array sorted deterministically by `sort` with ascending `item.id` tie-breaking. */
export function sortBagItems<T extends Item>(items: readonly T[], sort: AnyBagSort): T[] {
  return [...items].sort((a, b) => compareBySort(a, b, sort));
}

const LEGACY_BAG_SORTS: readonly LegacyBagSort[] = ['TIER', 'LEVEL', 'VALUE'];

/** Advances the active sort mode through `RARITY -> POWER -> SLOT -> RARITY` (or legacy `TIER -> LEVEL -> VALUE -> TIER`). */
export function cycleBagSort(current: BagSort): BagSort;
export function cycleBagSort(current: LegacyBagSort): LegacyBagSort;
export function cycleBagSort(current: AnyBagSort): AnyBagSort;
export function cycleBagSort(current: AnyBagSort): AnyBagSort {
  const unifiedIndex = (BAG_SORTS as readonly string[]).indexOf(current);
  if (unifiedIndex >= 0) {
    return BAG_SORTS[(unifiedIndex + 1) % BAG_SORTS.length] ?? 'RARITY';
  }
  const legacyIndex = (LEGACY_BAG_SORTS as readonly string[]).indexOf(current);
  if (legacyIndex >= 0) {
    return LEGACY_BAG_SORTS[(legacyIndex + 1) % LEGACY_BAG_SORTS.length] ?? 'TIER';
  }
  return 'RARITY';
}

/** Projects `items` through `filter` and `sort` into `capacity` fixed grid cells (padded with `null`). */
export function buildBagGridCells<T extends Item>(
  items: readonly T[],
  filter: AnyBagFilter,
  sort: AnyBagSort,
  capacity = INVENTORY_CAPACITY,
): BagGridCell<T>[] {
  const cellCount = Math.max(0, Math.floor(capacity));
  if (cellCount === 0) return [];
  const ordered = sortBagItems(filterBagItems(items, filter), sort);
  const cells: BagGridCell<T>[] = new Array(cellCount);
  for (let i = 0; i < cellCount; i++) {
    cells[i] = { index: i, item: ordered[i] ?? null };
  }
  return cells;
}
