/** The services of Outpost IV: the shop at the merchant, the vault's recipes and calibration at the bench. */
import {
  type CurrencyCost,
  calculateOutpostServiceCalibrationCost,
  canAffordServiceCost,
} from '../../../sim/economy';
import { isCalibratableItem } from '../../../sim/economy/outpost';
import type { Item } from '../../../sim/items';
import type { Outpost4Services } from '../../contracts/outpost4';
import { h } from '../dom';
import { fmtNum, STAT_LABELS, STR } from '../strings';
import { itemRow, priceTag, type StationCtx, section } from './common';

const T = STR.outpost4;
type Recipe = Outpost4Services['recipes'][number];

const CURRENCIES = ['scrip', 'tape', 'redactions'] as const;
const FREE: CurrencyCost = { scrip: 0, tape: 0, redactions: 0 };

const tags = (cost: CurrencyCost) => CURRENCIES.filter((c) => cost[c] > 0).map((c) => priceTag(cost[c], c));

const costText = (cost: CurrencyCost) =>
  CURRENCIES.filter((c) => cost[c] > 0)
    .map((c) => `${cost[c]} ${STR.costs[c]}`)
    .join(', ');

function row(name: string, note: string, actions: HTMLElement[], tag: 'div' | 'li' = 'li'): HTMLElement {
  return h(
    tag,
    { class: 'row' },
    h(
      'div',
      { class: 'row-main' },
      h('span', { class: 'row-name', text: name }),
      h('span', { class: 'row-extra', text: note }),
    ),
    h('div', { class: 'row-actions' }, ...actions),
  );
}

/** Why a service is closed, as its button says it. */
const closedBy = (o4: Outpost4Services, standing: number) =>
  o4.standingTier < standing ? T.needsStanding(standing) : T.needsLevel;

export function buildOutpost4Shop(c: StationCtx): HTMLElement[] {
  const o4 = c.s.outpost4;
  if (!o4) return [];
  const { ui, intents, s } = c;
  const pay = (cost: CurrencyCost) => canAffordServiceCost(s.currencies, cost);
  const restock = ui.button(T.restock, () => intents.command({ type: 'outpost4_restock' }), {
    key: 'outpost4:restock',
    testid: 'outpost4-restock',
    disabled: !pay({ ...FREE, scrip: o4.restockPrice }),
    label: `${T.restock}, ${o4.restockPrice} ${STR.costs.scrip}`,
  });
  const standing = row(
    T.standing(o4.standingTier),
    T.points(o4.standingPoints, o4.nextStandingAt),
    [priceTag(o4.restockPrice, 'scrip'), restock],
    'div',
  );
  const list = h('ul', { class: 'rows', 'aria-label': T.shop });
  for (const offer of o4.offers) {
    const open = offer.unlocked && !offer.sold;
    const text = offer.sold ? T.sold : offer.unlocked ? STR.actions.buy : closedBy(o4, offer.minStandingTier);
    const buy = ui.button(text, () => intents.command({ type: 'outpost4_buy', offerIndex: offer.index }), {
      key: `outpost4:buy:${offer.index}`,
      testid: `outpost4-buy-${offer.index}`,
      disabled: !open || !pay({ ...FREE, [offer.currency]: offer.price }),
      label: `${text} ${offer.item.name}`,
    });
    list.append(itemRow(offer.item, [priceTag(offer.price, offer.currency), buy]));
  }
  return [section(T.shop, standing, list)];
}

