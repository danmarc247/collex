/** The preview card: cost, gain and loss of one order, the effect on the build, then the buttons. */
import {
  DECLASSIFY_GAIN,
  overclockFor,
  previewWorkshop,
  redactionPriceFor,
  rerollOffers,
  rerollPool,
  type WorkshopOrder,
  type WorkshopPreview,
} from '../../../../sim/economy';
import {
  AFFIX_BY_ID,
  affixText,
  craftSlotsLeft,
  type Item,
  OVERCLOCKS,
  REJECTS_BEFORE_CHOICE,
  rerollProgress,
  type StoredAffix,
  scrapValue,
} from '../../../../sim/items';
import { workshop as T, workshopRefusals } from '../../../contracts/strings/workshop';
import { fmtSigned1 } from '../../character/characterMath';
import { h } from '../../dom';
import { compareItem } from '../../inventory/comparison';
import { offer } from '../../prices';
import { fmtDelta, STAT_LABELS } from '../../strings';
import { offerButton, priceTags, refusalLine, type StationCtx } from '../common';
import { orderFor, previewOf, viewOf, type WorkshopPick } from './pick';

export interface CardActions {
  confirm(order: WorkshopOrder, preview: WorkshopPreview): void;
  cancel(): void;
  choose(choice: number): void;
  replace(): void;
}

interface Lines {
  gain: string[];
  loss: string[];
}

export function storedText({ id, value }: StoredAffix): string {
  const def = AFFIX_BY_ID.get(id);
  return def ? affixText({ id, value, stat: def.stat, paradox: false }) : id;
}

/** What the order brings and what it takes, in words. */
export function orderLines(
  s: StationCtx['s'],
  order: WorkshopOrder,
  item: Item,
  preview: WorkshopPreview,
): Lines {
  const stored = s.workshop?.stored;
  const affix = 'affix' in order ? item.affixes[order.affix] : undefined;
  const module = affix ? affixText(affix) : '';
  switch (order.op) {
    case 'extract':
      return {
        gain: [T.gains.extract(module)],
        loss: [T.losses.item(item.name), ...(stored ? [T.losses.store(storedText(stored))] : [])],
      };
    case 'imprint': {
      const after = preview.after?.affixes.find((a) => a.id === stored?.id);
      return {
        gain: after ? [T.gains.imprint(affixText(after), item.name)] : [],
        loss: [
          ...(item.tier > 1 && module ? [T.losses.module(module)] : []),
          T.losses.slots(craftSlotsLeft(item) - 1),
        ],
      };
    }
    case 'protect': {
      const old = item.affixes.find((a) => a.id === item.workshop?.shielded);
      return {
        gain: [T.gains.protect(module)],
        loss: [old ? T.losses.unprotected(affixText(old)) : T.losses.fixed],
      };
    }
    case 'overclock': {
      const def = OVERCLOCKS[overclockFor(item)];
      const removed = item.affixes.find(
        (a) => preview.after && !preview.after.affixes.some((next) => next.id === a.id),
      );
      const cue = s.stock.supervisor[0]?.price ?? redactionPriceFor(item.level);
      return {
        gain: [T.gains.overclock(def.name, def.text)],
        loss: [
          ...(removed ? [T.losses.module(affixText(removed))] : []),
          def.down.text,
          T.losses.key(cue, DECLASSIFY_GAIN.scrip, DECLASSIFY_GAIN.tape),
        ],
      };
    }
    case 'reroll':
      return { gain: [T.gains.reroll(rerollPool(item).length)], loss: [T.losses.paidRoll] };
    case 'take': {
      const next = rerollOffers(item, order.affix)[order.choice];
      return { gain: next ? [affixText(next)] : [], loss: [T.losses.module(module)] };
    }
    case 'keep':
      return { gain: [], loss: [] };
  }
}

const line = (tag: string, kind: string, ...content: (Node | string)[]) =>
  h(
    'div',
    { class: `ws-line is-${kind}`, 'data-ws': kind },
    h('span', { class: 'ws-tag', text: tag }),
    h('span', { class: 'ws-text' }, ...content),
  );

