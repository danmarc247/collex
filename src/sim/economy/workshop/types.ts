import type { WorkshopOrder } from '../../../shared/input';
import type { InventoryState, Item, StoredAffix } from '../../items';
import type { CurrencyCost } from '../outpostServices/ids';

export type { WorkshopOrder };

export type WorkshopRefusal =
  | 'item_not_found'
  | 'not_gear'
  | 'item_locked'
  | 'item_worn'
  | 'gem_inside'
  | 'invalid_affix'
  | 'affix_fixed'
  | 'affix_protected'
  | 'store_full'
  | 'store_empty'
  | 'wrong_kind'
  | 'affix_not_legal'
  | 'duplicate_affix'
  | 'not_better'
  | 'no_craft_slot'
  | 'already_overclocked'
  | 'no_alternative'
  | 'answer_first'
  | 'nothing_open'
  | 'insufficient_currencies';

/** What a preview reads. The bag of the simulation and the state of the HUD both fit. */
export type WorkshopView = Pick<InventoryState, 'items' | 'equipped' | 'currencies' | 'workshop'>;

/** The outcome of an order, or the reason it is refused. Nothing in it is shared with the live item. */
export interface WorkshopPreview {
  readonly cost: CurrencyCost;
  readonly refusal: WorkshopRefusal | null;
  /** Confirms exactly this preview, once. */
  readonly token: number;
  /** The item after the order; null when the order destroys it or cannot apply to it. */
  readonly after: Item | null;
  /** The extracted affix that is in store after the order. */
  readonly stored: StoredAffix | undefined;
}
