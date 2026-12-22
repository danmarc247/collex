/** Right column: bag toolbar, item grid, comparison box and currencies. */

import { INVENTORY_CAPACITY } from '../../../sim/items';
import { h, setText } from '../dom';
import type { HudState } from '../state';
import { STR } from '../strings';

export function createBagColumn(bagControls: HTMLElement, bag: HTMLElement) {
  const inspector = h('div', {
    class: 'inspector ucs-compare-tooltip',
    'data-testid': 'comparison-tooltip',
    'aria-live': 'polite',
  });

  const scripValEl = h('span', { class: 'ucs-currency-val', 'data-testid': 'currency-scrip', text: '0' });
  const tapeValEl = h('span', { class: 'ucs-currency-val', 'data-testid': 'currency-tape', text: '0' });
  const redactionsValEl = h('span', {
    class: 'ucs-currency-val',
    'data-testid': 'currency-redactions',
    text: '0',
  });
  const currencyFooter = h(
    'footer',
    { class: 'ucs-currency-footer', 'data-testid': 'inv-currency-footer' },
    h(
      'div',
      { class: 'ucs-currency-item' },
      h('span', { class: 'ucs-currency-label', text: STR.hud.scrip }),
      scripValEl,
    ),
    h(
      'div',
      { class: 'ucs-currency-item' },
      h('span', { class: 'ucs-currency-label', text: STR.hud.tape }),
      tapeValEl,
    ),
    h(
      'div',
      { class: 'ucs-currency-item' },
      h('span', { class: 'ucs-currency-label', text: STR.hud.redactions }),
      redactionsValEl,
    ),
  );

  const bagCountEl = h('span', {
    class: 'ucs-col-code',
    'data-testid': 'bag-count',
    text: `0/${INVENTORY_CAPACITY}`,
  });
  const rightCol = h(
    'section',
    { class: 'inv-col-bag', 'data-testid': 'inv-col-bag', 'aria-label': 'Expandable Bag Inventory' },
    h(
      'header',
      { class: 'ucs-col-head' },
      h('h3', { class: 'ucs-col-title', text: 'CARGO BAG' }),
      bagCountEl,
    ),
    bagControls,
    bag,
    inspector,
    currencyFooter,
  );

  return {
    el: rightCol,
    inspector,
    showCounts(s: HudState): void {
      setText(bagCountEl, `${s.items.length}/${INVENTORY_CAPACITY}`);
      setText(scripValEl, String(Math.floor(s.currencies.scrip)));
      setText(tapeValEl, String(Math.floor(s.currencies.tape)));
      setText(redactionsValEl, String(Math.floor(s.currencies.redactions)));
    },
  };
}
