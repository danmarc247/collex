/** Merchant: stock with BUY, BUY STIM, bag SELL, plus Outpost II restock tiers & repair. */
import { h } from '../dom';
import { itemActionButtons } from '../itemActions';
import { STR } from '../strings';
import { canAfford, itemRow, priceTag, type StationCtx, section, stockList } from './common';

/** What each restock tier gives; a test compares it with the rules of the simulation. */
export const RESTOCK_TIER_EFFECTS = {
  1: 'Full repair price, heat shield up to MK-I',
  2: 'Repairs 15% cheaper, heat shield up to MK-II',
  3: 'Repairs 30% cheaper, heat shield up to MK-III',
} as const;

function buildOutpost2MerchantSections(c: StationCtx): HTMLElement[] {
  const { s, ui, intents } = c;
  const o2 = s.outpost2;
  const restockTier = o2?.restockTier ?? 1;
  const restockCost = o2?.restockCostScrip ?? (restockTier === 1 ? 120 : restockTier === 2 ? 260 : 0);
  const standingTier = o2?.standingTier ?? 1;
  const standingPts = o2?.standingPoints ?? 0;
  const repairCost = o2?.repairCostScrip ?? 0;

  const upgradeBtn =
    restockTier < 3
      ? ui.button(
          `UPGRADE TIER ${restockTier + 1}`,
          () => intents.command({ type: 'outpost2_upgrade_restock' }),
          {
            key: 'outpost2:upgrade-restock',
            testid: 'outpost2-upgrade-restock',
            disabled: !canAfford(s, { price: restockCost, currency: 'scrip' }),
          },
        )
      : ui.button('MAX TIER III', () => {}, {
          key: 'outpost2:upgrade-restock',
          testid: 'outpost2-upgrade-restock',
          disabled: true,
        });

  const tierRow = h(
    'div',
    { class: 'row', 'data-testid': 'outpost2-restock-row' },
    h(
      'div',
      { class: 'row-main' },
      h('span', { class: 'row-name', text: `RESTOCK TIER ${restockTier} / 3` }),
      h('span', {
        class: 'row-extra',
        text: `${RESTOCK_TIER_EFFECTS[restockTier]} · Standing Tier ${standingTier} (${standingPts} pts)`,
      }),
      restockTier < 3
        ? h('span', {
            class: 'row-extra',
            'data-testid': 'outpost2-next-tier',
            text: `Tier ${restockTier + 1}: ${RESTOCK_TIER_EFFECTS[(restockTier + 1) as 2 | 3]}`,
          })
        : null,
    ),
    h('div', { class: 'row-actions' }, restockTier < 3 ? priceTag(restockCost, 'scrip') : null, upgradeBtn),
  );

  const repairBtn = ui.button(
    repairCost > 0 ? 'REPAIR' : 'NOMINAL',
    () => intents.command({ type: 'outpost2_repair' }),
    {
      key: 'outpost2:repair',
      testid: 'outpost2-repair',
      disabled: repairCost <= 0 || !canAfford(s, { price: repairCost, currency: 'scrip' }),
    },
  );
  const repairRow = h(
    'div',
    { class: 'row', 'data-testid': 'outpost2-repair-row' },
    h(
      'div',
      { class: 'row-main' },
      h('span', { class: 'row-name', text: 'CHASSIS & HEAT-SHIELD SERVICE' }),
      h('span', {
        class: 'row-extra',
        text:
          repairCost > 0
            ? 'Restores integrity, ablative shield charge, and clears thermal load.'
            : 'Nothing to repair.',
      }),
    ),
    h('div', { class: 'row-actions' }, repairCost > 0 ? priceTag(repairCost, 'scrip') : null, repairBtn),
  );

  const supplySec = section(STR.outpost2.sectionSupply, tierRow);
  supplySec.setAttribute('data-testid', 'outpost2-merchant-services');
  return [supplySec, section(STR.outpost2.sectionRepair, repairRow)];
}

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
  const sections: HTMLElement[] = [];
  if (s.depth === 1 || s.outpost2) {
    sections.push(...buildOutpost2MerchantSections(c));
  }
  sections.push(
    section(STR.merchant.stock, stimRow, stockList(c, 'merchant', s.stock.merchant)),
    section(STR.merchant.sellBag, bag),
  );
  if (s.stock.buyback?.length) {
    const sales = h('ul', { class: 'rows' });
    for (const entry of s.stock.buyback) {
      const id = entry.item.id;
      const button = ui.button(
        `BUY BACK ${entry.price}`,
        () => intents.command({ type: 'buyback', itemId: id }),
        {
          key: `buyback:${id}`,
          testid: `buyback-${id}`,
          cls: 'btn-small',
          disabled: !canAfford(s, entry),
        },
      );
      sales.append(itemRow(entry.item, [button]));
    }
    sections.push(section('BUYBACK · SCRIP', sales));
  }
  return sections;
}