export function buildOutpost4Bench(c: StationCtx): HTMLElement[] {
  const o4 = c.s.outpost4;
  if (!o4) return [];
  const { ui, intents, s } = c;
  const pay = (cost: CurrencyCost) => canAffordServiceCost(s.currencies, cost);
  const gear = [...s.items, ...Object.values(s.equipped)].filter(
    (i): i is Item => i !== null && !i.locked && isCalibratableItem(i),
  );
  const recipe = (id: Recipe['id']) => o4.recipes.find((r) => r.id === id);

  const presses = h('ul', { class: 'rows' });
  for (const id of ['bleach_mint_redaction', 'bleach_declassify_redaction'] as const) {
    const r = recipe(id);
    if (!r) continue;
    const go = ui.button(
      r.unlocked ? T.convert : closedBy(o4, r.minStandingTier),
      () => intents.command({ type: 'outpost4_craft', request: { recipeId: id } }),
      {
        key: `outpost4:craft:${id}`,
        testid: `outpost4-craft-${id}`,
        disabled: !r.unlocked || !pay(r.baseCost),
        label: r.label,
      },
    );
    presses.append(row(r.label, r.description, [...tags(r.baseCost), go]));
  }

  const scrub = recipe('bleach_affix_scrub');
  const scrubs = h('ul', { class: 'rows' });
  const ascend = recipe('bleach_frame_ascend');
  const ascends = h('ul', { class: 'rows' });
  const pips = h('ul', { class: 'rows' });
  for (const item of gear) {
    if (scrub && item.affixes.length > 0) {
      const buttons = item.affixes.map((a, affixIndex) =>
        ui.button(
          `${STAT_LABELS[a.stat]} ${fmtNum(a.value)}`,
          () =>
            intents.command({
              type: 'outpost4_craft',
              request: { recipeId: scrub.id as 'bleach_affix_scrub', itemId: item.id, affixIndex },
            }),
          {
            key: `outpost4:scrub:${item.id}:${affixIndex}`,
            testid: `outpost4-scrub-${item.id}-${affixIndex}`,
            cls: 'btn-small',
            disabled: !scrub.unlocked || !pay(scrub.baseCost),
            label: `${scrub.label}: ${item.name}, ${STAT_LABELS[a.stat]} (${costText(scrub.baseCost)})`,
          },
        ),
      );
      scrubs.append(itemRow(item, buttons));
    }
    if (ascend && (item.tier === 3 || item.tier === 4)) {
      const go = ui.button(
        ascend.unlocked ? T.ascend : closedBy(o4, ascend.minStandingTier),
        () =>
          intents.command({
            type: 'outpost4_craft',
            request: { recipeId: ascend.id as 'bleach_frame_ascend', itemId: item.id },
          }),
        {
          key: `outpost4:ascend:${item.id}`,
          testid: `outpost4-ascend-${item.id}`,
          disabled: !ascend.unlocked || !pay(ascend.baseCost),
          label: `${ascend.label}: ${item.name} (${costText(ascend.baseCost)})`,
        },
      );
      ascends.append(itemRow(item, [go]));
    }
    const full = item.calibration >= o4.maxCalibration;
    const cost = full
      ? FREE
      : calculateOutpostServiceCalibrationCost('hub_bleach', item.calibration, 1, item.level, item.tier);
    const text = full
      ? T.calibrationFull(o4.maxCalibration)
      : `${STR.actions.calibrate} +${item.calibration + 1}`;
    const go = ui.button(text, () => intents.command({ type: 'outpost4_calibrate', itemId: item.id }), {
      key: `outpost4:calibrate:${item.id}`,
      testid: `outpost4-calibrate-${item.id}`,
      disabled: full || !pay(cost),
      label: `${text}: ${item.name}`,
    });
    pips.append(itemRow(item, [...tags(cost), go]));
  }

  const priced = (r: Recipe) => row(r.label, r.description, tags(r.baseCost), 'div');
  const out = [section(T.vault, presses)];
  if (scrub && scrubs.childElementCount > 0) out.push(section(T.scrub, priced(scrub), scrubs));
  if (ascend && ascends.childElementCount > 0) out.push(section(T.ascension, priced(ascend), ascends));
  if (gear.length > 0) out.push(section(T.calibration(o4.maxCalibration), pips));
  return out;
}

/** Changes whenever the panels have to be drawn again. */
export function outpost4Signature(o4: Outpost4Services | null | undefined): string {
  if (!o4) return '';
  const offers = o4.offers.map((o) => `${o.offerId}${o.sold ? 's' : ''}${o.unlocked ? 'u' : ''}${o.price}`);
  const recipes = o4.recipes.map((r) => (r.unlocked ? 1 : 0));
  return [o4.standingPoints, o4.restockPrice, ...recipes, ...offers].join('.');
}
