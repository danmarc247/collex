/** The workshop section of the Reforge Terminal: one order at a time, picked, previewed, confirmed. */
import './workshop.css';
import {
  affixText,
  type Item,
  isShielded,
  REJECTS_BEFORE_CHOICE,
  rerollProgress,
} from '../../../../sim/items';
import { workshop as T, workshopRefusals } from '../../../contracts/strings/workshop';
import { h } from '../../dom';
import { STR } from '../../strings';
import { type StationCtx, section } from '../common';
import { buildCard, storedText } from './card';
import {
  candidates,
  isPossible,
  isWorn,
  needsAffix,
  newPick,
  previewOf,
  WORKSHOP_OPS,
  type WorkshopOp,
  type WorkshopPick,
} from './pick';

/** Changes when the section has to be built again and the shared part of the panel does not say so. */
export const workshopSignature = ({ s, local }: Pick<StationCtx, 's' | 'local'>): string => {
  const locks = [...s.items, ...Object.values(s.equipped)].filter((i) => i?.locked).map((i) => i?.id);
  const stored = s.workshop?.stored;
  return `${s.workshop?.orders}.${stored?.id}.${stored?.value}.${locks}.${JSON.stringify(local.workshop)}`;
};

export function buildWorkshop(c: StationCtx): HTMLElement[] {
  const pick = c.local.workshop ?? newPick();
  /** Shows the next screen with the focus on a control that is on it, for keys and pad. */
  const go = (next: Partial<WorkshopPick>, focus: string): void => {
    c.local.workshop = { ...pick, sent: null, ...next };
    c.refresh();
    document.querySelector<HTMLElement>(`[data-testid=station-panel] [data-key="${focus}"]`)?.focus();
  };
  const stored = c.s.workshop?.stored;
  const box = section(
    T.title,
    tabs(c, pick, (op) => go(newPick(op), `ws:op:${op}`)),
    h('p', { class: 'muted', text: T.about[pick.op] }),
    h('p', {
      class: 'ws-store',
      'data-testid': 'workshop-store',
      text: stored ? T.stored(storedText(stored), STR.slots[stored.kind].toLowerCase()) : T.storeEmpty,
    }),
    result(c, pick),
  );
  box.dataset.testid = 'workshop';
  if (pick.op === 'imprint' && !stored) {
    box.append(h('p', { class: 'muted', 'data-testid': 'workshop-empty', text: T.extractFirst }));
    return [box];
  }
  const items = candidates(c.s, pick);
  const item = items.find((i) => i.id === pick.itemId && !i.locked);
  if (!item) return [box, itemList(c, pick, items, go)];
  const chosen = needsAffix(pick.op, item) ? pick.affix : -1;
  const out = [box, chosenItem(c, item, () => go({ itemId: null, affix: null }, `ws:item:${item.id}`))];
  if (chosen === null || (chosen >= 0 && !item.affixes[chosen])) return [...out, modules(c, pick, item, go)];
  const back = () =>
    chosen < 0
      ? go({ itemId: null, affix: null }, `ws:item:${item.id}`)
      : go({ affix: null, replace: false, choice: 0 }, `ws:affix:${chosen}`);
  const card = buildCard(c, pick, item, chosen, {
    cancel: back,
    choose: (choice) => go({ choice }, `ws:choice:${choice}`),
    replace: () => go({ replace: true }, 'ws:cancel'),
    confirm: (order, { token }) => {
      c.intents.command({ type: 'workshop', order, token });
      const sent = { op: order.op, orders: c.s.workshop?.orders ?? 0 };
      // A roll goes on with the same module; everything else is finished.
      const stay = order.op === 'reroll' || order.op === 'keep';
      if (stay) go({ sent, choice: 0 }, `ws:op:${pick.op}`);
      else go({ ...newPick(pick.op), sent }, `ws:op:${pick.op}`);
    },
  });
  return [...out, card];
}

