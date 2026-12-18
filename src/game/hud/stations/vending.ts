/** Vending machine: one big PULL LEVER button with the price. */
import { h } from '../dom';
import { STR } from '../strings';
import { canAfford, priceTag, type StationCtx } from './common';

export function buildVending(c: StationCtx): HTMLElement[] {
  const price = c.s.stock.gamblePrice;
  const btn = c.ui.button(`${STR.actions.pull} // ${price}`, () => c.intents.command({ type: 'gamble' }), {
    key: 'vending:pull',
    testid: 'vending-pull',
    cls: 'btn-big',
    disabled: !canAfford(c.s, { price, currency: 'scrip' }),
    label: `${STR.actions.pull}, ${price} ${STR.costs.scrip}`,
  });
  return [
    h('p', { class: 'muted', text: STR.vending.note }),
    h('div', { class: 'vending' }, priceTag(price, 'scrip'), btn),
  ];
}
