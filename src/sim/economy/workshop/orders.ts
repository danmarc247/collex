/** What each order does to a copy of the item. A string is the reason why it cannot be done. */
import {
  AFFIX_BY_ID,
  type Affix,
  affixCap,
  BASE_BY_ID,
  craftSlotsLeft,
  flexibleAffixes,
  freezeReturns,
  type Item,
  isLegalAffix,
  isShielded,
  peakCap,
  REJECTS_BEFORE_CHOICE,
  recomputeValue,
  rerollProgress,
  type StoredAffix,
  scaledBaseStats,
  settleWorkshop,
} from '../../items';
import type { CurrencyCost } from '../outpostServices/ids';
import { extractCost, FREE, imprintCost, overclockCost, paidRollCost, protectCost } from './prices';
import { overclockFor, rerollOffers, rerollPool } from './rolls';
import type { WorkshopOrder, WorkshopRefusal } from './types';

export interface Outcome {
  cost: CurrencyCost;
  /** Null: the item is gone. */
  after: Item | null;
  stored: StoredAffix | undefined;
}
type Result = Outcome | WorkshopRefusal;
type Order<Op extends WorkshopOrder['op']> = Extract<WorkshopOrder, { op: Op }>;

const work = (item: Item) => {
  item.workshop ??= {};
  return item.workshop;
};

/** The old affix takes its reroll progress with it, also when the new one is of the same kind. */
function replaceAffix(item: Item, index: number, affix: Affix): void {
  const old = item.affixes[index]?.id;
  const rerolls = item.workshop?.rerolls;
  if (rerolls) work(item).rerolls = rerolls.filter((p) => p.affix !== old);
  item.affixes[index] = affix;
  settleWorkshop(item);
}

/** Why no bench may change this affix, or null. */
export function changeRefusal(item: Item, index: number): WorkshopRefusal | null {
  if (!item.affixes[index]) return 'invalid_affix';
  if (!flexibleAffixes(item).includes(index)) return 'affix_fixed';
  return isShielded(item, index) ? 'affix_protected' : null;
}

/** Any ordinary affix can be taken out; the donor is destroyed for it. Paradox affixes cannot. */
function extract(
  item: Item,
  order: Order<'extract'>,
  stored: StoredAffix | undefined,
  worn: boolean,
): Result {
  const affix = item.affixes[order.affix];
  if (worn) return 'item_worn';
  if (item.sockets?.lens || item.sockets?.cue) return 'gem_inside';
  if (!affix) return 'invalid_affix';
  if (affix.paradox || !AFFIX_BY_ID.has(affix.id)) return 'affix_fixed';
  if (stored && !order.replace) return 'store_full';
  const kind = item.kind as StoredAffix['kind'];
  return {
    cost: extractCost(item),
    after: null,
    stored: { id: affix.id, value: affix.value, kind, level: item.level },
  };
}

/** The value the stored affix has on an item of this level. A peak roll stays one. */
function valueOn(item: Item, stored: StoredAffix): number {
  const def = AFFIX_BY_ID.get(stored.id);
  if (!def) return 0;
  const peak = stored.value > affixCap(def, stored.level);
  return Math.min(stored.value, peak ? peakCap(def, item.level) : affixCap(def, item.level));
}

