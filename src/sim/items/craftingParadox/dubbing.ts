/** Rerolling one affix for a dubbing consumable. */

import type { Rng } from '../../rng';
import { rerollAffix } from '../generate';
import type { Affix, Item } from '../types';
import { isGearSlot } from './numbers';
import type { CraftingConsumables } from './schemas';
import { isItemLockedForCrafting } from './sockets';

export type DubbingRerollFailureReason =
  'item_locked' | 'insufficient_dubbing' | 'invalid_slot' | 'invalid_affix_index' | 'no_alternative';

export type DubbingRerollResult =
  | {
      readonly ok: true;
      readonly item: Item;
      readonly previousAffix: Affix;
      readonly newAffix: Affix;
      readonly remainingDubbing: number;
    }
  | {
      readonly ok: false;
      readonly reason: DubbingRerollFailureReason;
      readonly remainingDubbing: number;
    };

/**
 * Deterministically rerolls a gear affix using 1 `dubbing` consumable.
 * Protects locked items and keeps slot types and paradox status consistent.
 */
export function rerollAffixWithDubbing(
  rng: Rng,
  item: Item,
  affixIndex: number,
  consumables: CraftingConsumables,
): DubbingRerollResult {
  if (isItemLockedForCrafting(item)) {
    return { ok: false, reason: 'item_locked', remainingDubbing: consumables.dubbing };
  }
  if (!isGearSlot(item.kind)) {
    return { ok: false, reason: 'invalid_slot', remainingDubbing: consumables.dubbing };
  }
  const previous = item.affixes[affixIndex];
  if (!previous) {
    return { ok: false, reason: 'invalid_affix_index', remainingDubbing: consumables.dubbing };
  }
  if (consumables.dubbing < 1) {
    return { ok: false, reason: 'insufficient_dubbing', remainingDubbing: consumables.dubbing };
  }

  const previousCopy: Affix = { ...previous };
  const changed = rerollAffix(rng, item, affixIndex);
  if (!changed) {
    return { ok: false, reason: 'no_alternative', remainingDubbing: consumables.dubbing };
  }

  consumables.dubbing -= 1;
  const updated = item.affixes[affixIndex] as Affix;
  return {
    ok: true,
    item,
    previousAffix: previousCopy,
    newAffix: { ...updated },
    remainingDubbing: consumables.dubbing,
  };
}
