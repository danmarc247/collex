/** Which slot an item goes to, and what equipping it changes. */

import {
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  STAT_KEYS,
  type StatKey,
  type Stats,
  sheet,
} from '../../../../sim/items';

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
