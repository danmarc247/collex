/** Merchant: stock with BUY, BUY STIM, bag SELL, plus Outpost II restock tiers & repair. */
import { h } from '../dom';
import { itemActionButtons } from '../itemActions';
import { buyOffer, offer, stimOffer } from '../prices';
import { STR } from '../strings';
import { itemRow, offerButton, priceTag, refusalLine, type StationCtx, section, stockList } from './common';
import { buildFieldSupplies } from './fieldSupplies';
import { buildOutpostShop } from './outpostShop';

/** What each restock tier gives; a test compares it with the rules of the simulation. */
export const RESTOCK_TIER_EFFECTS = {
  1: 'Full repair price, heat shield up to MK-I',
  2: 'Repairs 15% cheaper, heat shield up to MK-II, traction cleats',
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

  const upgrade = offer(s, restockTier < 3 ? { scrip: restockCost } : {});
  const upgradeBtn =
    restockTier < 3
      ? offerButton(
          c,
          `UPGRADE TIER ${restockTier + 1}`,
          upgrade,
          () => intents.command({ type: 'outpost2_upgrade_restock' }),
          {
            key: 'outpost2:upgrade-restock',
            testid: 'outpost2-upgrade-restock',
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
      refusalLine(upgrade),
    ),
    h('div', { class: 'row-actions' }, restockTier < 3 ? priceTag(restockCost, 'scrip') : null, upgradeBtn),
  );

  const repair = offer(s, { scrip: repairCost });
  const repairBtn = ui.button(
    repairCost > 0 ? 'REPAIR' : 'NOMINAL',
    () => intents.command({ type: 'outpost2_repair' }),
    {
      key: 'outpost2:repair',
      testid: 'outpost2-repair',
      disabled: repairCost <= 0 || repair.blocked !== null,
      title: repair.blocked ?? undefined,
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
      refusalLine(repair),
    ),
    h('div', { class: 'row-actions' }, repairCost > 0 ? priceTag(repairCost, 'scrip') : null, repairBtn),
  );

  const supplySec = section(STR.outpost2.sectionSupply, tierRow);
  supplySec.setAttribute('data-testid', 'outpost2-merchant-services');
  return [supplySec, buildFieldSupplies(c), section(STR.outpost2.sectionRepair, repairRow)];
}

export function buildMerchant(c: StationCtx): HTMLElement[] {
  const { s, ui, intents } = c;
  const stimPrice = stimOffer(s);
  const stim = offerButton(
    c,
    STR.actions.buyStim,
    stimPrice,
    () => intents.command({ type: 'buy', station: 'merchant', index: -1 }),
    {
      key: 'buy:merchant:stim',
      testid: 'buy-stim',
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
      refusalLine(stimPrice),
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
  sections.push(...buildOutpostShop(c));
  sections.push(
    section(STR.merchant.stock, stimRow, stockList(c, 'merchant', s.stock.merchant)),
    section(STR.merchant.sellBag, bag),
  );
  if (s.stock.buyback?.length) {
    const sales = h('ul', { class: 'rows' });
    for (const entry of s.stock.buyback) {
      const id = entry.item.id;
      const price = buyOffer(s, entry.price, 'scrip');
      const button = offerButton(
        c,
        `BUY BACK ${entry.price}`,
        price,
        () => intents.command({ type: 'buyback', itemId: id }),
        {
          key: `buyback:${id}`,
          testid: `buyback-${id}`,
          cls: 'btn-small',
          label: `Buy back ${entry.item.name}`,
        },
      );
      sales.append(itemRow(entry.item, [button], refusalLine(price) ?? undefined));
    }
    sections.push(section('BUYBACK · SCRIP', sales));
  }
  return sections;
}
