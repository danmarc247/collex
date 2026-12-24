/** Rows of the outpost shop and benches: a service with its price, its button and why it is refused. */

import type { Item } from '../../../sim/items';
import type { OutpostCraftOrder } from '../../../sim/world/craftOrder';
import type { OutpostServices } from '../../contracts/outpostServices';
import { h } from '../dom';
import type { Offer } from '../prices';
import { offerButton, priceTags, refusalLine, type StationCtx } from './common';

/** The panel context together with the outpost it belongs to. */
export interface OutpostCtx {
  readonly c: StationCtx;
  readonly at: OutpostServices;
}

export interface ServiceRow {
  /** Ends the test id and the focus key: `outpost-<id>`. */
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly button: string;
  readonly offer: Offer;
  readonly onClick: () => void;
}

export function serviceRow(c: StationCtx, r: ServiceRow, tag: 'div' | 'li' = 'li'): HTMLElement {
  const button = offerButton(c, r.button, r.offer, r.onClick, {
    key: `outpost:${r.id}`,
    testid: `outpost-${r.id}`,
    label: `${r.button} ${r.name}`,
  });
  return h(
    tag,
    { class: 'row row-service' },
    h(
      'div',
      { class: 'row-main' },
      h('span', { class: 'row-name', text: r.name }),
      h('span', { class: 'row-extra', text: r.note }),
      refusalLine(r.offer),
    ),
    h('div', { class: 'row-actions' }, h('div', { class: 'row-prices' }, ...priceTags(r.offer.cost)), button),
  );
}

export const order = ({ c, at }: OutpostCtx, request: OutpostCraftOrder) =>
  c.intents.command({ type: 'outpost_craft', hubId: at.hubId, request });

/** Buttons to pick one item; the picked one carries a check mark and `aria-pressed`. */
export function itemPicks(
  c: StationCtx,
  title: string,
  items: readonly Item[],
  selected: Item | undefined,
  pick: (id: number) => void,
): HTMLElement {
  const list = h('ul', { class: 'rows', 'aria-label': title });
  for (const item of items) {
    const on = item === selected;
    const button = c.ui.button(
      on ? `✓ ${item.name}` : item.name,
      () => {
        pick(item.id);
        c.refresh();
      },
      {
        key: `outpost:pick:${item.id}`,
        testid: `outpost-pick-${item.id}`,
        cls: `btn-pick${on ? ' btn-on' : ''}`,
        sound: 'tab',
      },
    );
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    list.append(h('li', { class: 'row' }, button));
  }
  return list;
}
