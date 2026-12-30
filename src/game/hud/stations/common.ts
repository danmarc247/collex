/** Shared pieces of the station panels: context type, item rows, stock rows, greeting. */
import type { Item } from '../../../sim/items';
import type { StationKind } from '../../../sim/level';
import type { StockEntry } from '../../../sim/world/traits';
import { h } from '../dom';
import { currencyIcon } from '../icons';
import { itemIcon } from '../itemIcons';
import { tierBadge } from '../itemview';
import { buyOffer, type Cost, costText, emptyStockText, type Offer } from '../prices';
import type { HudIntents, HudState } from '../state';
import { STR, stationGreeting } from '../strings';
import type { ButtonOpts, Ui } from '../ui';
import type { WorkshopPick } from './workshop/pick';

/** Local selections of the panels (frame, gem, item to dub). */
export interface StationLocal {
  frameId: number | null;
  gemId: number | null;
  dubId: number | null;
  workshop?: WorkshopPick | undefined;
  /** Zone picked on the replay board; undefined shows the suggested one. */
  replayZoneId?: string | undefined;
  expandedStock?: boolean;
}

export interface StationCtx {
  ui: Ui;
  intents: HudIntents;
  s: HudState;
  local: StationLocal;
  /** Rebuild the panel after a local selection changed. */
  refresh(): void;
}

export function priceTag(price: number, currency: 'scrip' | 'tape' | 'redactions'): HTMLElement {
  return h(
    'span',
    { class: `price cur-${currency}`, title: STR.costs[currency] },
    currencyIcon(currency),
    h('span', { text: String(price) }),
    h('span', { class: 'price-name', text: STR.costs[currency] }),
  );
}

/** One price tag per currency of the cost. */
export function priceTags(cost: Cost): HTMLElement[] {
  return (['scrip', 'tape', 'redactions'] as const).flatMap((c) => (cost[c] ? [priceTag(cost[c], c)] : []));
}

/** Second line of a row: why its action is refused now; null when it works. */
export function refusalLine(o: Offer, prefix = ''): HTMLElement | null {
  return o.blocked
    ? h('span', { class: 'row-extra', 'data-refusal': '', text: `${prefix}${o.blocked}` })
    : null;
}

/** Button of an offer: disabled while refused, and read out with its price and the reason. */
export function offerButton(
  c: StationCtx,
  text: string,
  o: Offer,
  onClick: () => void,
  opts: ButtonOpts = {},
): HTMLButtonElement {
  const label = [opts.label ?? text, costText(o.cost), o.blocked].filter(Boolean).join(', ');
  return c.ui.button(text, onClick, {
    ...opts,
    label,
    title: o.blocked ?? undefined,
    disabled: o.blocked !== null,
  });
}

/** One item line: tier badge, name, up to two detail lines, buttons on the right. */
export function itemRow(item: Item, buttons: HTMLElement[], extra?: HTMLElement | string): HTMLElement {
  const row = h('li', { class: 'row', 'data-item-id': item.id });
  const main = h(
    'div',
    { class: 'row-main' },
    h('span', { class: 'row-name', text: item.name }),
    tierBadge(item),
  );
  if (extra) main.append(typeof extra === 'string' ? h('span', { class: 'row-extra', text: extra }) : extra);
  row.append(
    h('div', { class: 'row-lead' }, itemIcon(item, 24), main),
    h('div', { class: 'row-actions' }, ...buttons),
  );
  return row;
}

/** Stock list with BUY buttons: buy command for (station, index). An empty one says why. */
export function stockList(c: StationCtx, station: StationKind, entries: readonly StockEntry[]): HTMLElement {
  if (entries.length === 0)
    return h('p', {
      class: 'muted',
      'data-testid': `stock-empty-${station}`,
      text: emptyStockText(c.s, station),
    });
  const ul = h('ul', { class: 'rows', 'aria-label': 'stock' });
  entries.forEach((e, index) => {
    const o = buyOffer(c.s, e.price, e.currency);
    const buy = offerButton(c, STR.actions.buy, o, () => c.intents.command({ type: 'buy', station, index }), {
      key: `buy:${station}:${index}`,
      testid: `buy-${station}-${index}`,
      label: `${STR.actions.buy} ${e.item.name}`,
    });
    ul.append(itemRow(e.item, [priceTag(e.price, e.currency), buy], refusalLine(o) ?? undefined));
  });
  return ul;
}

/** Newest bark from this vendor, else the default greeting for the active hub depth. */
export function greetingFor(s: HudState, station: StationKind): string {
  const tags: readonly string[] = STR.speakerTags[station];
  let best: { id: number; line: string } | null = null;
  for (const b of s.barks) {
    if (!tags.includes(b.speaker.toLowerCase())) continue;
    if (!best || b.id > best.id) best = { id: b.id, line: b.line };
  }
  return best ? best.line : stationGreeting(station, s.depth);
}

export function section(title: string, ...children: (Node | null)[]): HTMLElement {
  const el = h('section', { class: 'st-section' }, h('h3', { text: title }));
  for (const c of children) if (c) el.append(c);
  return el;
}

export function stockPreview(c: StationCtx, station: StationKind, stock: readonly StockEntry[]) {
  const compact = !c.local.expandedStock && stock.length > 3;
  const expand = compact
    ? c.ui.button(
        `Show all stock (${stock.length})`,
        () => {
          c.local.expandedStock = true;
          c.refresh();
        },
        { key: `${station}:show-all-stock`, testid: `${station}-show-all-stock`, cls: 'btn-small' },
      )
    : null;
  return { visible: compact ? stock.slice(0, 3) : stock, expand };
}
