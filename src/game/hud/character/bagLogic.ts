/**
 * Pure filtering, deterministic sorting, and 40-cell grid projection for the tactical bag.
 * Operates on read-only snapshots without mutating ECS inventory order or touching the DOM.
 */
import type { Item, ItemKind } from '../../../sim/items/types';
import { INVENTORY_CAPACITY } from '../../../sim/items/types';

export const BAG_FILTERS = ['ALL', 'WEAPONS', 'ARMOR', 'MODULES', 'SKILL-GRANTING'] as const;
export type BagFilter = (typeof BAG_FILTERS)[number];

export const BAG_SORTS = ['TIER', 'LEVEL', 'VALUE'] as const;
export type BagSort = (typeof BAG_SORTS)[number];

export interface BagGridCell<T extends Item = Item> {
  /** Zero-based grid index (`0 .. capacity - 1`). */
  index: number;
  /** Item occupying this cell, or `null` when empty. */
  item: T | null;
}

const ARMOR_KINDS: ReadonlySet<ItemKind> = new Set(['head', 'chest', 'gloves', 'boots', 'lanyard']);
const MODULE_KINDS: ReadonlySet<ItemKind> = new Set(['lens', 'cue']);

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

/** Whether a single bag item satisfies the active filter pill. */
export function matchesBagFilter(item: Item, filter: BagFilter): boolean {
  switch (filter) {
    case 'ALL':
      return true;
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
export function filterBagItems<T extends Item>(items: readonly T[], filter: BagFilter): T[] {
  if (filter === 'ALL') return [...items];
  return items.filter((item) => matchesBagFilter(item, filter));
}

function compareBySort(a: Item, b: Item, sort: BagSort): number {
  let primary = 0;
  switch (sort) {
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

/** Returns a new array sorted descending by `sort` with deterministic ascending `item.id` tie-breaking. */
export function sortBagItems<T extends Item>(items: readonly T[], sort: BagSort): T[] {
  return [...items].sort((a, b) => compareBySort(a, b, sort));
}

/** Advances the active sort mode through `TIER -> LEVEL -> VALUE -> TIER`. */
export function cycleBagSort(current: BagSort): BagSort {
  const index = BAG_SORTS.indexOf(current);
  return BAG_SORTS[(index + 1) % BAG_SORTS.length] ?? 'TIER';
}

/** Projects `items` through `filter` and `sort` into `capacity` fixed grid cells (padded with `null`). */
export function buildBagGridCells<T extends Item>(
  items: readonly T[],
  filter: BagFilter,
  sort: BagSort,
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
