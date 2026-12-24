/** Says before an improvement that it will not raise what the item brings back. */
import { type Item, scrapValue } from '../../sim/items';
import { h } from './dom';
import { STR } from './strings';

/** The first improvement fixes both returns; later ones keep the limits of the first. */
export function returnsText(item: Item): string {
  return STR.actions.returnsFixed(item.value, scrapValue(item));
}

export function returnsNote(item: Item): HTMLElement {
  return h('span', { class: 'row-extra', 'data-testid': 'returns-note', text: returnsText(item) });
}
