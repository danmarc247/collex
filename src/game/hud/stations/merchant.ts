/** Merchant-09: stock with BUY, a BUY STIM button (index -1) and the bag with SELL. */
import { h } from '../dom';
import { itemActionButtons } from '../itemActions';
import { STR } from '../strings';
import { canAfford, itemRow, priceTag, type StationCtx, section, stockList } from './common';

export function buildMerchant(c: StationCtx): HTMLElement[] {
  const { s, ui, intents } = c;
  const stim = ui.button(
    STR.actions.buyStim,
    () => intents.command({ type: 'buy', station: 'merchant', index: -1 }),
    {
      key: 'buy:merchant:stim',
      testid: 'buy-stim',
      disabled: !canAfford(s, { price: s.stock.stimPrice, currency: 'scrip' }),
    },
  );
  const stimRow = h(
    'div',
    { class: 'row stim-row' },
    h(
      'div',
      { class: 'row-main' },
      h('span', { class: 'row-name', text: STR.merchant.stim }),
      h('span', { class: 'row-extra', text: STR.merchant.stimNote }),
    ),
    h('div', { class: 'row-actions' }, priceTag(s.stock.stimPrice, 'scrip'), stim),
  );
  const bag = h('ul', { class: 'rows' });
  for (const it of s.items) {
    const sell = itemActionButtons({ ui, intents, s }, it, `m:${it.id}`).filter((b) =>
      b.dataset.key?.endsWith(':sell'),
    );
    bag.append(itemRow(it, sell));
  }
  return [
    section(STR.merchant.stock, stimRow, stockList(c, 'merchant', s.stock.merchant)),
    section(STR.merchant.sellBag, bag),
  ];
}
