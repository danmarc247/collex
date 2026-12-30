import { INVENTORY_CAPACITY, type InventoryState, ITEM_SLOTS, type Item, type ItemSlot } from './types';

function isSlot(kind: string): kind is ItemSlot {
  return (ITEM_SLOTS as readonly string[]).includes(kind);
}

export function addItem(inv: InventoryState, item: Item): boolean {
  if (inv.items.length >= INVENTORY_CAPACITY) return false;
  inv.items.push(item);
  return true;
}

export function removeItem(inv: InventoryState, itemId: number): Item | null {
  const i = inv.items.findIndex((it) => it.id === itemId);
  if (i < 0) return null;
  return inv.items.splice(i, 1)[0] ?? null;
}

/** Moves a bag item into its slot; the previous occupant goes to the bag. */
export function equip(inv: InventoryState, itemId: number): boolean {
  const i = inv.items.findIndex((it) => it.id === itemId);
  const item = inv.items[i];
  if (!item || !isSlot(item.kind)) return false;
  const previous = inv.equipped[item.kind];
  inv.items.splice(i, 1);
  if (previous) inv.items.splice(i, 0, previous);
  inv.equipped[item.kind] = item;
  return true;
}

export function unequip(inv: InventoryState, slot: ItemSlot): boolean {
  const item = inv.equipped[slot];
  if (!item || inv.items.length >= INVENTORY_CAPACITY) return false;
  inv.items.push(item);
  inv.equipped[slot] = null;
  return true;
}

/** An item the player owns, in the bag or equipped. */
export function findOwned(inv: Pick<InventoryState, 'items' | 'equipped'>, itemId: number): Item | null {
  const bag = inv.items.find((it) => it.id === itemId);
  if (bag) return bag;
  for (const slot of ITEM_SLOTS) {
    const e = inv.equipped[slot];
    if (e && e.id === itemId) return e;
  }
  return null;
}

/** Protecting an item cancels any queued junk selection, even after unlocking. */
export function toggleItemLock(inv: InventoryState, itemId: number): boolean {
  const item = findOwned(inv, itemId);
  if (!item) return false;
  item.locked = !item.locked;
  if (item.locked) item.junk = false;
  return true;
}

/** The caller checks station rules, locks and cost. An incoming gem frees a
 * bag slot before the previous one returns, so swaps work in a full bag. */
export function exchangeSocketGem(
  inv: InventoryState,
  sockets: NonNullable<Item['sockets']>,
  slot: 'lens' | 'cue',
  incoming: Item | null,
): boolean {
  const previous = sockets[slot];
  if (incoming) {
    const index = inv.items.indexOf(incoming);
    if (index < 0 || incoming.kind !== slot || (previous && inv.items.length > INVENTORY_CAPACITY))
      return false;
    inv.items.splice(index, 1);
    incoming.junk = false;
  } else if (!previous || inv.items.length >= INVENTORY_CAPACITY) return false;
  sockets[slot] = incoming;
  if (previous) {
    previous.junk = false;
    addItem(inv, previous);
  }
  return true;
}