function imprint(item: Item, order: Order<'imprint'>, stored: StoredAffix | undefined): Result {
  const def = stored && AFFIX_BY_ID.get(stored.id);
  if (!def) return 'store_empty';
  if (stored.kind !== item.kind) return 'wrong_kind';
  if (!isLegalAffix(item, stored.id)) return 'affix_not_legal';
  if (craftSlotsLeft(item) === 0) return 'no_craft_slot';
  const affix: Affix = { id: def.id, stat: def.stat, value: valueOn(item, stored), paradox: false };
  const at = item.affixes.findIndex((a) => a.id === affix.id);
  const cost = imprintCost(item);
  if (item.tier === 1) {
    if (at >= 0) return 'duplicate_affix';
    if (item.affixes.length > 0) return 'no_craft_slot';
    freezeReturns(item);
    item.tier = 2;
    const base = BASE_BY_ID.get(item.base);
    if (base) item.stats = scaledBaseStats(base, item.level, 2);
    item.affixes.push(affix);
    recomputeValue(item);
  } else {
    const refusal = changeRefusal(item, order.affix);
    if (refusal) return refusal;
    if (at >= 0 && at !== order.affix) return 'duplicate_affix';
    if (at >= 0 && (item.affixes[at]?.value ?? 0) >= affix.value) return 'not_better';
    replaceAffix(item, order.affix, affix);
  }
  work(item).imprints = (item.workshop?.imprints ?? 0) + 1;
  return { cost, after: item, stored: undefined };
}

function protect(item: Item, order: Order<'protect'>, stored: StoredAffix | undefined): Result {
  const refusal = changeRefusal(item, order.affix);
  if (refusal) return refusal;
  work(item).shielded = item.affixes[order.affix]?.id as string;
  return { cost: protectCost(item), after: item, stored };
}

function overclock(item: Item, stored: StoredAffix | undefined): Result {
  if (item.tier === 1 || item.tier >= 5) return 'affix_fixed';
  if (item.overclock) return 'already_overclocked';
  const at = flexibleAffixes(item).findLast((i) => !isShielded(item, i));
  if (at === undefined) return 'affix_fixed';
  freezeReturns(item);
  item.overclock = overclockFor(item);
  item.affixes.splice(at, 1);
  settleWorkshop(item);
  recomputeValue(item);
  return { cost: overclockCost(), after: item, stored };
}

/** Pays for one roll. What it brought is `rerollOffers`; the old affix stays until the roll is taken. */
function reroll(item: Item, order: Order<'reroll'>, stored: StoredAffix | undefined): Result {
  const refusal = changeRefusal(item, order.affix);
  if (refusal) return refusal;
  const progress = rerollProgress(item, order.affix);
  if (progress?.open || (progress?.rejected ?? 0) >= REJECTS_BEFORE_CHOICE) return 'answer_first';
  if (rerollPool(item).length === 0) return 'no_alternative';
  const w = work(item);
  w.rolls = (w.rolls ?? 0) + 1;
  if (progress) Object.assign(progress, { roll: w.rolls, open: true });
  else {
    const affix = item.affixes[order.affix]?.id as string;
    w.rerolls = [...(w.rerolls ?? []), { affix, rejected: 0, roll: w.rolls, open: true }];
  }
  return { cost: paidRollCost(item), after: item, stored };
}

function answer(item: Item, order: Order<'take' | 'keep'>, stored: StoredAffix | undefined): Result {
  const refusal = changeRefusal(item, order.affix);
  if (refusal) return refusal;
  if (order.op === 'take') {
    const offer = rerollOffers(item, order.affix)[order.choice];
    if (!offer) return 'nothing_open';
    replaceAffix(item, order.affix, offer);
  } else {
    const progress = rerollProgress(item, order.affix);
    if (!progress?.open) return 'nothing_open';
    progress.open = false;
    progress.rejected += 1;
  }
  return { cost: FREE, after: item, stored };
}

/** Works on `item` in place: hand it a copy. */
export function carryOut(
  item: Item,
  order: WorkshopOrder,
  stored: StoredAffix | undefined,
  worn: boolean,
): Result {
  switch (order.op) {
    case 'extract':
      return extract(item, order, stored, worn);
    case 'imprint':
      return imprint(item, order, stored);
    case 'protect':
      return protect(item, order, stored);
    case 'overclock':
      return overclock(item, stored);
    case 'reroll':
      return reroll(item, order, stored);
    case 'take':
    case 'keep':
      return answer(item, order, stored);
  }
}
