/** The two consumables of the Outpost II counter. They work on their own, so each row says when. */
import {
  CLEATS,
  CLEATS_ID,
  COOLANT,
  COOLANT_ID,
  OUTPOST2_CONSUMABLES,
} from '../../../sim/systems/foundry/consumables';
import { h } from '../dom';
import { offer } from '../prices';
import { STR } from '../strings';
import { offerButton, priceTag, refusalLine, type StationCtx, section } from './common';

const EFFECT: Readonly<Record<string, string>> = {
  [COOLANT_ID]: `Breaks by itself when you would overheat: ${COOLANT.heat} heat gone, no burn.`,
  [CLEATS_ID]: `Strap on by themselves on slick ground: ${Math.round(CLEATS.slipCut * 100)}% less drift for ${CLEATS.steps / 60} seconds.`,
};

export function buildFieldSupplies(c: StationCtx): HTMLElement {
  const { s, intents } = c;
  const tier = s.outpost2?.restockTier ?? 1;
  const rows = OUTPOST2_CONSUMABLES.map((item) => {
    const have = s.outpost2?.consumableInventory[item.id] ?? 0;
    const blocked =
      tier < item.tier ? STR.outpost2.needsTier(item.tier) : have >= item.maxStack ? STR.outpost2.full : null;
    const price = offer(s, { scrip: item.creditCost }, blocked);
    return h(
      'li',
      { class: 'row' },
      h(
        'div',
        { class: 'row-main' },
        h('span', { class: 'row-name', text: item.name }),
        h('span', { class: 'row-extra', text: EFFECT[item.id] ?? '' }),
        h('span', { class: 'row-extra', text: STR.outpost2.held(have, item.maxStack) }),
        refusalLine(price),
      ),
      h(
        'div',
        { class: 'row-actions' },
        priceTag(item.creditCost, 'scrip'),
        offerButton(
          c,
          STR.actions.buy,
          price,
          () => intents.command({ type: 'outpost2_buy_consumable', itemId: item.id }),
          {
            key: `outpost2:buy:${item.id}`,
            testid: `outpost2-buy-${item.id}`,
            label: `Buy ${item.name}`,
          },
        ),
      ),
    );
  });
  return section(
    STR.outpost2.sectionSupplies,
    h('ul', { class: 'rows', 'data-testid': 'outpost2-field-supplies' }, ...rows),
  );
}