/** What the finished item does to the build: against the same item when worn, else against the worn one. */
function buildEffect(c: StationCtx, after: Item): HTMLElement | null {
  const comparison = compareItem(c.s, after);
  if (!comparison) return null;
  const parts = [
    ...comparison.values
      .filter((v) => Math.abs(v.delta) >= 0.05)
      .map((v) => `${v.label} ${v.afterText} (${fmtSigned1(v.delta)})`),
    // The armour of the build is a value above already.
    ...comparison.stats
      .filter(({ stat }) => stat !== 'armor')
      .map(({ stat, delta }) => `${STAT_LABELS[stat]} ${fmtDelta(delta)}`),
  ];
  return parts.length > 0 ? line(T.whenWorn, 'build', parts.join(' · ')) : null;
}

function rollChoices(c: StationCtx, pick: WorkshopPick, item: Item, affix: number, on: CardActions) {
  const offers = rerollOffers(item, affix);
  if (offers.length < 2) return null;
  const list = h('ul', { class: 'rows', 'aria-label': T.choose(offers.length) });
  offers.forEach((a, i) => {
    const chosen = i === pick.choice;
    const text = affixText(a);
    const button = c.ui.button(chosen ? `✓ ${text}` : text, () => on.choose(i), {
      key: `ws:choice:${i}`,
      testid: `workshop-choice-${i}`,
      cls: `btn-pick${chosen ? ' btn-on' : ''}`,
      sound: 'tab',
    });
    button.setAttribute('aria-pressed', String(chosen));
    list.append(h('li', { class: 'row' }, button));
  });
  return list;
}

export function buildCard(
  c: StationCtx,
  pick: WorkshopPick,
  item: Item,
  affix: number,
  on: CardActions,
): HTMLElement {
  const { s, ui } = c;
  const order = orderFor(pick, item, affix);
  const preview = previewOf(s, pick, item, affix);
  const box = h('section', { class: 'st-section ws-card', 'data-testid': 'workshop-preview' });
  const cancel = ui.button(T.cancel, on.cancel, {
    key: 'ws:cancel',
    testid: 'workshop-cancel',
    sound: 'close',
  });
  const stored = s.workshop?.stored;
  if (preview.refusal === 'store_full' && stored) {
    box.append(
      h('p', { class: 'ws-text', text: T.replaceStore(storedText(stored)) }),
      h(
        'div',
        { class: 'ws-buttons' },
        cancel,
        ui.button(T.replace, on.replace, { key: 'ws:replace', testid: 'workshop-replace' }),
      ),
    );
    return box;
  }
  const open = order.op === 'take';
  const progress = rerollProgress(item, affix);
  const choices = rollChoices(c, pick, item, affix, on);
  const title = choices ? T.choose(choices.childElementCount) : open ? T.rolled : T.preview;
  box.append(h('h3', { text: title }));
  if (choices) box.append(choices);
  const { gain, loss } = orderLines(s, order, item, preview);
  const paid = priceTags(preview.cost);
  box.append(line(T.cost, 'cost', ...(paid.length > 0 ? paid : [T.free])));
  for (const text of gain) box.append(line(T.gain, 'gain', text));
  for (const text of loss) box.append(line(T.loss, 'loss', text));
  const changed = order.op === 'imprint' || order.op === 'overclock' || order.op === 'take';
  const effect = changed && preview.after ? buildEffect(c, preview.after) : null;
  if (effect) box.append(effect);
  if (order.op === 'imprint' && item.tier === 1)
    box.append(h('p', { class: 'row-extra', text: T.returnsFixed(item.value, scrapValue(item)) }));
  if (pick.op === 'reroll' && !choices)
    box.append(
      h('p', {
        class: 'row-extra',
        'data-testid': 'workshop-rejected',
        text: T.rejected(progress?.rejected ?? 0, REJECTS_BEFORE_CHOICE),
      }),
    );
  const refused =
    preview.refusal && preview.refusal !== 'insufficient_currencies'
      ? workshopRefusals[preview.refusal]
      : null;
  const o = offer(s, preview.cost, refused);
  const why = refusalLine(o);
  if (why) box.append(why);
  const second = progress?.open
    ? ui.button(
        T.keep,
        () => {
          const keep = { op: 'keep', itemId: item.id, affix } as const;
          on.confirm(keep, previewWorkshop(viewOf(s), keep));
        },
        { key: 'ws:keep', testid: 'workshop-keep' },
      )
    : cancel;
  const confirm = offerButton(c, open ? T.take : T.confirm, o, () => on.confirm(order, preview), {
    key: 'ws:confirm',
    testid: 'workshop-confirm',
    cls: 'ws-confirm',
  });
  box.append(h('div', { class: 'ws-buttons' }, second, confirm));
  return box;
}
