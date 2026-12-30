/** What the player picked at the workshop, and the items and modules that can be picked. Pure. */
import {
  previewWorkshop,
  rerollOffers,
  type WorkshopOrder,
  type WorkshopPreview,
  type WorkshopRefusal,
  type WorkshopView,
} from '../../../../sim/economy';
import { ITEM_SLOTS, type Item } from '../../../../sim/items';
import type { HudState } from '../../state';

export const WORKSHOP_OPS = ['extract', 'imprint', 'protect', 'overclock', 'reroll'] as const;
export type WorkshopOp = (typeof WORKSHOP_OPS)[number];

export interface WorkshopPick {
  op: WorkshopOp;
  itemId: number | null;
  affix: number | null;
  /** The choice after five refusals. */
  choice: number;
  /** The player agreed to throw away the module in store. */
  replace: boolean;
  /** The last confirmed order and the number of orders before it. */
  sent: { op: WorkshopOrder['op']; orders: number } | null;
}

export const newPick = (op: WorkshopOp = 'extract'): WorkshopPick => ({
  op,
  itemId: null,
  affix: null,
  choice: 0,
  replace: false,
  sent: null,
});

export const viewOf = (s: HudState): WorkshopView => ({
  items: s.items,
  equipped: s.equipped,
  currencies: s.currencies,
  ...(s.workshop ? { workshop: s.workshop } : {}),
});

/** An overclock and an imprint on a Common concern the whole item. */
export const needsAffix = (op: WorkshopOp, item: Item): boolean =>
  op !== 'overclock' && !(op === 'imprint' && item.tier === 1);

export function orderFor(pick: WorkshopPick, item: Item, affix: number): WorkshopOrder {
  const itemId = item.id;
  switch (pick.op) {
    case 'extract':
      return { op: 'extract', itemId, affix, replace: pick.replace };
    case 'overclock':
      return { op: 'overclock', itemId };
    case 'reroll':
      return rerollOffers(item, affix).length > 0
        ? { op: 'take', itemId, affix, choice: pick.choice }
        : { op: 'reroll', itemId, affix };
    default:
      return { op: pick.op, itemId, affix };
  }
}

/** Reasons the player can do something about on the next screen. */
const SOLVABLE: readonly (WorkshopRefusal | null)[] = [null, 'insufficient_currencies', 'store_full'];
export const isPossible = (p: WorkshopPreview): boolean => SOLVABLE.includes(p.refusal);

export const previewOf = (s: HudState, pick: WorkshopPick, item: Item, affix: number): WorkshopPreview =>
  previewWorkshop(viewOf(s), orderFor(pick, item, affix));

export const isWorn = (s: HudState, item: Item): boolean =>
  ITEM_SLOTS.some((slot) => s.equipped[slot]?.id === item.id);

function unlocked(item: Item): Item {
  return item.locked ? { ...item, locked: false } : item;
}

/** Items the order can be used on, worn ones first. A lock keeps an item in the list: it can be opened. */
export function candidates(s: HudState, pick: WorkshopPick): Item[] {
  const view = { ...viewOf(s), items: s.items.map(unlocked), equipped: { ...s.equipped } };
  for (const slot of ITEM_SLOTS) {
    const worn = view.equipped[slot];
    if (worn) view.equipped[slot] = unlocked(worn);
  }
  return [...ITEM_SLOTS.flatMap((slot) => s.equipped[slot] ?? []), ...s.items].filter((item) => {
    const affixes = needsAffix(pick.op, item) ? item.affixes.map((_, i) => i) : [-1];
    return affixes.some((affix) => isPossible(previewWorkshop(view, orderFor(pick, item, affix))));
  });
}
