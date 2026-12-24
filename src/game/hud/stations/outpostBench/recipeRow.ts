/** A recipe of the catalogue as a row: its name, its price and why it is refused. */

import { OUTPOST_RECIPE_CATALOG } from '../../../../sim/economy';
import type { Item } from '../../../../sim/items';
import type { OutpostCraftOrder } from '../../../../sim/world/craftOrder';
import { h } from '../../dom';
import { craftOffer } from '../../prices';
import { type OutpostCtx, order, serviceRow } from '../outpostRows';

export const rows = (...children: HTMLElement[]): HTMLElement => h('ul', { class: 'rows' }, ...children);

export function recipeRow(
  o: OutpostCtx,
  request: OutpostCraftOrder,
  button: string,
  item?: Item,
  refusal: string | null = null,
): HTMLElement {
  const recipe = OUTPOST_RECIPE_CATALOG[request.recipeId];
  return serviceRow(o.c, {
    id: request.recipeId,
    name: recipe.label,
    note: recipe.description,
    button,
    offer: craftOffer(o.c.s, o.at.standingTier, request.recipeId, { item, refusal }),
    onClick: () => order(o, request),
  });
}
