/** Vending machine: one big PULL LEVER button with the price. */
import { h } from '../dom';
import { gambleOffer } from '../prices';
import { STR } from '../strings';
import { offerButton, priceTags, refusalLine, type StationCtx } from './common';

export function buildVending(c: StationCtx): HTMLElement[] {
  const o = gambleOffer(c.s);
  const btn = offerButton(
    c,
    `${STR.actions.pull} // ${c.s.stock.gamblePrice}`,
    o,
    () => c.intents.command({ type: 'gamble' }),
    { key: 'vending:pull', testid: 'vending-pull', cls: 'btn-big', label: STR.actions.pull },
  );
  return [
    h('p', { class: 'muted', text: STR.vending.note }),
    h('div', { class: 'vending' }, ...priceTags(o.cost), btn, refusalLine(o)),
  ];
}
