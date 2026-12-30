/** Which armour of the highest tier looks like what. Knows nothing of drawing, so the HUD can ask as well. */
import type { Item, ItemSlot, Tier } from '../../sim/items';

/** Every Artifact piece is a part of one and the same body, so whoever wears four of them wears it whole. */
export const LARGER_BODY = 'armour_larger';

const parts: ReadonlySet<ItemSlot> = new Set(['head', 'chest', 'gloves', 'boots']);

type Equipment = Partial<Record<ItemSlot, { readonly tier: Tier } | null>>;

/** Writes the slots that show an armour model of their own into `out`. */
export function wornOwn(equipped: Equipment | null | undefined, out: Set<ItemSlot>): Set<ItemSlot> {
  out.clear();
  for (const slot of parts) if (equipped?.[slot]?.tier === 6) out.add(slot);
  return out;
}

/** The picture of a piece in the bag, or null if it looks like the others of its slot. */
export const armourPicture = (item: Item): string | null =>
  item.tier === 6 && parts.has(item.kind as ItemSlot) ? `${LARGER_BODY}_${item.kind}` : null;
