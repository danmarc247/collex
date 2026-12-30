/** Which armour of the two highest tiers looks like what. Knows nothing of drawing, so the HUD can ask as well. */
import type { Item, ItemSlot, Tier } from '../../sim/items';

/** Every Artifact piece is a part of one and the same body, so whoever wears four of them wears it whole. */
export const LARGER_BODY = 'armour_larger';

/** The Legendary set: close plates, and one great shoulder that hangs free. */
export const ONE_SIDE = 'armour_onesided';

/** Sets that are ready to be worn. A piece whose set is missing here looks like the others of its slot. */
export const CASTS: readonly string[] = [ONE_SIDE, LARGER_BODY];

const parts: ReadonlySet<ItemSlot> = new Set(['head', 'chest', 'gloves', 'boots']);

type Equipment = Partial<Record<ItemSlot, { readonly tier: Tier } | null>>;

function modelOf(tier: Tier | undefined): string | null {
  const model = tier === 6 ? LARGER_BODY : tier === 5 ? ONE_SIDE : null;
  return model && CASTS.includes(model) ? model : null;
}

/** Writes the slots that show an armour model of their own into `out`, each with its model. */
export function wornOwn(
  equipped: Equipment | null | undefined,
  out: Map<ItemSlot, string>,
): Map<ItemSlot, string> {
  out.clear();
  for (const slot of parts) {
    const model = modelOf(equipped?.[slot]?.tier);
    if (model) out.set(slot, model);
  }
  return out;
}

/** The picture of a piece in the bag, or null if it looks like the others of its slot. */
export function armourPicture(item: Item): string | null {
  const model = parts.has(item.kind as ItemSlot) ? modelOf(item.tier) : null;
  return model && `${model}_${item.kind}`;
}
