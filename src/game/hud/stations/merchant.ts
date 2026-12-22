/** Merchant: stock with BUY, BUY STIM, bag SELL, plus Outpost II restock tiers, consumables & repair. */
import { h } from '../dom';
import { itemActionButtons } from '../itemActions';
import { STR } from '../strings';
import { canAfford, itemRow, priceTag, type StationCtx, section, stockList } from './common';

interface FoundryConsumableSpec {
  readonly id: string;
  readonly name: string;
  readonly tier: 1 | 2 | 3;
  readonly cost: number;
  readonly maxStack: number;
}

const FOUNDRY_CONSUMABLES: readonly FoundryConsumableSpec[] = [
  { id: 'sodium_coolant_vial', name: 'Sodium Coolant Vial', tier: 1, cost: 25, maxStack: 4 },
  { id: 'slag_guard_stim', name: 'Slag-Guard Stim', tier: 1, cost: 30, maxStack: 3 },
  { id: 'ferro_traction_cleats', name: 'Ferro-Traction Cleats', tier: 2, cost: 55, maxStack: 3 },
  { id: 'cryo_sodium_canister', name: 'Cryo-Sodium Canister', tier: 2, cost: 60, maxStack: 3 },
  { id: 'amber_condenser_cell', name: 'Amber Condenser Cell', tier: 3, cost: 95, maxStack: 2 },
  { id: 'crucible_overplate_charge', name: 'Crucible Overplate Charge', tier: 3, cost: 110, maxStack: 2 },
];

function buildOutpost2MerchantSections(c: StationCtx): HTMLElement[] {
  const { s, ui, intents } = c;
  const o2 = s.outpost2;
  const restockTier = o2?.restockTier ?? 1;
  const restockCost = o2?.restockCostScrip ?? (restockTier === 1 ? 120 : restockTier === 2 ? 260 : 0);
  const standingTier = o2?.standingTier ?? 1;
  const standingPts = o2?.standingPoints ?? 0;
  const repairCost = o2?.repairCostScrip ?? 0;
  const invMap = o2?.consumableInventory ?? {};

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
        text: `Standing Tier ${standingTier} (${standingPts} pts) · Higher tiers unlock consumables & heat-shield ratings`,
      }),
    ),
    h('div', { class: 'row-actions' }, restockTier < 3 ? priceTag(restockCost, 'scrip') : null, upgradeBtn),
  );

  const consRows = h('ul', { class: 'rows', 'data-testid': 'outpost2-consumables-list' });
  for (const item of FOUNDRY_CONSUMABLES) {
    const unlocked = restockTier >= item.tier || Boolean(o2?.unlockedConsumableIds.includes(item.id));
    const qty = invMap[item.id] ?? 0;
    const atCap = qty >= item.maxStack;
    const canBuy = unlocked && !atCap && canAfford(s, { price: item.cost, currency: 'scrip' });
    const btn = ui.button(
      unlocked ? (atCap ? 'FULL' : STR.actions.buy) : `TIER ${item.tier}`,
      () => intents.command({ type: 'outpost2_buy_consumable', itemId: item.id }),
      {
        key: `outpost2:buy:${item.id}`,
        testid: `outpost2-buy-${item.id}`,
        disabled: !canBuy,
        label: `Buy ${item.name}`,
      },
    );
    consRows.append(
      h(
        'li',
        { class: 'row' },
        h(
          'div',
          { class: 'row-main' },
          h('span', { class: 'row-name', text: item.name }),
          h('span', { class: 'row-extra', text: `Tier ${item.tier} · You hold ${qty}/${item.maxStack}` }),
        ),
        h('div', { class: 'row-actions' }, priceTag(item.cost, 'scrip'), btn),
      ),
    );
  }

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
            : 'Chassis and heat-shield at full tolerance.',
      }),
    ),
    h('div', { class: 'row-actions' }, repairCost > 0 ? priceTag(repairCost, 'scrip') : null, repairBtn),
  );

  const supplySec = section(STR.outpost2.sectionSupply, tierRow, consRows);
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