function tabs(c: StationCtx, pick: WorkshopPick, choose: (op: WorkshopOp) => void): HTMLElement {
  const row = h('div', { class: 'ws-ops', role: 'group', 'aria-label': T.title });
  for (const op of WORKSHOP_OPS) {
    const on = op === pick.op;
    const button = c.ui.button(T.ops[op], () => choose(op), {
      key: `ws:op:${op}`,
      testid: `workshop-${op}`,
      cls: `btn-small${on ? ' btn-on' : ''}`,
      sound: 'tab',
    });
    button.setAttribute('aria-pressed', String(on));
    row.append(button);
  }
  return row;
}

/** Says that the last order was carried out; the count of orders proves it. */
function result(c: StationCtx, { sent }: WorkshopPick): HTMLElement {
  const done = sent && (c.s.workshop?.orders ?? 0) > sent.orders;
  return h('p', {
    class: 'ws-done',
    role: 'status',
    'data-testid': 'workshop-done',
    text: done ? T.done[sent.op] : '',
  });
}

type Go = (next: Partial<WorkshopPick>, focus: string) => void;

function itemList(c: StationCtx, pick: WorkshopPick, items: readonly Item[], go: Go): HTMLElement {
  if (items.length === 0)
    return h('p', { class: 'muted', 'data-testid': 'workshop-empty', text: T.noItems[pick.op] });
  const list = h('ul', { class: 'rows', 'data-testid': 'workshop-items' });
  for (const item of items) {
    const notes = [
      isWorn(c.s, item) && T.worn,
      item.locked && workshopRefusals.item_locked,
      pick.op === 'reroll' && item.workshop?.rerolls?.some((p) => p.open) && workshopRefusals.answer_first,
    ].filter(Boolean);
    const next = needsAffix(pick.op, item) ? { itemId: item.id, affix: null } : { itemId: item.id };
    const button = c.ui.button(item.name, () => go(next, 'ws:other'), {
      key: `ws:item:${item.id}`,
      cls: 'btn-pick',
      sound: 'tab',
      disabled: item.locked === true,
      label: [item.name, ...notes].join(', '),
    });
    list.append(
      h(
        'li',
        { class: 'row ws-row' },
        button,
        notes.length > 0 ? h('span', { class: 'row-extra', text: notes.join(' · ') }) : null,
      ),
    );
  }
  return section(T.pickItem, list);
}

function chosenItem(c: StationCtx, item: Item, other: () => void): HTMLElement {
  return h(
    'div',
    { class: 'row', 'data-testid': 'workshop-item' },
    h('span', { class: 'row-name', text: item.name }),
    c.ui.button(T.otherItem, other, { key: 'ws:other', cls: 'btn-small', sound: 'tab' }),
  );
}

function modules(c: StationCtx, pick: WorkshopPick, item: Item, go: Go): HTMLElement {
  const list = h('ul', { class: 'rows', 'data-testid': 'workshop-modules' });
  item.affixes.forEach((affix, i) => {
    const preview = previewOf(c.s, pick, item, i);
    const refusal = isPossible(preview) || !preview.refusal ? null : workshopRefusals[preview.refusal];
    const progress = rerollProgress(item, i);
    const notes = [
      refusal,
      !refusal && isShielded(item, i) && T.protectedTag,
      pick.op === 'reroll' && progress && T.rejected(progress.rejected, REJECTS_BEFORE_CHOICE),
    ].filter(Boolean);
    const button = c.ui.button(affixText(affix), () => go({ affix: i }, 'ws:cancel'), {
      key: `ws:affix:${i}`,
      testid: `workshop-affix-${i}`,
      cls: 'btn-pick',
      sound: 'tab',
      disabled: refusal !== null,
      label: [affixText(affix), ...notes].join(', '),
    });
    list.append(
      h(
        'li',
        { class: 'row ws-row' },
        button,
        notes.length > 0 ? h('span', { class: 'row-extra', text: notes.join(' · ') }) : null,
      ),
    );
  });
  return section(T.pickModule, list);
}
